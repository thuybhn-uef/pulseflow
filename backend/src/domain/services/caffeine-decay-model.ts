import type { CaffeineStatus, DecayPoint, IntakeRecord } from '../entities/models.js';
import { dayStart, nextBedtime } from './time.js';

export class CaffeineDecayModel {
  static readonly halfLifeHours = 5;

  static remaining(caffeineMg: number, loggedAt: Date, at: Date, halfLifeHours = 5): number {
    const hours = (at.getTime() - loggedAt.getTime()) / 3_600_000;
    return hours < 0 ? 0 : caffeineMg * Math.pow(0.5, hours / halfLifeHours);
  }

  private static total(intakes: readonly IntakeRecord[], at: Date, halfLifeHours = 5): number {
    return intakes.reduce((sum, intake) => sum + this.remaining(intake.caffeineMg, new Date(intake.loggedAt), at, halfLifeHours), 0);
  }

  static active(intakes: readonly IntakeRecord[], at: Date, halfLifeHours = 5): number {
    return Math.round(this.total(intakes, at, halfLifeHours));
  }

  static status(totalLoggedMg: number, projectedAtBedtimeMg: number, dailyLimit: number): CaffeineStatus {
    if (totalLoggedMg > dailyLimit || projectedAtBedtimeMg > 80) return 'caution';
    if (totalLoggedMg > dailyLimit * 0.75 || projectedAtBedtimeMg > 50) return 'moderate';
    return 'optimal';
  }

  static cutoff(intakes: readonly IntakeRecord[], now: Date, sleepTime: string) {
    const bedtime = nextBedtime(now, sleepTime);
    const known = intakes.filter(intake => new Date(intake.loggedAt).getTime() <= now.getTime());
    const availableMg = 50 - this.total(known, bedtime);
    // If residual caffeine already uses the entire budget, no extra dose is possible.
    if (availableMg <= 0) return { safeCutoffTime: '00:00', cutoffPassed: true };
    const leadMs = 5 * Math.log2(125 / availableMg) * 3_600_000;
    const cutoff = new Date(bedtime.getTime() - leadMs);
    const start = dayStart(now);
    if (cutoff < start) return { safeCutoffTime: '00:00', cutoffPassed: true };
    const safeCutoffTime = `${String(cutoff.getHours()).padStart(2, '0')}:${String(cutoff.getMinutes()).padStart(2, '0')}`;
    return { safeCutoffTime, cutoffPassed: now.getTime() > cutoff.getTime() };
  }

  static safeCutoffTime(sleepTime: string, intakes: readonly IntakeRecord[] = [], now = new Date()): string {
    return this.cutoff(intakes, now, sleepTime).safeCutoffTime;
  }

  static summarize(intakes: readonly IntakeRecord[], now: Date, sleepTime: string, limitMg: number) {
    const known = intakes.filter(intake => new Date(intake.loggedAt).getTime() <= now.getTime());
    const totalLoggedMg = known.filter(intake => new Date(intake.loggedAt) >= dayStart(now)).reduce((sum, intake) => sum + intake.caffeineMg, 0);
    const bedtime = nextBedtime(now, sleepTime);
    const projectedAtBedtimeMg = this.active(known, bedtime);
    const range = (at: Date): [number, number] => [this.active(known, at, 3.5), this.active(known, at, 7)];
    const decayCurve: DecayPoint[] = Array.from({ length: 7 }, (_, index) => {
      const hourOffset = index * 2;
      const at = new Date(now.getTime() + hourOffset * 3_600_000);
      const [lowMg, highMg] = range(at);
      return { hourOffset, label: hourOffset === 0 ? 'Now' : `+${hourOffset}h`, mg: this.active(known, at), lowMg, highMg };
    });
    return {
      totalLoggedMg, activeCaffeineMg: this.active(known, now), activeRangeMg: range(now), limitMg,
      projectedAtBedtimeMg, projectedRangeAtBedtimeMg: range(bedtime), sleepTime,
      ...this.cutoff(known, now, sleepTime), status: this.status(totalLoggedMg, projectedAtBedtimeMg, limitMg), decayCurve,
    };
  }
}
