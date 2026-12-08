import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IUnitOfWork } from '../../domain/ports/repositories.js';

export const DEFAULT_DATABASE_PATH = fileURLToPath(new URL('../../../data/pulseflow.sqlite', import.meta.url));

const MIGRATIONS = [
  `CREATE TABLE settings (
    user_id TEXT PRIMARY KEY,
    daily_water_goal_ml INTEGER NOT NULL CHECK(daily_water_goal_ml BETWEEN 500 AND 6000),
    caffeine_limit_mg INTEGER NOT NULL CHECK(caffeine_limit_mg BETWEEN 50 AND 600),
    sleep_time TEXT NOT NULL,
    eye_break_interval_min INTEGER NOT NULL CHECK(eye_break_interval_min BETWEEN 5 AND 60),
    reminder_interval_min INTEGER NOT NULL CHECK(reminder_interval_min BETWEEN 15 AND 180),
    live_activity_enabled INTEGER NOT NULL CHECK(live_activity_enabled IN (0,1)),
    sound_enabled INTEGER NOT NULL CHECK(sound_enabled IN (0,1))
  );
  CREATE TABLE intakes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    drink_type TEXT NOT NULL,
    label TEXT NOT NULL,
    volume_ml INTEGER NOT NULL CHECK(volume_ml > 0),
    effective_hydration_ml INTEGER NOT NULL CHECK(effective_hydration_ml >= 0),
    caffeine_mg INTEGER NOT NULL CHECK(caffeine_mg >= 0),
    accent_color TEXT NOT NULL,
    logged_at TEXT NOT NULL
  );
  CREATE INDEX intakes_user_time ON intakes(user_id, logged_at DESC);
  CREATE TABLE eye_breaks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    duration_sec INTEGER NOT NULL CHECK(duration_sec BETWEEN 5 AND 300),
    completed_at TEXT NOT NULL
  );
  CREATE INDEX eye_breaks_user_time ON eye_breaks(user_id, completed_at DESC);
  CREATE TABLE seed_history (name TEXT PRIMARY KEY, seeded_at TEXT NOT NULL);`,
  `ALTER TABLE settings ADD COLUMN wake_time TEXT NOT NULL DEFAULT '07:30';
  ALTER TABLE settings ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0 CHECK(onboarding_completed IN (0,1));
  CREATE TABLE companions (
    user_id TEXT PRIMARY KEY,
    shells INTEGER NOT NULL CHECK(shells >= 0),
    total_earned_shells INTEGER NOT NULL CHECK(total_earned_shells >= 0),
    unlocked_accessories TEXT NOT NULL,
    equipped_accessory TEXT NOT NULL,
    daily_rewards TEXT NOT NULL
  );`,
  `ALTER TABLE intakes ADD COLUMN sugar_g REAL NOT NULL DEFAULT 0 CHECK(sugar_g >= 0);
  CREATE TABLE daily_shell_caps (
    user_id TEXT NOT NULL,
    day TEXT NOT NULL,
    daily_focus_shells INTEGER NOT NULL DEFAULT 0 CHECK(daily_focus_shells BETWEEN 0 AND 90),
    daily_task_shells INTEGER NOT NULL DEFAULT 0 CHECK(daily_task_shells BETWEEN 0 AND 45),
    PRIMARY KEY(user_id, day)
  );
  CREATE TABLE focus_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    duration_min REAL NOT NULL CHECK(duration_min BETWEEN 1 AND 120),
    task_id TEXT,
    task_title TEXT,
    completed_at TEXT NOT NULL
  );
  CREATE INDEX focus_sessions_user_time ON focus_sessions(user_id, completed_at DESC);
  CREATE TABLE daily_tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
    done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
    focus_minutes REAL NOT NULL DEFAULT 0 CHECK(focus_minutes >= 0),
    created_at TEXT NOT NULL,
    completed_at TEXT,
    completion_reward_claimed INTEGER NOT NULL DEFAULT 0 CHECK(completion_reward_claimed IN (0,1))
  );
  CREATE INDEX daily_tasks_user_time ON daily_tasks(user_id, created_at);`,
  `ALTER TABLE daily_tasks ADD COLUMN merge_priority INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    avatar_url TEXT,
    password_hash TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE oauth_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK(provider IN ('google','facebook')),
    provider_user_id TEXT NOT NULL,
    email TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(provider, provider_user_id)
  );
  CREATE INDEX oauth_accounts_user ON oauth_accounts(user_id);`,
  `ALTER TABLE users ADD COLUMN email_verified_at TEXT;
  UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;
  CREATE TABLE email_otps (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','reset_password')),
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX email_otps_email_purpose_created ON email_otps(email, purpose, created_at);`,
  `CREATE TABLE user_progression (
    user_id TEXT PRIMARY KEY,
    current_streak INTEGER NOT NULL DEFAULT 0,
    longest_streak INTEGER NOT NULL DEFAULT 0,
    last_checkin_date TEXT,
    streak_freezes INTEGER NOT NULL DEFAULT 0 CHECK(streak_freezes BETWEEN 0 AND 3),
    last_freeze_used_date TEXT,
    last_broken_streak INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
    claimed_quests_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
  );`,
  `ALTER TABLE companions ADD COLUMN active_species TEXT NOT NULL DEFAULT 'sea_otter';
  ALTER TABLE companions ADD COLUMN unlocked_species_json TEXT NOT NULL DEFAULT '[sea_otter]';
  ALTER TABLE companions ADD COLUMN active_habitat TEXT NOT NULL DEFAULT 'sunlit_cove';
  ALTER TABLE companions ADD COLUMN unlocked_habitats_json TEXT NOT NULL DEFAULT '[sunlit_cove]';`,
  `ALTER TABLE companions ADD COLUMN paired_species_json TEXT NOT NULL DEFAULT '[]';`,
];

export class SqliteUnitOfWork implements IUnitOfWork {
  constructor(private readonly db: DatabaseSync) {}

  transaction<T>(operation: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}

export function migrate(db: DatabaseSync): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)');
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map(row => Number(row.version)));
  const unitOfWork = new SqliteUnitOfWork(db);
  MIGRATIONS.forEach((sql, index) => {
    const version = index + 1;
    if (!applied.has(version)) unitOfWork.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations(version) VALUES (?)').run(version);
    });
  });
}

export function openDatabase(path = DEFAULT_DATABASE_PATH): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
    migrate(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
