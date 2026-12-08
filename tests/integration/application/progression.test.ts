import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteProgressionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-progression-repository.js';
import { SqliteGuestMergeRepository } from '../../../backend/src/infrastructure/repositories/sqlite-auth-repositories.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteEyeBreakRepository, SqliteFocusSessionRepository, SqliteIntakeRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { BuyStreakFreeze, ClaimDailyQuest, DailyCheckIn } from '../../../backend/src/application/use-cases/progression.js';
import { GetDashboardData } from '../../../backend/src/application/use-cases/get-dashboard-data.js';
import { CompleteEyeBreak } from '../../../backend/src/application/use-cases/commands.js';
import { ProgressionCalculator as P } from '../../../backend/src/domain/services/progression.js';
import { dateKey } from '../../../backend/src/domain/services/time.js';
import type { ICompanionRepository } from '../../../backend/src/domain/ports/repositories.js';
import type { IProgressionRepository } from '../../../backend/src/domain/ports/progression.js';

let db: DatabaseSync;
let progression: SqliteProgressionRepository;
let companion: SqliteCompanionRepository;
let uow: SqliteUnitOfWork;
let dashboard: GetDashboardData;
const now = new Date(2026, 11, 7, 12);
const clock = { now: () => new Date(now) };

beforeEach(() => {
  db = openDatabase(':memory:');
  progression = new SqliteProgressionRepository(db);
  companion = new SqliteCompanionRepository(db);
  uow = new SqliteUnitOfWork(db);
  dashboard = new GetDashboardData(new SqliteIntakeRepository(db), new SqliteEyeBreakRepository(db),
    new SqliteSettingsRepository(db), clock, companion, new SqliteFocusSessionRepository(db),
    new SqliteDailyTaskRepository(db), progression, uow);
});
afterEach(() => db.close());

const failingCompanion = (): ICompanionRepository => ({ get: id => companion.get(id), save: () => { throw new Error('simulated companion write failure'); } });
const failingProgression = (): IProgressionRepository => ({ get: id => progression.get(id), save: () => { throw new Error('simulated progression write failure'); } });

