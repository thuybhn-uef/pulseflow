import type { DatabaseSync } from 'node:sqlite';
import { trimDateHistory } from '../../domain/services/date-history.js';
import { dateKey } from '../../domain/services/time.js';
import { SqliteUnitOfWork } from './database.js';

export interface MaintenanceConfig { guestRetentionDays: number; jsonHistoryDays: number }
export interface MaintenanceReport {
  expiredOtpsDeleted: number;
  staleGuestsDeleted: number;
  jsonRowsTrimmed: number;
  walCheckpointed: boolean;
}

export const USER_DATA_TABLES = ['intakes', 'eye_breaks', 'focus_sessions', 'daily_tasks',
  'daily_shell_caps', 'companions', 'settings', 'user_progression'] as const;

function retention(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 && number <= 36500 ? number : fallback;
}

export class SqliteDataMaintenance {
  readonly config: MaintenanceConfig;
  constructor(private readonly db: DatabaseSync, config: Partial<MaintenanceConfig> = {}) {
    this.config = {
      guestRetentionDays: retention(config.guestRetentionDays ?? process.env.GUEST_RETENTION_DAYS, 14),
      jsonHistoryDays: retention(config.jsonHistoryDays ?? process.env.JSON_HISTORY_DAYS, 30),
    };
  }

  runOnce(now = new Date()): MaintenanceReport {
    const report = new SqliteUnitOfWork(this.db).transaction(() => {
      const otpCutoff = new Date(now.getTime() - 86_400_000).toISOString();
      const expiredOtpsDeleted = Number(this.db.prepare(`DELETE FROM email_otps
        WHERE julianday(expires_at) < julianday(?)
          OR (consumed_at IS NOT NULL AND julianday(consumed_at) < julianday(?))`).run(otpCutoff, otpCutoff).changes);
      const guestCutoff = new Date(now.getTime() - this.config.guestRetentionDays * 86_400_000).toISOString();
      // Temp candidates keep large purges inside SQLite instead of materializing IDs in JS.
      this.db.exec('CREATE TEMP TABLE IF NOT EXISTS maintenance_guests (user_id TEXT PRIMARY KEY); DELETE FROM maintenance_guests;');
      this.db.prepare(`INSERT INTO maintenance_guests(user_id)
        WITH activity AS (
          SELECT user_id, julianday(logged_at) AS at FROM intakes
          UNION ALL SELECT user_id, julianday(completed_at) FROM eye_breaks
          UNION ALL SELECT user_id, julianday(completed_at) FROM focus_sessions
          UNION ALL SELECT user_id, julianday(created_at) FROM daily_tasks
          UNION ALL SELECT user_id, julianday(completed_at) FROM daily_tasks
          UNION ALL SELECT user_id, julianday(updated_at) FROM user_progression
          UNION ALL SELECT user_id, julianday(day, 'utc') FROM daily_shell_caps
        ) SELECT user_id FROM activity
          WHERE (substr(user_id,1,6) = 'guest:' OR substr(user_id,1,6) = 'guest_')
            AND NOT EXISTS (SELECT 1 FROM users WHERE users.id = activity.user_id)
          GROUP BY user_id HAVING MAX(at) < julianday(?)`).run(guestCutoff);
      const staleGuestsDeleted = Number(this.db.prepare('SELECT COUNT(*) AS count FROM maintenance_guests').get()!.count);
      for (const table of USER_DATA_TABLES) this.db.exec(`DELETE FROM ${table} WHERE user_id IN (SELECT user_id FROM maintenance_guests)`);
      this.db.exec('DELETE FROM maintenance_guests');
      let jsonRowsTrimmed = 0;
      for (const [table, column] of [['companions', 'daily_rewards'], ['user_progression', 'claimed_quests_json']] as const) {
        const update = this.db.prepare(`UPDATE ${table} SET ${column} = ? WHERE user_id = ?`);
        for (const row of this.db.prepare(`SELECT user_id, ${column} AS history FROM ${table}`).iterate()) {
          let history: unknown;
          try { history = JSON.parse(String(row.history)); } catch { continue; }
          if (!history || typeof history !== 'object' || Array.isArray(history)) continue;
          const trimmed = trimDateHistory(history as Record<string, unknown>, dateKey(now), this.config.jsonHistoryDays);
          if (Object.keys(history).length !== Object.keys(trimmed).length) {
            update.run(JSON.stringify(trimmed), row.user_id!);
            jsonRowsTrimmed++;
          }
        }
      }
      return { expiredOtpsDeleted, staleGuestsDeleted, jsonRowsTrimmed, walCheckpointed: false };
    });
    const file = this.db.prepare('PRAGMA database_list').all().find(row => row.name === 'main')?.file;
    if (file) {
      const checkpoint = this.db.prepare('PRAGMA wal_checkpoint(PASSIVE)').get();
      report.walCheckpointed = checkpoint?.busy === 0;
    }
    return report;
  }
}
