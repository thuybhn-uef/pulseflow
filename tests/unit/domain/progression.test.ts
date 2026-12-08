import { describe, expect, it } from 'vitest';
import { ProgressionCalculator as P } from '../../../backend/src/domain/services/progression.js';
import { dateKey, shiftDays } from '../../../backend/src/domain/services/time.js';

const empty = { effectiveHydrationMl: 0, waterGoalMl: 2200, focusSessions: 0, eyeBreaks: 0, completedTasks: 0 };

describe('pure V7 progression calculation', () => {
  it.each([
    [0, 1, 0, 60], [59, 1, 59, 60], [60, 2, 0, 120], [179, 2, 119, 120],
    [180, 3, 0, 180], [359, 3, 179, 180], [360, 4, 0, 240], [3300, 11, 0, 660],
  ])('maps %i XP onto the increasing level curve', (xp, level, xpInCurrentLevel, nextLevelXp) => {
    expect(P.level(xp)).toEqual({ level, xpInCurrentLevel, nextLevelXp });
  });

  it.each([
    [null, 0, 'new', 4], ['2026-12-07', 0, 'active', 4], ['2026-12-06', 0, 'at_risk', 4],
    ['2026-12-05', 1, 'at_risk', 4], ['2026-12-05', 0, 'broken', 0], ['2026-12-04', 3, 'broken', 0],
  ] as const)('evaluates last check-in %s with %i freezes', (lastCheckinDate, streakFreezes, streakStatus, currentStreak) => {
    const input = { ...P.initial(), lastCheckinDate, currentStreak: 4, streakFreezes };
    const before = structuredClone(input);
    expect(P.evaluate(input, '2026-12-07')).toMatchObject({ streakStatus, currentStreak });
    expect(input).toEqual(before);
  });

  it('retains the broken streak through repeated reads and distinguishes a saved check-in', () => {
    expect(P.evaluate({ ...P.initial(), lastCheckinDate: '2026-12-03', lastBrokenStreak: 8 }, '2026-12-07'))
      .toMatchObject({ currentStreak: 0, lastBrokenStreak: 8, streakStatus: 'broken' });
    expect(P.evaluate({ ...P.initial(), lastCheckinDate: '2026-12-07', lastFreezeUsedDate: '2026-12-07' }, '2026-12-07'))
      .toMatchObject({ checkedInToday: true, streakStatus: 'saved_by_freeze' });
  });

  it('uses calendar keys across month/year and DST boundaries', () => {
    expect(P.daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(P.daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    const local = new Date(2026, 2, 8, 0, 5);
    expect(P.daysBetween(dateKey(local), dateKey(shiftDays(local, 1)))).toBe(1);
  });

  it('exposes the exact seven escalating rewards', () => {
    expect(Array.from({ length: 7 }, (_, i) => P.checkinReward(i + 1))).toEqual([
      { xp: 15, shells: 5 }, { xp: 20, shells: 5 }, { xp: 25, shells: 10 }, { xp: 25, shells: 10 },
      { xp: 30, shells: 15 }, { xp: 35, shells: 15 }, { xp: 50, shells: 25 },
    ]);
  });

  it('uses the exact half-goal threshold and either wellness activity', () => {
    expect(P.quests(P.initial(), '2026-12-07', { ...empty, effectiveHydrationMl: 1099 })[1]?.completed).toBe(false);
    expect(P.quests(P.initial(), '2026-12-07', { ...empty, effectiveHydrationMl: 1100 })[1]?.completed).toBe(true);
    for (const activity of [{ eyeBreaks: 1 }, { completedTasks: 1 }]) {
      expect(P.quests(P.initial(), '2026-12-07', { ...empty, ...activity })[3]?.completed).toBe(true);
    }
  });

  it('awards XP once per quest/day without mutating input or auto-claiming shells', () => {
    const progress = { ...empty, effectiveHydrationMl: 1100, focusSessions: 1, eyeBreaks: 1 };
    const input = P.initial();
    const state = P.awardQuestXp(input, '2026-12-07', progress);
    expect(state.xp).toBe(75);
    expect(input.xp).toBe(0);
    expect(P.awardQuestXp(state, '2026-12-07', progress)).toEqual(state);
    expect(P.quests(state, '2026-12-07', progress).filter(q => q.claimed)).toEqual([]);
    expect(P.awardQuestXp(state, '2026-12-08', progress).xp).toBe(150);
    expect(P.quests(state, '2026-12-07', empty).every(q => !q.completed)).toBe(true);
  });
});
