import type { DrinkCatalogItem, IntakeRecord, SugarSummary } from '../entities/models.js';
import { DomainValidationError } from '../entities/models.js';

export class SugarCalculator {
  static estimate(volumeMl: number, drink: Readonly<DrinkCatalogItem>, customSugarG?: number): number {
    if (customSugarG !== undefined && (!Number.isFinite(customSugarG) || customSugarG < 0 || customSugarG > 150)) {
      throw new DomainValidationError('customSugarG must be between 0 and 150');
    }
    return customSugarG ?? Math.round(volumeMl / drink.defaultVolumeMl * drink.defaultSugarG);
  }

  static summarize(intakes: readonly Pick<IntakeRecord, 'sugarG'>[]): SugarSummary {
    const totalSugarG = intakes.reduce((sum, intake) => sum + intake.sugarG, 0);
    return { totalSugarG, limitG: 36, status: totalSugarG <= 18 ? 'low' : totalSugarG <= 36 ? 'moderate' : 'crash_risk' };
  }
}
