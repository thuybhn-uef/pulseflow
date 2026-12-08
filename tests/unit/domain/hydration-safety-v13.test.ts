import { describe, expect, it } from 'vitest';
import type { IntakeRecord } from '../../../backend/src/domain/entities/models.js';
import { HydrationCalculator } from '../../../backend/src/domain/services/hydration-calculator.js';

const now = new Date('2026-12-08T12:00:00.000Z');
function intake(volumeMl: number, minutesAgo = 0): IntakeRecord {
  return { id: 'drink', drinkType: 'water', label: 'Water', volumeMl, effectiveHydrationMl: volumeMl,
    caffeineMg: 0, sugarG: 0, accentColor: '#22D3EE', loggedAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString() };
}

describe('V13 hydration safety', () => {
  it('returns contract thresholds and safe defaults for an empty day', () => {
    expect(HydrationCalculator.safety([], 2200, now)).toEqual({ minRecommendedMl: 1500, idealMinMl: 2000,
      idealMaxMl: 2500, hourlySafeMaxMl: 1000, dailyCautionMl: 3500, dailyHighRiskMl: 4500,
      lastHourVolumeMl: 0, status: 'ok', rewardPaused: false });
  });

  it.each([[1000, 'ok', false], [1001, 'pacing_fast', true]] as const)(
    'uses a strict hourly threshold at %i ml', (volumeMl, status, rewardPaused) => {
      expect(HydrationCalculator.safety([intake(volumeMl)], 2200, now))
        .toMatchObject({ lastHourVolumeMl: volumeMl, status, rewardPaused });
    });

  it('includes now and exactly sixty minutes ago, excluding older and future entries from the hourly sum', () => {
    const result = HydrationCalculator.safety([intake(500), intake(501, 60), intake(250, 60.001), intake(250, -0.001)], 2200, now);
    expect(result).toMatchObject({ lastHourVolumeMl: 1001, status: 'pacing_fast', rewardPaused: true });
  });

  it.each([
    [2200, 3499, 'ok'], [2200, 3500, 'overhydration_caution'],
    [2200, 4499, 'overhydration_caution'], [2200, 4500, 'overhydration_high'],
    [3000, 4499, 'ok'], [3000, 4500, 'overhydration_caution'],
    [3000, 5999, 'overhydration_caution'], [3000, 6000, 'overhydration_high'],
  ] as const)('applies goal %i daily boundary %i as %s', (goal, volume, status) => {
    expect(HydrationCalculator.safety([intake(volume, 120)], goal, now))
      .toMatchObject({ status, lastHourVolumeMl: 0, rewardPaused: status !== 'ok' });
  });

  it('rounds goal multipliers and prioritizes daily risk over fast pacing using raw volume', () => {
    const drinks = [{ ...intake(3500), effectiveHydrationMl: 10 }];
    expect(HydrationCalculator.safety(drinks, 2200, now)).toMatchObject({ status: 'overhydration_caution' });
    expect(HydrationCalculator.safety([intake(4500)], 2200, now)).toMatchObject({ status: 'overhydration_high' });
    expect(HydrationCalculator.safety([], 2501, now)).toMatchObject({ dailyCautionMl: 3752, dailyHighRiskMl: 5002 });
  });
});
