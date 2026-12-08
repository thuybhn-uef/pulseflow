import type { DrinkCatalogItem, HydrationSafety, IntakeRecord } from '../entities/models.js';

export class HydrationCalculator {
  static safety(todayIntakes: readonly IntakeRecord[], goalMl: number, now: Date): HydrationSafety {
    const dailyCautionMl = Math.max(3500, Math.round(goalMl * 1.5));
    const dailyHighRiskMl = Math.max(4500, Math.round(goalMl * 2));
    const rawVolumeMl = todayIntakes.reduce((sum, intake) => sum + intake.volumeMl, 0);
    const lastHourVolumeMl = todayIntakes.reduce((sum, intake) => {
      const elapsed = now.getTime() - Date.parse(intake.loggedAt);
      return sum + (elapsed >= 0 && elapsed <= 60 * 60_000 ? intake.volumeMl : 0);
    }, 0);
    const status = rawVolumeMl >= dailyHighRiskMl ? 'overhydration_high'
      : rawVolumeMl >= dailyCautionMl ? 'overhydration_caution'
        : lastHourVolumeMl > 1000 ? 'pacing_fast' : 'ok';
    return { minRecommendedMl: 1500, idealMinMl: 2000, idealMaxMl: 2500, hourlySafeMaxMl: 1000,
      dailyCautionMl, dailyHighRiskMl, lastHourVolumeMl, status, rewardPaused: status !== 'ok' };
  }

  static effective(volumeMl: number, hydrationFactor: number): number {
    return Math.round(volumeMl * hydrationFactor);
  }

  static caffeine(volumeMl: number, drink: Readonly<DrinkCatalogItem>, customCaffeineMg?: number): number {
    return customCaffeineMg ?? Math.round((volumeMl / drink.defaultVolumeMl) * drink.defaultCaffeineMg);
  }

  static totals(intakes: readonly IntakeRecord[], goalMl: number) {
    const rawVolumeMl = intakes.reduce((sum, intake) => sum + intake.volumeMl, 0);
    const effectiveHydrationMl = intakes.reduce((sum, intake) => sum + intake.effectiveHydrationMl, 0);
    return {
      rawVolumeMl,
      effectiveHydrationMl,
      goalMl,
      percent: Math.min(100, Math.round(effectiveHydrationMl / goalMl * 100)),
      remainingMl: Math.max(0, goalMl - effectiveHydrationMl),
    };
  }
}
