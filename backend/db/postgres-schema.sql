-- PulseFlow V12: PostgreSQL blueprint for SQLite migrations 1 through 8.
-- Run against an empty application schema; safe to rerun after initial creation.
-- This is a schema blueprint, not a data transfer or PostgreSQL repository adapter.
-- Keep IDs as TEXT: existing IDs include UUIDs, guest_*, guest:* and demo IDs.
-- Guest data intentionally has no users row, so the eight user-data tables keep
-- indexed user_id values without member-only foreign keys, exactly as in SQLite.
-- Account deletion and guest TTL purging must still use an application transaction.
-- On import, cast ISO timestamps to TIMESTAMPTZ, day keys to DATE, JSON to JSONB,
-- and SQLite 0/1 flags to BOOLEAN. Set the connection timezone to the app timezone.

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS seed_history (
  name TEXT PRIMARY KEY,
  seeded_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  user_id TEXT PRIMARY KEY,
  daily_water_goal_ml INTEGER NOT NULL CHECK (daily_water_goal_ml BETWEEN 500 AND 6000),
  caffeine_limit_mg INTEGER NOT NULL CHECK (caffeine_limit_mg BETWEEN 50 AND 600),
  sleep_time TIME NOT NULL,
  eye_break_interval_min INTEGER NOT NULL CHECK (eye_break_interval_min BETWEEN 5 AND 60),
  reminder_interval_min INTEGER NOT NULL CHECK (reminder_interval_min BETWEEN 15 AND 180),
  live_activity_enabled BOOLEAN NOT NULL,
  sound_enabled BOOLEAN NOT NULL,
  wake_time TIME NOT NULL DEFAULT '07:30',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS intakes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  drink_type TEXT NOT NULL,
  label TEXT NOT NULL,
  volume_ml INTEGER NOT NULL CHECK (volume_ml > 0),
  effective_hydration_ml INTEGER NOT NULL CHECK (effective_hydration_ml >= 0),
  caffeine_mg INTEGER NOT NULL CHECK (caffeine_mg >= 0),
  accent_color TEXT NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL,
  sugar_g DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (sugar_g >= 0 AND sugar_g < 'Infinity'::float8)
);
CREATE INDEX IF NOT EXISTS intakes_user_time ON intakes (user_id, logged_at DESC);

CREATE TABLE IF NOT EXISTS eye_breaks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  duration_sec INTEGER NOT NULL CHECK (duration_sec BETWEEN 5 AND 300),
  completed_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS eye_breaks_user_time ON eye_breaks (user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS companions (
  user_id TEXT PRIMARY KEY,
  shells INTEGER NOT NULL CHECK (shells >= 0),
  total_earned_shells INTEGER NOT NULL CHECK (total_earned_shells >= 0),
  unlocked_accessories JSONB NOT NULL CHECK (jsonb_typeof(unlocked_accessories) = 'array'),
  equipped_accessory TEXT NOT NULL,
  daily_rewards JSONB NOT NULL CHECK (jsonb_typeof(daily_rewards) = 'object'),
  active_species TEXT NOT NULL DEFAULT 'sea_otter',
  unlocked_species_json JSONB NOT NULL DEFAULT '["sea_otter"]'::jsonb CHECK (jsonb_typeof(unlocked_species_json) = 'array'),
  active_habitat TEXT NOT NULL DEFAULT 'sunlit_cove',
  unlocked_habitats_json JSONB NOT NULL DEFAULT '["sunlit_cove"]'::jsonb CHECK (jsonb_typeof(unlocked_habitats_json) = 'array'),
  paired_species_json JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(paired_species_json) = 'array')
);

CREATE TABLE IF NOT EXISTS daily_shell_caps (
  user_id TEXT NOT NULL,
  day DATE NOT NULL,
  daily_focus_shells INTEGER NOT NULL DEFAULT 0 CHECK (daily_focus_shells BETWEEN 0 AND 90),
  daily_task_shells INTEGER NOT NULL DEFAULT 0 CHECK (daily_task_shells BETWEEN 0 AND 45),
  PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  duration_min DOUBLE PRECISION NOT NULL CHECK (duration_min BETWEEN 1 AND 120),
  task_id TEXT,
  task_title TEXT,
  completed_at TIMESTAMPTZ NOT NULL
);
-- task_id is a historical reference: task deletion must preserve focus history.
CREATE INDEX IF NOT EXISTS focus_sessions_user_time ON focus_sessions (user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS daily_tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  done BOOLEAN NOT NULL DEFAULT FALSE,
  focus_minutes DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (focus_minutes >= 0 AND focus_minutes < 'Infinity'::float8),
  created_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  completion_reward_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  merge_priority INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS daily_tasks_user_time ON daily_tasks (user_id, created_at);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar_url TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  email_verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS oauth_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'facebook')),
  provider_user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (provider, provider_user_id)
);
CREATE INDEX IF NOT EXISTS oauth_accounts_user ON oauth_accounts (user_id);

CREATE TABLE IF NOT EXISTS email_otps (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS email_otps_email_purpose_created ON email_otps (email, purpose, created_at);

CREATE TABLE IF NOT EXISTS user_progression (
  user_id TEXT PRIMARY KEY,
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_checkin_date DATE,
  streak_freezes INTEGER NOT NULL DEFAULT 0 CHECK (streak_freezes BETWEEN 0 AND 3),
  last_freeze_used_date DATE,
  last_broken_streak INTEGER NOT NULL DEFAULT 0 CHECK (last_broken_streak >= 0),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  claimed_quests_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(claimed_quests_json) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL
);

COMMIT;
