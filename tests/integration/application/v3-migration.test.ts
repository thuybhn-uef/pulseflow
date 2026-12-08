import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { migrate, openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteFocusSessionRepository, SqliteIntakeRepository, SqliteSettingsRepository, SqliteEyeBreakRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { CompleteFocusSession, CreateDailyTask, UpdateDailyTask } from '../../../backend/src/application/use-cases/focus-tasks.js';
import { LogIntake, ResetDay } from '../../../backend/src/application/use-cases/commands.js';
import { dayRange } from '../../../backend/src/domain/services/time.js';

// Independent V2 schema fixture: historical records predate every V3 column/table.
function v2Database(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY);
    INSERT INTO schema_migrations VALUES (1),(2);
    CREATE TABLE settings(user_id TEXT PRIMARY KEY, daily_water_goal_ml INTEGER NOT NULL, caffeine_limit_mg INTEGER NOT NULL,
      sleep_time TEXT NOT NULL, eye_break_interval_min INTEGER NOT NULL, reminder_interval_min INTEGER NOT NULL,
      live_activity_enabled INTEGER NOT NULL, sound_enabled INTEGER NOT NULL, wake_time TEXT NOT NULL, onboarding_completed INTEGER NOT NULL);
    INSERT INTO settings VALUES ('alice',2400,200,'22:30',30,60,0,0,'08:00',1);
    CREATE TABLE intakes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,drink_type TEXT NOT NULL,label TEXT NOT NULL,
      volume_ml INTEGER NOT NULL,effective_hydration_ml INTEGER NOT NULL,caffeine_mg INTEGER NOT NULL,accent_color TEXT NOT NULL,logged_at TEXT NOT NULL);
    INSERT INTO intakes VALUES ('legacy','alice','milk_tea','Boba Milk Tea',400,360,55,'#F472B6','2026-12-07T00:00:00.000Z');
    CREATE TABLE eye_breaks(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,duration_sec INTEGER NOT NULL,completed_at TEXT NOT NULL);
    INSERT INTO eye_breaks VALUES ('legacy-break','alice',20,'2026-12-07T00:00:00.000Z');
    CREATE TABLE seed_history(name TEXT PRIMARY KEY,seeded_at TEXT NOT NULL);
    INSERT INTO seed_history VALUES ('demo-history-v1','2026-12-06T00:00:00.000Z');
    CREATE TABLE companions(user_id TEXT PRIMARY KEY,shells INTEGER NOT NULL,total_earned_shells INTEGER NOT NULL,
      unlocked_accessories TEXT NOT NULL,equipped_accessory TEXT NOT NULL,daily_rewards TEXT NOT NULL);
    INSERT INTO companions VALUES ('alice',125,120,'["none","sunglasses"]','sunglasses','{"2026-12-07":{"drink":40,"eyeBreak":80}}');`);
  return db;
}

describe('safe V2 to V3 SQLite migration', () => {
  it('preserves V2 records, settings, accessories, balances and caps and defaults historical sugar to zero', () => {
    const db = v2Database();
    try {
      migrate(db);
      migrate(db);
      expect(db.prepare('SELECT version FROM schema_migrations ORDER BY version').all()).toEqual([{ version: 1 }, { version: 2 }, { version: 3 }, { version: 4 }, { version: 5 }, { version: 6 }, { version: 7 }, { version: 8 }]);
      expect(new SqliteIntakeRepository(db).listBetween('alice', '2026-12-06', '2026-12-08'))
        .toMatchObject([{ id: 'legacy', volumeMl: 400, caffeineMg: 55, sugarG: 0 }]);
      expect(new SqliteSettingsRepository(db).get('alice')).toEqual({ dailyWaterGoalMl: 2400, caffeineLimitMg: 200,
        sleepTime: '22:30', eyeBreakIntervalMin: 30, reminderIntervalMin: 60, liveActivityEnabled: false, soundEnabled: false,
        wakeTime: '08:00', onboardingCompleted: true });
      expect(db.prepare('SELECT COUNT(*) AS n FROM eye_breaks').get()?.n).toBe(1);
      expect(db.prepare('SELECT COUNT(*) AS n FROM seed_history').get()?.n).toBe(1);
      const companion = new SqliteCompanionRepository(db);
      expect(companion.get('alice')).toMatchObject({ shells: 125, totalEarnedShells: 120, equippedAccessory: 'sunglasses',
        unlockedAccessories: ['none', 'sunglasses'], dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80 } } });
      const clock = { now: () => new Date(2026, 11, 7, 12) };
      let sequence = 0;
      const ids = { next: () => `migrated-${++sequence}` };
      const uow = new SqliteUnitOfWork(db);
      const tasks = new SqliteDailyTaskRepository(db);
      const focus = new SqliteFocusSessionRepository(db);
      const { task } = new CreateDailyTask(tasks, clock, ids, uow).execute('alice', { title: 'Migrated task' });
      expect(new CompleteFocusSession(focus, tasks, clock, ids, companion, uow)
        .execute('alice', { taskId: task.id, durationMin: 25, markTaskDone: true }).shellsEarned).toBe(30);
      const intake = new LogIntake(new SqliteIntakeRepository(db), clock, ids, companion, uow)
        .execute('alice', { drinkType: 'milk_tea', volumeMl: 200 });
      expect(intake).toMatchObject({ intake: { sugarG: 18 }, shellsEarned: 0 });
      expect(companion.get('alice')).toMatchObject({ shells: 155, totalEarnedShells: 150,
        dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80, focus: 15, task: 15 } } });
    } finally { db.close(); }
  });

  it('rolls back an interrupted V3 migration including its ALTER and version marker', () => {
    const db = v2Database();
    try {
      db.exec('CREATE TABLE focus_sessions(existing TEXT)');
      expect(() => migrate(db)).toThrow();
      expect(db.prepare('PRAGMA table_info(intakes)').all().some(row => row.name === 'sugar_g')).toBe(false);
      expect(db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get()?.n).toBe(2);
      expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'daily_shell_caps'").get()).toBeUndefined();
      db.exec('DROP TABLE focus_sessions');
      migrate(db);
      expect(new SqliteIntakeRepository(db).listBetween('alice', '2026-12-06', '2026-12-08')[0]?.sugarG).toBe(0);
    } finally { db.close(); }
  });

  it('persists focus/tasks, fractional sugar, reward claims and reset-resistant caps across disk reopen', () => {
    const tempRoot = resolve('tests/.tmp');
    mkdirSync(tempRoot, { recursive: true });
    const directory = mkdtempSync(join(tempRoot, 'v3-persistence-'));
    const path = join(directory, 'pulseflow.sqlite');
    let db = openDatabase(path);
    let sequence = 0;
    const ids = { next: () => `disk-${++sequence}` };
    const clock = { now: () => new Date(2026, 11, 7, 12) };
    try {
      let tasks = new SqliteDailyTaskRepository(db);
      let companion = new SqliteCompanionRepository(db);
      let uow = new SqliteUnitOfWork(db);
      const { task } = new CreateDailyTask(tasks, clock, ids, uow).execute('alice', { title: 'Persistent task' });
      const complete = new CompleteFocusSession(new SqliteFocusSessionRepository(db), tasks, clock, ids, companion, uow);
      complete.execute('alice', { durationMin: 25, taskId: task.id, markTaskDone: true });
      new LogIntake(new SqliteIntakeRepository(db), clock, ids, companion, uow)
        .execute('alice', { drinkType: 'water', volumeMl: 250, customSugarG: 12.5 });
      for (let i = 0; i < 5; i++) complete.execute('alice', { durationMin: 25 });
      db.close();
      db = openDatabase(path);
      tasks = new SqliteDailyTaskRepository(db);
      companion = new SqliteCompanionRepository(db);
      uow = new SqliteUnitOfWork(db);
      expect(tasks.get('alice', task.id)).toMatchObject({ done: true, focusMinutes: 25 });
      const focus = new SqliteFocusSessionRepository(db);
      expect(focus.listBetween('alice', ...dayRange(clock.now()))).toHaveLength(6);
      expect(new SqliteIntakeRepository(db).listBetween('alice', ...dayRange(clock.now()))[0]?.sugarG).toBe(12.5);
      const update = new UpdateDailyTask(tasks, clock, companion, uow);
      update.execute('alice', task.id, { done: false });
      expect(update.execute('alice', task.id, { done: true }).shellsEarned).toBe(0);
      new ResetDay(new SqliteIntakeRepository(db), new SqliteEyeBreakRepository(db), uow, clock, focus, tasks).execute('alice');
      db.close();
      db = openDatabase(path);
      tasks = new SqliteDailyTaskRepository(db);
      companion = new SqliteCompanionRepository(db);
      uow = new SqliteUnitOfWork(db);
      expect(tasks.listBetween('alice', ...dayRange(clock.now()))).toEqual([]);
      expect(new CompleteFocusSession(new SqliteFocusSessionRepository(db), tasks, clock, ids, companion, uow)
        .execute('alice', { durationMin: 25 }).shellsEarned).toBe(0);
      expect(companion.get('alice').dailyRewards['2026-12-07']).toMatchObject({ focus: 90, task: 15 });
    } finally {
      db.close();
      if (!directory.startsWith(tempRoot + '\\') && !directory.startsWith(tempRoot + '/')) throw new Error('Unsafe cleanup path');
      rmSync(directory, { recursive: true });
    }
  });
});
