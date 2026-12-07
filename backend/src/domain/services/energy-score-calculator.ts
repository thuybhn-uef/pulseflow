import type { CaffeineStatus, EnergyState } from '../entities/models.js';

export interface RhythmContext {
  now: Date;
  wakeTime: string;
  sleepTime: string;
  rawVolumeMl: number;
  totalLoggedMg: number;
}

export class EnergyScoreCalculator {
  static pacing(now: Date, wakeTime: string, sleepTime: string): number {
    const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h! * 60 + m!; };
    const wake = minutes(wakeTime);
    const sleep = minutes(sleepTime);
    const planned = (sleep - wake + 1440) % 1440 || 1440;
    const current = now.getHours() * 60 + now.getMinutes();
    // Overnight schedules continue after midnight until the configured sleep time.
    const elapsed = sleep < wake && current < sleep ? current + 1440 - wake : current - wake;
    return Math.max(0.08, Math.min(1, elapsed / planned));
  }

  static calculate(effectiveHydrationMl: number, dailyWaterGoalMl: number, completedEyeBreaks: number, status: CaffeineStatus, context: RhythmContext) {
    const pacingFraction = this.pacing(context.now, context.wakeTime, context.sleepTime);
    const expectedMl = Math.round(dailyWaterGoalMl * pacingFraction);
    const expectedBreaks = Math.max(1, Math.min(8, Math.round(pacingFraction * 8)));
    const hydrationPoints = Math.max(0, Math.min(60, Math.round(effectiveHydrationMl / Math.max(250, expectedMl) * 60)));
    const eyeBreakPoints = Math.max(0, Math.min(25, Math.round(completedEyeBreaks / expectedBreaks * 25)));
    const caffeinePoints = { optimal: 15, moderate: 8, caution: 0 }[status];
    const isInsufficientData = context.rawVolumeMl === 0 && completedEyeBreaks === 0 && context.totalLoggedMg === 0 && pacingFraction < 0.25;
    const score = Math.min(status === 'caution' ? 60 : 100, hydrationPoints + eyeBreakPoints + caffeinePoints);
    const state: EnergyState = status === 'caution' ? 'Caffeine Caution' : isInsufficientData ? 'No Data Yet'
      : score >= 80 ? 'Peak Flow' : score >= 55 ? 'Steady Rhythm' : score >= 30 ? 'Recharge Soon' : 'Low Battery';
    return { score, state, hydrationPoints, eyeBreakPoints, caffeinePoints, isInsufficientData };
  }
}
