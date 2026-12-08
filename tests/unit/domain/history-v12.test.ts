import { describe, expect, it } from 'vitest';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';
import { ProgressionCalculator } from '../../../backend/src/domain/services/progression.js';
import { trimDateHistory } from '../../../backend/src/domain/services/date-history.js';

describe('V12 bounded domain date histories', () => {
  it('keeps the last calendar days including today without mutating its input', () => {
    const input = { '2026-10-24': 1, '2026-10-25': 2, '2026-12-08': 3, '2026-12-09': 4, invalid: 5 };
    expect(trimDateHistory(input, '2026-12-08', 45)).toEqual({ '2026-10-25': 2, '2026-12-08': 3 });
    expect(Object.keys(input)).toHaveLength(5);
  });

  it('trims companion rewards on write, including when the daily cap is exhausted', () => {
    const today = '2026-12-08';
    const rewards = { drink: 40, eyeBreak: 80, focus: 90, task: 45 };
    const state = { ...OttiCompanion.initial(), dailyRewards: { '2026-10-24': rewards, '2026-10-25': rewards, [today]: rewards } };
    const result = OttiCompanion.reward(state, today, 'drink');
    expect(result.shellsEarned).toBe(0);
    expect(Object.keys(result.state.dailyRewards)).toEqual(['2026-10-25', today]);
    expect(Object.keys(state.dailyRewards)).toHaveLength(3);
  });

  it('trims progression claims while preserving recent idempotency flags', () => {
    const claims = { hydration: { xpAwarded: true, shellsClaimed: true } };
    const state = { ...ProgressionCalculator.initial(), claimedQuests: {
      '2026-10-24': claims, '2026-10-25': claims, '2026-12-08': claims,
    } };
    const result = ProgressionCalculator.awardQuestXp(state, '2026-12-08', {
      effectiveHydrationMl: 1500, waterGoalMl: 2000, focusSessions: 0, eyeBreaks: 0, completedTasks: 0,
    });
    expect(Object.keys(result.claimedQuests)).toEqual(['2026-10-25', '2026-12-08']);
    expect(result.claimedQuests['2026-12-08']!.hydration).toEqual(claims.hydration);
    expect(result.xp).toBe(0);
  });
});
