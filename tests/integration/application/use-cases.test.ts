import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase, migrate, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { seedDemoHistory } from '../../../backend/src/infrastructure/db/seed.js';
import { SqliteDailyTaskRepository, SqliteFocusSessionRepository, SqliteCompanionRepository, SqliteIntakeRepository, SqliteEyeBreakRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { CompleteEyeBreak, DeleteIntake, LogIntake, ManageCompanionAccessory, ResetDay, UpdateSettings } from '../../../backend/src/application/use-cases/commands.js';
import { GetDashboardData } from '../../../backend/src/application/use-cases/get-dashboard-data.js';
import { GetLiveActivityData } from '../../../backend/src/application/use-cases/get-live-activity-data.js';
import { DEFAULT_SETTINGS, EntityNotFoundError } from '../../../backend/src/domain/entities/models.js';
import { dayRange } from '../../../backend/src/domain/services/time.js';
import { SqliteProgressionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-progression-repository.js';

let db: DatabaseSync;
let current: Date;
let sequence: number;
const clock = { now: () => new Date(current) };
const ids = { next: () => `id-${++sequence}` };
let intakes: SqliteIntakeRepository;
let breaks: SqliteEyeBreakRepository;
let settings: SqliteSettingsRepository;
let companion: SqliteCompanionRepository;
let unitOfWork: SqliteUnitOfWork;
let dashboard: GetDashboardData;
let log: LogIntake;
let complete: CompleteEyeBreak;
let reset: ResetDay;

beforeEach(() => {
  db = openDatabase(':memory:');
  current = new Date(2026, 11, 7, 12);
  sequence = 0;
  intakes = new SqliteIntakeRepository(db);
  breaks = new SqliteEyeBreakRepository(db);
  settings = new SqliteSettingsRepository(db);
  companion = new SqliteCompanionRepository(db);
  unitOfWork = new SqliteUnitOfWork(db);
  dashboard = new GetDashboardData(intakes, breaks, settings, clock, companion, new SqliteFocusSessionRepository(db), new SqliteDailyTaskRepository(db), new SqliteProgressionRepository(db), unitOfWork);
  log = new LogIntake(intakes, clock, ids, companion, unitOfWork);
  complete = new CompleteEyeBreak(breaks, clock, ids, companion, unitOfWork);
  reset = new ResetDay(intakes, breaks, new SqliteUnitOfWork(db), clock, new SqliteFocusSessionRepository(db), new SqliteDailyTaskRepository(db));
});
afterEach(() => db.close());

describe('application use cases with real in-memory SQLite', () => {
  it('provides defaults, an empty day, and a full initial countdown', () => {
    const result = dashboard.execute('alice');
    expect(result.settings).toEqual(DEFAULT_SETTINGS);
    expect(result.energy.score).toBe(15);
    expect(result.hydration).toMatchObject({ rawVolumeMl: 0, effectiveHydrationMl: 0, nextReminderInMin: 45 });
    expect(result.eyeBreak).toMatchObject({ completedToday: 0, nextBreakInSec: 1200, lastBreakAt: null });
    expect(result.weeklyStreak).toHaveLength(7);
    expect(result.weeklyStreak.filter(day => day.isToday)).toHaveLength(1);
  });

  it('records calculated hydration/caffeine and returns newest intakes first', () => {
    const { intake: first } = log.execute('alice', { drinkType: 'espresso', volumeMl: 60 });
    const { intake: second } = log.execute('alice', { drinkType: 'electrolyte', volumeMl: 350 });
    expect(first).toMatchObject({ effectiveHydrationMl: 51, caffeineMg: 125 });
    expect(second).toMatchObject({ effectiveHydrationMl: 368, caffeineMg: 0 });
    expect(dashboard.execute('alice').recentIntakes.map(item => item.id)).toEqual([second.id, first.id]);
    expect(dashboard.execute('alice').hydration).toMatchObject({ rawVolumeMl: 410, effectiveHydrationMl: 419 });
  });

  it('isolates users in reads, deletes, settings and reset', () => {
    const { intake: record } = log.execute('alice', { drinkType: 'water', volumeMl: 500 });
    log.execute('bob', { drinkType: 'water', volumeMl: 250 });
    complete.execute('bob');
    new UpdateSettings(settings).execute('alice', { dailyWaterGoalMl: 500 });
    expect(() => new DeleteIntake(intakes).execute('bob', record.id)).toThrow(EntityNotFoundError);
    expect(settings.get('bob')).toEqual(DEFAULT_SETTINGS);
    reset.execute('bob');
    expect(dashboard.execute('alice').hydration.effectiveHydrationMl).toBe(500);
    expect(dashboard.execute('bob').hydration.effectiveHydrationMl).toBe(0);
    expect(dashboard.execute('bob').eyeBreak.completedToday).toBe(0);
  });

  it('uses bound SQL parameters for untrusted identity and ID values', () => {
    const user = "alice' OR 1=1 --";
    log.execute(user, { drinkType: 'water', volumeMl: 250 });
    expect(dashboard.execute(user).recentIntakes).toHaveLength(1);
    expect(dashboard.execute('alice').recentIntakes).toHaveLength(0);
    expect(intakes.delete(user, "' OR 1=1 --")).toBe(false);
  });

  it('undo removes a record and reports not found on repeated deletion', () => {
    const { intake: record } = log.execute('alice', { drinkType: 'water', volumeMl: 250 });
    const remove = new DeleteIntake(intakes);
    expect(remove.execute('alice', record.id)).toBe(record.id);
    expect(dashboard.execute('alice').recentIntakes).toEqual([]);
    expect(() => remove.execute('alice', record.id)).toThrow(EntityNotFoundError);
  });

  it('counts eye breaks, decreases countdowns with elapsed time and clamps overdue', () => {
    dashboard.execute('alice');
    current = new Date(current.getTime() + 5 * 60_000);
    expect(dashboard.execute('alice').eyeBreak.nextBreakInSec).toBe(900);
    const { eyeBreak: session } = complete.execute('alice');
    expect(session.durationSec).toBe(20);
    expect(dashboard.execute('alice').eyeBreak).toMatchObject({ completedToday: 1, nextBreakInSec: 1200, lastBreakAt: session.completedAt });
    current = new Date(current.getTime() + 21 * 60_000);
    expect(dashboard.execute('alice').eyeBreak.nextBreakInSec).toBe(0);
    current = new Date(current.getTime() + 30 * 60_000);
    expect(dashboard.execute('alice').hydration.nextReminderInMin).toBe(0);
  });

  it('starts a new eye session on the next local day and excludes yesterday’s breaks', () => {
    complete.execute('alice');
    dashboard.execute('alice');
    current = new Date(2026, 11, 8, 0);
    expect(dashboard.execute('alice').eyeBreak).toMatchObject({ completedToday: 0, lastBreakAt: null, nextBreakInSec: 1200 });
  });

  it('resets a drink reminder after logging and adapts countdowns to settings', () => {
    dashboard.execute('alice');
    current = new Date(current.getTime() + 10 * 60_000);
    expect(dashboard.execute('alice').hydration.nextReminderInMin).toBe(35);
    log.execute('alice', { drinkType: 'water', volumeMl: 250 });
    new UpdateSettings(settings).execute('alice', { reminderIntervalMin: 30, eyeBreakIntervalMin: 5 });
    expect(dashboard.execute('alice').hydration.nextReminderInMin).toBe(30);
    expect(dashboard.execute('alice').eyeBreak.nextBreakInSec).toBe(0);
  });

  it('keeps caffeine from yesterday while excluding it from today’s totals', () => {
    current = new Date(2026, 11, 6, 23);
    log.execute('alice', { drinkType: 'cold_brew', volumeMl: 250, customCaffeineMg: 200 });
    current = new Date(2026, 11, 7, 4);
    const result = dashboard.execute('alice');
    expect(result.caffeine.activeCaffeineMg).toBe(100);
    expect(result.caffeine.totalLoggedMg).toBe(0);
    expect(result.hydration.rawVolumeMl).toBe(0);
  });

  it('merges partial settings without affecting other fields', () => {
    const updated = new UpdateSettings(settings).execute('alice', { dailyWaterGoalMl: 1000, liveActivityEnabled: false, sleepTime: '01:00' });
    expect(updated).toEqual({ ...DEFAULT_SETTINGS, dailyWaterGoalMl: 1000, liveActivityEnabled: false, sleepTime: '01:00' });
    expect(settings.get('alice')).toEqual(updated);
    expect(dashboard.execute('alice').hydration.goalMl).toBe(1000);
  });

  it('resets only today and preserves yesterday, tomorrow and user settings', () => {
    current = new Date(2026, 11, 6, 23, 59);
    log.execute('alice', { drinkType: 'water', volumeMl: 500 });
    complete.execute('alice');
    current = new Date(2026, 11, 8, 0);
    log.execute('alice', { drinkType: 'water', volumeMl: 350 });
    complete.execute('alice');
    current = new Date(2026, 11, 7, 0);
    log.execute('alice', { drinkType: 'water', volumeMl: 250 });
    complete.execute('alice');
    new UpdateSettings(settings).execute('alice', { soundEnabled: false });
    expect(reset.execute('alice')).toBe(true);
    expect(dashboard.execute('alice').recentIntakes).toEqual([]);
    expect(settings.get('alice').soundEnabled).toBe(false);
    expect(intakes.listBetween('alice', ...dayRange(new Date(2026, 11, 6)))).toHaveLength(1);
    expect(intakes.listBetween('alice', ...dayRange(new Date(2026, 11, 8)))).toHaveLength(1);
    expect(breaks.listBetween('alice', ...dayRange(new Date(2026, 11, 6)))).toHaveLength(1);
  });

  it('rolls back both reset deletions if the second repository fails', () => {
    log.execute('alice', { drinkType: 'water', volumeMl: 250 });
    db.exec("CREATE TRIGGER block_break_reset BEFORE DELETE ON eye_breaks BEGIN SELECT RAISE(ABORT, 'test rollback'); END");
    complete.execute('alice');
    expect(() => reset.execute('alice')).toThrow('test rollback');
    expect(dashboard.execute('alice').recentIntakes).toHaveLength(1);
    expect(dashboard.execute('alice').eyeBreak.completedToday).toBe(1);
  });

  it('seeds precisely six previous goal-met days once, without reseeding deleted data', () => {
    seedDemoHistory(db, current);
    seedDemoHistory(db, current);
    expect(dashboard.execute('demo-user').weeklyStreak.map(day => day.goalMet)).toEqual([true, true, true, true, true, true, false]);
    expect(dashboard.execute('demo-user').recentIntakes).toEqual([]);
    expect(dashboard.execute('alice').weeklyStreak.every(day => !day.goalMet)).toBe(true);
    db.prepare('DELETE FROM intakes WHERE user_id = ?').run('demo-user');
    seedDemoHistory(db, current);
    expect(dashboard.execute('demo-user').weeklyStreak.every(day => !day.goalMet)).toBe(true);
  });

  it('preserves existing demo settings when initializing history', () => {
    settings.save('demo-user', { ...DEFAULT_SETTINGS, soundEnabled: false });
    seedDemoHistory(db, current);
    expect(settings.get('demo-user').soundEnabled).toBe(false);
  });

  it('keeps historical percentage uncapped while capping dashboard progress', () => {
    new UpdateSettings(settings).execute('alice', { dailyWaterGoalMl: 500 });
    log.execute('alice', { drinkType: 'water', volumeMl: 2000 });
    const result = dashboard.execute('alice');
    expect(result.hydration.percent).toBe(100);
    expect(result.weeklyStreak[6]).toMatchObject({ hydrationPct: 400, goalMet: true, isToday: true });
  });

  it('gets one timestamp and the same computed data for live activity', () => {
    const result = new GetLiveActivityData(dashboard, clock).execute('alice');
    expect(result.updatedAt).toBe(current.toISOString());
    expect(result.dashboard).toEqual(dashboard.execute('alice'));
  });

  it('runs migrations idempotently and enforces database constraints', () => {
    migrate(db);
    expect(db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()?.count).toBe(6);
    expect(() => settings.save('alice', { ...DEFAULT_SETTINGS, dailyWaterGoalMl: 0 })).toThrow();
  });

  it('persists records, settings and seed marker across file database reopen', () => {
    const tempRoot = resolve('tests/.tmp');
    mkdirSync(tempRoot, { recursive: true });
    const directory = mkdtempSync(join(tempRoot, 'persistence-'));
    const path = join(directory, 'pulseflow.sqlite');
    let disk = openDatabase(path);
    try {
      seedDemoHistory(disk, current);
      new LogIntake(new SqliteIntakeRepository(disk), clock, ids, new SqliteCompanionRepository(disk), new SqliteUnitOfWork(disk)).execute('alice', { drinkType: 'water', volumeMl: 250 });
      new CompleteEyeBreak(new SqliteEyeBreakRepository(disk), clock, ids, new SqliteCompanionRepository(disk), new SqliteUnitOfWork(disk)).execute('alice', 30);
      new SqliteSettingsRepository(disk).save('alice', { ...DEFAULT_SETTINGS, soundEnabled: false, wakeTime: '08:15', onboardingCompleted: true });
      new ManageCompanionAccessory(new SqliteCompanionRepository(disk), new SqliteUnitOfWork(disk)).execute('alice', { action: 'unlock', accessoryId: 'sunglasses' });
      disk.close();
      disk = openDatabase(path);
      seedDemoHistory(disk, current);
      expect(new SqliteIntakeRepository(disk).listBetween('alice', ...dayRange(current))).toHaveLength(1);
      expect(new SqliteEyeBreakRepository(disk).listBetween('alice', ...dayRange(current))).toHaveLength(1);
      expect(new SqliteSettingsRepository(disk).get('alice').soundEnabled).toBe(false);
      expect(new SqliteSettingsRepository(disk).get('alice')).toMatchObject({ wakeTime: '08:15', onboardingCompleted: true });
      expect(new SqliteCompanionRepository(disk).get('alice')).toMatchObject({ shells: 20, totalEarnedShells: 15, equippedAccessory: 'sunglasses', unlockedAccessories: ['none', 'sunglasses'], dailyRewards: { '2026-12-07': { drink: 5, eyeBreak: 10 } } });
      expect(disk.prepare('SELECT COUNT(*) AS count FROM seed_history').get()?.count).toBe(1);
    } finally {
      disk.close();
      if (!directory.startsWith(tempRoot + '\\') && !directory.startsWith(tempRoot + '/')) throw new Error('Unsafe cleanup path');
      rmSync(directory, { recursive: true });
    }
  });
});

describe('V2 SQLite and application invariants', () => {
  it('migrates V1 settings safely without replacing saved preferences or records', () => {
    const legacy = new DatabaseSync(':memory:');
    try {
      legacy.exec(`CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY);
        INSERT INTO schema_migrations VALUES (1);
        CREATE TABLE settings (
          user_id TEXT PRIMARY KEY, daily_water_goal_ml INTEGER NOT NULL, caffeine_limit_mg INTEGER NOT NULL,
          sleep_time TEXT NOT NULL, eye_break_interval_min INTEGER NOT NULL, reminder_interval_min INTEGER NOT NULL,
          live_activity_enabled INTEGER NOT NULL, sound_enabled INTEGER NOT NULL
        );
        INSERT INTO settings VALUES ('alice',2400,200,'22:30',30,60,0,0);
        CREATE TABLE intakes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, drink_type TEXT NOT NULL,
          label TEXT NOT NULL, volume_ml INTEGER NOT NULL, effective_hydration_ml INTEGER NOT NULL,
          caffeine_mg INTEGER NOT NULL, accent_color TEXT NOT NULL, logged_at TEXT NOT NULL);
        INSERT INTO intakes VALUES ('legacy','alice','water','Pure Water',250,250,0,'#22D3EE','2026-12-07T00:00:00.000Z');`);
      migrate(legacy);
      migrate(legacy);
      const migratedSettings = new SqliteSettingsRepository(legacy);
      expect(migratedSettings.get('alice')).toEqual({ dailyWaterGoalMl: 2400, caffeineLimitMg: 200, sleepTime: '22:30', eyeBreakIntervalMin: 30, reminderIntervalMin: 60, liveActivityEnabled: false, soundEnabled: false, wakeTime: '07:30', onboardingCompleted: false });
      expect(migratedSettings.get('new-user').dailyWaterGoalMl).toBe(2200);
      migratedSettings.save('alice', { ...migratedSettings.get('alice'), onboardingCompleted: true });
      expect(migratedSettings.get('alice').onboardingCompleted).toBe(true);
      expect(new SqliteIntakeRepository(legacy).listBetween('alice', '2026-12-06', '2026-12-08')).toHaveLength(1);
      expect(new SqliteCompanionRepository(legacy).get('alice')).toMatchObject({ shells: 20, totalEarnedShells: 0 });
      expect(legacy.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()?.count).toBe(6);
    } finally {
      legacy.close();
    }
  });

  it('rolls back intakes and eye breaks when shell persistence fails', () => {
    db.exec("CREATE TRIGGER reject_companion BEFORE INSERT ON companions BEGIN SELECT RAISE(ABORT, 'shell write failed'); END");
    expect(() => log.execute('alice', { drinkType: 'water', volumeMl: 250 })).toThrow('shell write failed');
    expect(dashboard.execute('alice').recentIntakes).toEqual([]);
    expect(() => complete.execute('alice')).toThrow('shell write failed');
    expect(dashboard.execute('alice').eyeBreak.completedToday).toBe(0);
    expect(companion.get('alice')).toMatchObject({ shells: 20, totalEarnedShells: 0 });
  });

  it('does not reopen daily caps when records are undone or reset', () => {
    for (let i = 0; i < 9; i++) {
      const result = log.execute('alice', { drinkType: 'water', volumeMl: 250 });
      expect(result.shellsEarned).toBe(i < 8 ? 5 : 0);
      new DeleteIntake(intakes).execute('alice', result.intake.id);
      const eye = complete.execute('alice');
      expect(eye.shellsEarned).toBe(i < 8 ? 10 : 0);
      reset.execute('alice');
    }
    expect(companion.get('alice')).toMatchObject({ shells: 140, totalEarnedShells: 120 });
    expect(dashboard.execute('alice').companion).toMatchObject({ level: 4, xp: 0 });
    const reconstructed = new LogIntake(intakes, clock, ids, new SqliteCompanionRepository(db), new SqliteUnitOfWork(db));
    expect(reconstructed.execute('alice', { drinkType: 'water', volumeMl: 250 }).shellsEarned).toBe(0);
    current = new Date(2026, 11, 8, 8);
    expect(reconstructed.execute('alice', { drinkType: 'water', volumeMl: 250 }).shellsEarned).toBe(5);
    expect(complete.execute('alice').shellsEarned).toBe(10);
  });

  it('applies action-day caps to backdated logs and normalizes ISO offsets', () => {
    const loggedAt = new Date(2026, 11, 6, 23).toISOString().replace('Z', '+00:00');
    for (let i = 0; i < 9; i++) expect(log.execute('alice', { drinkType: 'espresso', volumeMl: 60, loggedAt }).shellsEarned).toBe(i < 8 ? 5 : 0);
    expect(dashboard.execute('alice').recentIntakes).toEqual([]);
    expect(dashboard.execute('alice').caffeine.totalLoggedMg).toBe(0);
    expect(intakes.listBetween('alice', ...dayRange(new Date(2026, 11, 6)))).toHaveLength(9);
    expect(companion.get('alice').dailyRewards).toEqual({ '2026-12-07': { drink: 40, eyeBreak: 0, focus: 0, task: 0 } });
    expect(() => log.execute('alice', { drinkType: 'water', volumeMl: 250, loggedAt: 'invalid' })).toThrow('loggedAt');
    expect(() => log.execute('alice', { drinkType: 'water', volumeMl: 250, loggedAt: new Date(current.getTime() + 1).toISOString() })).toThrow('loggedAt');
  });

  it('persists accessory purchases and keeps them across reset and settings updates', () => {
    const manage = new ManageCompanionAccessory(companion, unitOfWork);
    manage.execute('alice', { action: 'unlock', accessoryId: 'sunglasses' });
    expect(companion.get('alice')).toMatchObject({ shells: 5, equippedAccessory: 'sunglasses' });
    expect(() => manage.execute('alice', { action: 'unlock', accessoryId: 'headphones' })).toThrow('Not enough shells');
    complete.execute('alice');
    complete.execute('alice');
    manage.execute('alice', { action: 'unlock', accessoryId: 'headphones' });
    reset.execute('alice');
    new UpdateSettings(settings).execute('alice', { wakeTime: '08:00', onboardingCompleted: true });
    const result = dashboard.execute('alice').companion;
    expect(result).toMatchObject({ shells: 0, level: 1, xp: 20, equippedAccessory: 'headphones', unlockedAccessories: ['none', 'sunglasses', 'headphones'] });
    expect(companion.get('bob')).toMatchObject({ shells: 20, unlockedAccessories: ['none'] });
  });
});
