import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogIntake } from '../../../backend/src/application/use-cases/commands.js';
import { DEFAULT_SETTINGS } from '../../../backend/src/domain/entities/models.js';
import { dayRange } from '../../../backend/src/domain/services/time.js';
import { openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteCompanionRepository, SqliteIntakeRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';

let db: ReturnType<typeof openDatabase>;
let intakes: SqliteIntakeRepository;
let companion: SqliteCompanionRepository;
let settings: SqliteSettingsRepository;
let now: Date;
let log: LogIntake;
const clock = { now: () => new Date(now) };
let sequence = 0;
const ids = { next: () => `drink-${++sequence}` };
beforeEach(() => {
  db = openDatabase(':memory:');
  now = new Date(2026, 11, 8, 12);
  intakes = new SqliteIntakeRepository(db);
  companion = new SqliteCompanionRepository(db);
  settings = new SqliteSettingsRepository(db);
  log = new LogIntake(intakes, clock, ids, companion, new SqliteUnitOfWork(db), settings);
});
afterEach(() => db.close());
const drink = (volumeMl: number, loggedAt?: string) => log.execute('member', { drinkType: 'water', volumeMl, ...loggedAt ? { loggedAt } : {} });

describe('V13 honest intake logging and reward guardrails', () => {
  it('records fast drinks while preserving the entire companion state and resumes rewards after pacing slows', () => {
    expect(drink(1000).shellsEarned).toBe(5);
    const before = companion.get('member');
    const save = vi.spyOn(companion, 'save');
    expect(drink(250).shellsEarned).toBe(0);
    expect(save).not.toHaveBeenCalled();
    expect(companion.get('member')).toEqual(before);
    expect(intakes.listBetween('member', ...dayRange(now))).toHaveLength(2);
    now = new Date(now.getTime() + 60 * 60_000 + 1);
    expect(drink(250).shellsEarned).toBe(5);
  });

  it('pauses at the daily caution threshold even when the last hour is safe', () => {
    drink(3250, new Date(2026, 11, 8, 8).toISOString());
    const before = companion.get('member');
    expect(drink(250).shellsEarned).toBe(0);
    expect(companion.get('member')).toEqual(before);
    expect(intakes.listBetween('member', ...dayRange(now)).reduce((sum, item) => sum + item.volumeMl, 0)).toBe(3500);
  });

  it('uses current settings for daily thresholds and isolates other users and days', () => {
    settings.save('member', { ...DEFAULT_SETTINGS, dailyWaterGoalMl: 3000 });
    drink(3250, new Date(2026, 11, 8, 8).toISOString());
    expect(drink(250).shellsEarned).toBe(5);
    settings.save('member', { ...DEFAULT_SETTINGS });
    expect(drink(250).shellsEarned).toBe(0);
    expect(log.execute('other', { drinkType: 'water', volumeMl: 250 }).shellsEarned).toBe(5);
    now = new Date(2026, 11, 9, 12);
    expect(drink(250).shellsEarned).toBe(5);
  });

  it('keeps the five-argument constructor compatible and uses the default 2200 ml goal', () => {
    log = new LogIntake(intakes, clock, ids, companion, new SqliteUnitOfWork(db));
    drink(3250, new Date(2026, 11, 8, 8).toISOString());
    expect(drink(250).shellsEarned).toBe(0);
    expect(intakes.listBetween('member', ...dayRange(now))).toHaveLength(2);
  });

  it('rolls back the intake when the safety read fails inside the transaction', () => {
    vi.spyOn(settings, 'get').mockImplementation(() => { throw new Error('settings unavailable'); });
    expect(() => drink(250)).toThrow('settings unavailable');
    expect(intakes.listBetween('member', ...dayRange(now))).toEqual([]);
  });
});
