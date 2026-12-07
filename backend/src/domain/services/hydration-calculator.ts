import type { DrinkCatalogItem, IntakeRecord } from '../entities/models.js';

export class HydrationCalculator {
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
