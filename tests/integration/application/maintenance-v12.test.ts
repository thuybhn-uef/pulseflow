import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteDataMaintenance } from '../../../backend/src/infrastructure/db/maintenance.js';
import { DATA_TABLES, rowCount, seedActivity, seedMember, seedOtp } from '../../support/v12-db.js';

let db: ReturnType<typeof openDatabase>;
const now = new Date('2026-12-08T12:00:00.000Z');
const old = '2026-11-01T12:00:00.000Z';
beforeEach(() => { db = openDatabase(':memory:'); });
afterEach(() => { db.close(); vi.unstubAllEnvs(); });

describe('V12 atomic SQLite data maintenance', () => {
  it('deletes OTPs expired or consumed more than 24h ago, preserving fresh and exact boundary rows', () => {
    seedOtp(db, 'expired', '2026-12-07T11:59:59.999Z');
    seedOtp(db, 'consumed', '2026-12-10T12:00:00.000Z', '2026-12-07T11:59:59.999Z');
    seedOtp(db, 'fresh-expired', '2026-12-08T11:00:00.000Z');
    seedOtp(db, 'fresh-consumed', '2026-12-10T12:00:00.000Z', '2026-12-08T11:00:00.000Z');
    seedOtp(db, 'expiry-boundary', '2026-12-07T12:00:00.000Z');
    seedOtp(db, 'consumed-boundary', '2026-12-10T12:00:00.000Z', '2026-12-07T12:00:00.000Z');
    expect(new SqliteDataMaintenance(db).runOnce(now)).toEqual({
      expiredOtpsDeleted: 2, staleGuestsDeleted: 0, jsonRowsTrimmed: 0, walCheckpointed: false,
    });
    expect(db.prepare('SELECT id FROM email_otps ORDER BY id').all().map(row => row.id))
      .toEqual(['consumed-boundary', 'expiry-boundary', 'fresh-consumed', 'fresh-expired']);
  });

  it('purges both literal guest prefixes across all eight tables but preserves members and recent guests', () => {
    for (const id of ['guest:stale', 'guest_stale', 'guest:recent', 'registered', 'guest:registered', 'guestXnot-a-guest']) seedActivity(db, id, old);
    seedMember(db, 'registered');
    seedMember(db, 'guest:registered');
    db.prepare('UPDATE intakes SET logged_at = ? WHERE user_id = ?').run(now.toISOString(), 'guest:recent');
    // Timestamp-less guests are deliberately retained; no reliable age can be inferred.
    db.prepare('INSERT INTO companions SELECT ? AS user_id, shells,total_earned_shells,unlocked_accessories,equipped_accessory,daily_rewards,active_species,unlocked_species_json,active_habitat,unlocked_habitats_json,paired_species_json FROM companions WHERE user_id = ?')
      .run('guest:unknown-age', 'registered');
    const report = new SqliteDataMaintenance(db).runOnce(now);
    expect(report.staleGuestsDeleted).toBe(2);
    for (const table of DATA_TABLES) {
      expect(rowCount(db, table, 'guest:stale')).toBe(0);
      expect(rowCount(db, table, 'guest_stale')).toBe(0);
      for (const id of ['guest:recent', 'registered', 'guest:registered', 'guestXnot-a-guest']) expect(rowCount(db, table, id)).toBe(1);
    }
    expect(rowCount(db, 'companions', 'guest:unknown-age')).toBe(1);
  });

  it.each([
    ['intakes', 'logged_at'], ['eye_breaks', 'completed_at'], ['focus_sessions', 'completed_at'],
    ['daily_tasks', 'created_at'], ['daily_tasks', 'completed_at'], ['user_progression', 'updated_at'], ['daily_shell_caps', 'day'],
  ])('preserves a guest with recent activity in %s.%s', (table, column) => {
    seedActivity(db, 'guest:active', old);
    db.prepare(`UPDATE ${table} SET ${column} = ? WHERE user_id = ?`).run(column === 'day' ? '2026-12-08' : now.toISOString(), 'guest:active');
    expect(new SqliteDataMaintenance(db).runOnce(now).staleGuestsDeleted).toBe(0);
    for (const dataTable of DATA_TABLES) expect(rowCount(db, dataTable, 'guest:active')).toBe(1);
  });

  it('keeps the exact guest retention boundary and supports environment retention overrides', () => {
    const boundary = new Date(now.getTime() - 14 * 86_400_000).toISOString();
    seedActivity(db, 'guest:boundary', boundary);
    expect(new SqliteDataMaintenance(db).runOnce(now).staleGuestsDeleted).toBe(0);
    vi.stubEnv('GUEST_RETENTION_DAYS', '7');
    expect(new SqliteDataMaintenance(db).runOnce(now).staleGuestsDeleted).toBe(1);
  });

  it('trims date maps to the last 30 days including today and remains idempotent', () => {
    seedActivity(db, 'member', now.toISOString());
    const history = JSON.stringify({ '2026-11-08': { value: 1 }, '2026-11-09': { value: 2 }, '2026-12-08': { value: 3 } });
    db.prepare('UPDATE companions SET daily_rewards = ?').run(history);
    db.prepare('UPDATE user_progression SET claimed_quests_json = ?').run(history);
    const maintenance = new SqliteDataMaintenance(db);
    expect(maintenance.runOnce(now).jsonRowsTrimmed).toBe(2);
    for (const [table, column] of [['companions', 'daily_rewards'], ['user_progression', 'claimed_quests_json']]) {
      const data = JSON.parse(String(db.prepare(`SELECT ${column} AS history FROM ${table}`).get()!.history));
      expect(data).toEqual({ '2026-11-09': { value: 2 }, '2026-12-08': { value: 3 } });
    }
    expect(maintenance.runOnce(now).jsonRowsTrimmed).toBe(0);
  });

  it('honors JSON_HISTORY_DAYS and skips malformed legacy JSON without aborting maintenance', () => {
    vi.stubEnv('JSON_HISTORY_DAYS', '1');
    seedActivity(db, 'member', now.toISOString());
    db.prepare('UPDATE companions SET daily_rewards = ?').run('{malformed');
    db.prepare('UPDATE user_progression SET claimed_quests_json = ?').run('{"2026-12-07":{},"2026-12-08":{}}');
    expect(new SqliteDataMaintenance(db).runOnce(now).jsonRowsTrimmed).toBe(1);
    expect(db.prepare('SELECT claimed_quests_json FROM user_progression').get()!.claimed_quests_json).toBe('{"2026-12-08":{}}');
  });

  it('rolls back OTP deletion and every guest table when any purge fails', () => {
    seedActivity(db, 'guest:stale', old);
    seedOtp(db, 'expired', old);
    db.exec("CREATE TRIGGER block_guest_cleanup BEFORE DELETE ON settings BEGIN SELECT RAISE(ABORT, 'blocked'); END");
    expect(() => new SqliteDataMaintenance(db).runOnce(now)).toThrow('blocked');
    expect(db.prepare('SELECT COUNT(*) AS count FROM email_otps').get()!.count).toBe(1);
    for (const table of DATA_TABLES) expect(rowCount(db, table, 'guest:stale')).toBe(1);
  });
});