describe('V7 progression SQLite persistence and transactions', () => {
  it('round-trips all state fields, isolates SQL-like identities, and returns independent JSON objects', () => {
    const id = "member' OR 1=1 --";
    const state = { ...P.initial(), currentStreak: 7, longestStreak: 10, lastCheckinDate: dateKey(now),
      streakFreezes: 2, lastFreezeUsedDate: '2026-12-05', lastBrokenStreak: 10, xp: 750, updatedAt: now.toISOString(),
      claimedQuests: { [dateKey(now)]: { focus: { xpAwarded: true, shellsClaimed: false } } } };
    progression.save(id, state);
    expect(progression.get(id)).toEqual(state);
    const copy = progression.get(id);
    copy.claimedQuests[dateKey(now)]!.focus!.shellsClaimed = true;
    expect(progression.get(id)).toEqual(state);
    expect(progression.get('member')).toEqual(P.initial());
    progression.save(id, { ...state, xp: 751 });
    expect(progression.get(id).xp).toBe(751);
  });

  it('rolls back check-in state and all rewards if companion persistence fails', () => {
    const checkin = new DailyCheckIn(progression, failingCompanion(), clock, uow);
    expect(() => checkin.execute('member')).toThrow('simulated companion write failure');
    expect(progression.get('member')).toEqual(P.initial());
    expect(companion.get('member').shells).toBe(20);
    expect(new DailyCheckIn(progression, companion, clock, uow).execute('member').xpEarned).toBe(15);
  });

  it('rolls back shield spending if progression persistence fails', () => {
    companion.save('member', { ...companion.get('member'), shells: 100 });
    const buy = new BuyStreakFreeze(failingProgression(), companion, clock, uow);
    expect(() => buy.execute('member')).toThrow('simulated progression write failure');
    expect(companion.get('member').shells).toBe(100);
    expect(progression.get('member').streakFreezes).toBe(0);
  });

  it('rolls back a claim marker if bonus shell persistence fails, allowing a safe retry', () => {
    new CompleteEyeBreak(new SqliteEyeBreakRepository(db), clock, { next: () => 'break' }, companion, uow).execute('member');
    const claim = new ClaimDailyQuest(progression, failingCompanion(), dashboard, clock, uow);
    expect(() => claim.execute('member', 'wellness')).toThrow('simulated companion write failure');
    expect(progression.get('member')).toMatchObject({ xp: 20,
      claimedQuests: { [dateKey(now)]: { wellness: { xpAwarded: true, shellsClaimed: false } } } });
    expect(companion.get('member').shells).toBe(30);
    expect(new ClaimDailyQuest(progression, companion, dashboard, clock, uow).execute('member', 'wellness'))
      .toEqual({ questId: 'wellness', alreadyClaimed: false, shellsEarned: 10 });
    expect(companion.get('member').shells).toBe(40);
  });

  it('persists broken streak evaluation once and preserves its history across repository instances', () => {
    progression.save('member', { ...P.initial(), currentStreak: 9, longestStreak: 9, lastCheckinDate: '2026-12-03' });
    expect(dashboard.execute('member').progression).toMatchObject({ currentStreak: 0, lastBrokenStreak: 9, streakStatus: 'broken' });
    expect(new SqliteProgressionRepository(db).get('member')).toMatchObject({ currentStreak: 0, lastBrokenStreak: 9 });
    expect(dashboard.execute('member').progression.lastBrokenStreak).toBe(9);
    expect(new DailyCheckIn(progression, companion, clock, uow).execute('member').previousStreakBroken).toBe(9);
  });

  it('merges XP additively and unions both claim markers without replacing member streaks', () => {
    progression.save('member', { ...P.initial(), currentStreak: 6, longestStreak: 12,
      lastCheckinDate: '2026-12-06', streakFreezes: 2, xp: 55, updatedAt: now.toISOString(),
      claimedQuests: { [dateKey(now)]: { hydration: { xpAwarded: true, shellsClaimed: true }, focus: { xpAwarded: true, shellsClaimed: false } } } });
    progression.save('guest_source', { ...P.initial(), xp: 50, updatedAt: now.toISOString(),
      claimedQuests: { [dateKey(now)]: { focus: { xpAwarded: true, shellsClaimed: true }, wellness: { xpAwarded: true, shellsClaimed: false } } } });
    const merge = new SqliteGuestMergeRepository(db);
    expect(merge.merge('guest_source', 'member')).toBe(true);
    expect(progression.get('member')).toMatchObject({ currentStreak: 6, longestStreak: 12,
      lastCheckinDate: '2026-12-06', streakFreezes: 2, xp: 105,
      claimedQuests: { [dateKey(now)]: {
        hydration: { xpAwarded: true, shellsClaimed: true }, focus: { xpAwarded: true, shellsClaimed: true },
        wellness: { xpAwarded: true, shellsClaimed: false },
      } } });
    expect(progression.get('guest_source')).toEqual(P.initial());
    expect(merge.merge('guest_source', 'member')).toBe(false);
    expect(progression.get('member').xp).toBe(105);
  });

  it('rolls back the entire guest merge, including previously transferred activity, on progression failure', () => {
    new CompleteEyeBreak(new SqliteEyeBreakRepository(db), clock, { next: () => 'guest-break' }, companion, uow).execute('guest_source');
    dashboard.execute('guest_source');
    db.exec(`CREATE TRIGGER fail_member_progression BEFORE INSERT ON user_progression
      WHEN NEW.user_id = 'member' BEGIN SELECT RAISE(ABORT, 'merge persistence failure'); END;`);
    expect(() => new SqliteGuestMergeRepository(db).merge('guest_source', 'member')).toThrow('merge persistence failure');
    expect(progression.get('guest_source').xp).toBe(20);
    expect(progression.get('member').xp).toBe(0);
    expect(db.prepare('SELECT user_id FROM eye_breaks WHERE id = ?').get('guest-break')?.user_id).toBe('guest_source');
    expect(companion.get('guest_source').shells).toBe(30);
    expect(companion.get('member').shells).toBe(20);
  });

  it('survives database reopen and migration replay without duplicate check-in rewards', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pulseflow-v7-'));
    const file = join(dir, 'progression.sqlite');
    let disk: DatabaseSync | undefined;
    try {
      disk = openDatabase(file);
      const checkin = new DailyCheckIn(new SqliteProgressionRepository(disk), new SqliteCompanionRepository(disk), clock, new SqliteUnitOfWork(disk));
      expect(checkin.execute('member').alreadyCheckedIn).toBe(false);
      disk.close();
      disk = openDatabase(file);
      const again = new DailyCheckIn(new SqliteProgressionRepository(disk), new SqliteCompanionRepository(disk), clock, new SqliteUnitOfWork(disk));
      expect(again.execute('member')).toMatchObject({ alreadyCheckedIn: true, xpEarned: 0, shellsEarned: 0 });
      expect(new SqliteProgressionRepository(disk).get('member').xp).toBe(15);
      expect(new SqliteCompanionRepository(disk).get('member').shells).toBe(25);
      expect(disk.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(row => row.version)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    } finally {
      disk?.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
