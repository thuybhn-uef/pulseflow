import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase, migrate, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { seedDemoHistory } from '../../../backend/src/infrastructure/db/seed.js';
import { SqliteIntakeRepository, SqliteEyeBreakRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { CompleteEyeBreak, DeleteIntake, LogIntake, ResetDay, UpdateSettings } from '../../../backend/src/application/use-cases/commands.js';
import { GetDashboardData } from '../../../backend/src/application/use-cases/get-dashboard-data.js';
import { GetLiveActivityData } from '../../../backend/src/application/use-cases/get-live-activity-data.js';
import { DEFAULT_SETTINGS, EntityNotFoundError } from '../../../backend/src/domain/entities/models.js';
import { dayRange } from '../../../backend/src/domain/services/time.js';

let db: DatabaseSync;
let current: Date;
let sequence: number;
const clock = { now: () => new Date(current) };
const ids = { next: () => `id-${++sequence}` };
let intakes: SqliteIntakeRepository;
let breaks: SqliteEyeBreakRepository;
let settings: SqliteSettingsRepository;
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
  dashboard = new GetDashboardData(intakes, breaks, settings, clock);
  log = new LogIntake(intakes, clock, ids);
  complete = new CompleteEyeBreak(breaks, clock, ids);
  reset = new ResetDay(intakes, breaks, new SqliteUnitOfWork(db), clock);
});
afterEach(() => db.close());

describe('application use cases with real in-memory SQLite', () => {
  it('provides defaults, an empty day, and a full initial countdown', () => {
    const result = dashboard.execute('alice');
    expect(result.settings).toEqual(DEFAULT_SETTINGS);
    expect(result.energy.score).toBe(25);
    expect(result.hydration).toMatchObject({ rawVolumeMl: 0, effectiveHydrationMl: 0, nextReminderInMin: 45 });
    expect(result.eyeBreak).toMatchObject({ completedToday: 0, nextBreakInSec: 1200, lastBreakAt: null });
    expect(result.weeklyStreak).toHaveLength(7);
    expect(result.weeklyStreak.filter(day => day.isToday)).toHaveLength(1);
  });

  it('records calculated hydration/caffeine and returns newest intakes first', () => {
    const first = log.execute('alice', { drinkType: 'espresso', volumeMl: 60 });
    const second = log.execute('alice', { drinkType: 'electrolyte', volumeMl: 350 });
    expect(first).toMatchObject({ effectiveHydrationMl: 48, caffeineMg: 125 });
    expect(second).toMatchObject({ effectiveHydrationMl: 402, caffeineMg: 0 });
    expect(dashboard.execute('alice').recentIntakes.map(item => item.id)).toEqual([second.id, first.id]);
    expect(dashboard.execute('alice').hydration).toMatchObject({ rawVolumeMl: 410, effectiveHydrationMl: 450 });
  });

  it('isolates users in reads, deletes, settings and reset', () => {
    const record = log.execute('alice', { drinkType: 'water', volumeMl: 500 });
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
    const record = log.execute('alice', { drinkType: 'water', volumeMl: 250 });
    const remove = new DeleteIntake(intakes);
    expect(remove.execute('alice', record.id)).toBe(record.id);
    expect(dashboard.execute('alice').recentIntakes).toEqual([]);
    expect(() => remove.execute('alice', record.id)).toThrow(EntityNotFoundError);
  });

  it('counts eye breaks, decreases countdowns with elapsed time and clamps overdue', () => {
    dashboard.execute('alice');
    current = new Date(current.getTime() + 5 * 60_000);
    expect(dashboard.execute('alice').eyeBreak.nextBreakInSec).toBe(900);
    const session = complete.execute('alice');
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
    expect(db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()?.count).toBe(1);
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
      new LogIntake(new SqliteIntakeRepository(disk), clock, ids).execute('alice', { drinkType: 'water', volumeMl: 250 });
      new CompleteEyeBreak(new SqliteEyeBreakRepository(disk), clock, ids).execute('alice', 30);
      new SqliteSettingsRepository(disk).save('alice', { ...DEFAULT_SETTINGS, soundEnabled: false });
      disk.close();
      disk = openDatabase(path);
      seedDemoHistory(disk, current);
      expect(new SqliteIntakeRepository(disk).listBetween('alice', ...dayRange(current))).toHaveLength(1);
      expect(new SqliteEyeBreakRepository(disk).listBetween('alice', ...dayRange(current))).toHaveLength(1);
      expect(new SqliteSettingsRepository(disk).get('alice').soundEnabled).toBe(false);
      expect(disk.prepare('SELECT COUNT(*) AS count FROM seed_history').get()?.count).toBe(1);
    } finally {
      disk.close();
      if (!directory.startsWith(tempRoot + '\\') && !directory.startsWith(tempRoot + '/')) throw new Error('Unsafe cleanup path');
      rmSync(directory, { recursive: true });
    }
  });
});
