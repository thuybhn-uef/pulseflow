import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SETTINGS } from '../../backend/src/domain/entities/models.js';
import { OttiCompanion } from '../../backend/src/domain/services/otti-companion.js';
import { ProgressionCalculator } from '../../backend/src/domain/services/progression.js';
import { SqliteUserRepository } from '../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteProgressionRepository } from '../../backend/src/infrastructure/repositories/sqlite-progression-repository.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteEyeBreakRepository, SqliteFocusSessionRepository,
  SqliteIntakeRepository, SqliteSettingsRepository } from '../../backend/src/infrastructure/repositories/sqlite-repositories.js';

export const DATA_TABLES = ['intakes', 'eye_breaks', 'focus_sessions', 'daily_tasks',
  'daily_shell_caps', 'companions', 'settings', 'user_progression'] as const;

export function seedActivity(db: DatabaseSync, userId: string, at: string): void {
  new SqliteIntakeRepository(db).add(userId, { id: `${userId}-intake`, drinkType: 'water', label: 'Water',
    volumeMl: 250, effectiveHydrationMl: 250, caffeineMg: 0, sugarG: 0, accentColor: '#22D3EE', loggedAt: at });
  new SqliteEyeBreakRepository(db).add(userId, { id: `${userId}-eye`, durationSec: 20, completedAt: at });
  new SqliteFocusSessionRepository(db).add(userId, { id: `${userId}-focus`, durationMin: 25, taskId: null,
    taskTitle: null, completedAt: at });
  new SqliteDailyTaskRepository(db).add(userId, { id: `${userId}-task`, title: 'Code', done: true,
    focusMinutes: 25, createdAt: at, completedAt: at });
  new SqliteSettingsRepository(db).save(userId, { ...DEFAULT_SETTINGS });
  new SqliteCompanionRepository(db).save(userId, { ...OttiCompanion.initial(),
    dailyRewards: { [at.slice(0, 10)]: { drink: 5, eyeBreak: 10, focus: 15, task: 15 } } });
  new SqliteProgressionRepository(db).save(userId, { ...ProgressionCalculator.initial(), updatedAt: at });
}

export function seedMember(db: DatabaseSync, id: string, email = `${id}@example.com`): void {
  new SqliteUserRepository(db).create({ id, email, name: 'Member', avatarUrl: null, providers: [],
    createdAt: '2026-01-01T00:00:00.000Z', emailVerified: true }, null);
}

export function seedOtp(db: DatabaseSync, id: string, expiresAt: string, consumedAt: string | null = null, email = 'member@example.com'): void {
  db.prepare(`INSERT INTO email_otps(id,email,purpose,code_hash,attempts,expires_at,consumed_at,created_at)
    VALUES (?,?,'verify_email','hash',0,?,?,?)`).run(id, email, expiresAt, consumedAt, '2026-01-01T00:00:00.000Z');
}

export function rowCount(db: DatabaseSync, table: typeof DATA_TABLES[number], userId: string): number {
  return Number(db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ?`).get(userId)!.count);
}
