import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExportAccountData } from '../../../backend/src/application/use-cases/auth.js';
import { openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteUserRepository } from '../../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteProgressionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-progression-repository.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteEyeBreakRepository, SqliteFocusSessionRepository,
  SqliteIntakeRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { seedActivity, seedMember } from '../../support/v12-db.js';

let db: ReturnType<typeof openDatabase>;
let useCase: ExportAccountData;
let unitOfWork: SqliteUnitOfWork;
const now = new Date('2026-12-08T12:00:00.000Z');
beforeEach(() => {
  db = openDatabase(':memory:');
  unitOfWork = new SqliteUnitOfWork(db);
  useCase = new ExportAccountData(new SqliteUserRepository(db), new SqliteSettingsRepository(db),
    new SqliteCompanionRepository(db), new SqliteProgressionRepository(db), new SqliteIntakeRepository(db),
    new SqliteEyeBreakRepository(db), new SqliteFocusSessionRepository(db), new SqliteDailyTaskRepository(db), unitOfWork, { now: () => now });
});
afterEach(() => db.close());

describe('V13 account data export snapshot', () => {
  it('reads every personal collection, across all dates, in one transaction without writing or leaking credentials', () => {
    seedMember(db, 'member');
    seedMember(db, 'other');
    seedActivity(db, 'member', '2025-01-01T00:00:00.000Z');
    seedActivity(db, 'other', now.toISOString());
    new SqliteIntakeRepository(db).add('member', { id: 'future', drinkType: 'water', label: 'Water', volumeMl: 100,
      effectiveHydrationMl: 100, sugarG: 0, caffeineMg: 0, accentColor: '#22D3EE', loggedAt: '2030-01-01T00:00:00.000Z' });
    const before = db.prepare('SELECT total_changes() AS total').get()!.total;
    const transaction = vi.spyOn(unitOfWork, 'transaction');
    const result = useCase.execute({ userId: 'member', isGuest: false });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(db.prepare('SELECT total_changes() AS total').get()!.total).toBe(before);
    expect(Object.keys(result).sort()).toEqual(['exportedAt', 'user', 'settings', 'companion', 'progression',
      'intakes', 'eyeBreaks', 'focusSessions', 'dailyTasks'].sort());
    expect(result.exportedAt).toBe(now.toISOString());
    expect(result.user).toEqual(new SqliteUserRepository(db).findById('member'));
    expect(result.settings).toEqual(new SqliteSettingsRepository(db).get('member'));
    expect(result.companion).toEqual(new SqliteCompanionRepository(db).get('member'));
    expect(result.progression).toEqual(new SqliteProgressionRepository(db).get('member'));
    expect(result.intakes.map(item => item.id)).toEqual(['future', 'member-intake']);
    expect(result.eyeBreaks.map(item => item.id)).toEqual(['member-eye']);
    expect(result.focusSessions.map(item => item.id)).toEqual(['member-focus']);
    expect(result.dailyTasks.map(item => item.id)).toEqual(['member-task']);
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects both guests and absent members and leaves the transaction usable after rejection', () => {
    for (const isGuest of [true, false]) {
      expect(() => useCase.execute({ userId: 'missing', isGuest })).toThrow('Sign in required to export account data');
    }
    seedMember(db, 'member');
    expect(useCase.execute({ userId: 'member', isGuest: false }).intakes).toEqual([]);
  });
});
