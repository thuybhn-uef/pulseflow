import type { CaffeineStatus, EnergyState } from '../entities/models.js';

export class EnergyScoreCalculator {
  static calculate(effectiveHydrationMl: number, dailyWaterGoalMl: number, completedEyeBreaks: number, status: CaffeineStatus) {
    const hydrationPoints = Math.max(0, Math.min(50, Math.round(effectiveHydrationMl / dailyWaterGoalMl * 50)));
    const eyeBreakPoints = Math.max(0, Math.min(25, Math.round(completedEyeBreaks / 8 * 25)));
    const caffeinePoints = { optimal: 25, moderate: 16, caution: 6 }[status];
    const score = Math.max(0, Math.min(100, hydrationPoints + eyeBreakPoints + caffeinePoints));
    const state: EnergyState = score >= 80 ? 'Peak Flow' : score >= 55 ? 'Steady Rhythm' : score >= 30 ? 'Recharge Soon' : 'Low Battery';
    return { score, state, hydrationPoints, eyeBreakPoints, caffeinePoints };
  }
}
