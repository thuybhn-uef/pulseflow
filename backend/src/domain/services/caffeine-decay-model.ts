import type { CaffeineStatus, DecayPoint, IntakeRecord } from '../entities/models.js';
import { nextBedtime } from './time.js';

export class CaffeineDecayModel {
  static readonly halfLifeHours = 5;

  static remaining(caffeineMg: number, loggedAt: Date, at: Date): number {
    const hours = (at.getTime() - loggedAt.getTime()) / 3_600_000;
    return hours < 0 ? 0 : caffeineMg * Math.pow(0.5, hours / this.halfLifeHours);
  }

  static active(intakes: readonly IntakeRecord[], at: Date): number {
    return Math.round(intakes.reduce((sum, intake) => sum + this.remaining(intake.caffeineMg, new Date(intake.loggedAt), at), 0));
  }

  static status(activeMg: number, projectedMg: number, dailyLimit: number): CaffeineStatus {
    if (activeMg <= dailyLimit * 0.75 && projectedMg <= 50) return 'optimal';
    if (activeMg <= dailyLimit && projectedMg <= 80) return 'moderate';
    return 'caution';
  }

  // Recommended last time for a standard 125mg coffee to decay to 50mg at bedtime.
  static safeCutoffTime(sleepTime: string, doseMg = 125, thresholdMg = 50): string {
    const [hours, minutes] = sleepTime.split(':').map(Number);
    const leadMinutes = Math.max(0, this.halfLifeHours * Math.log2(doseMg / thresholdMg) * 60);
    const cutoff = ((Math.floor(hours! * 60 + minutes! - leadMinutes) % 1440) + 1440) % 1440;
    return `${String(Math.floor(cutoff / 60)).padStart(2, '0')}:${String(cutoff % 60).padStart(2, '0')}`;
  }

  static summarize(intakes: readonly IntakeRecord[], now: Date, sleepTime: string, limitMg: number) {
    const activeCaffeineMg = this.active(intakes, now);
    const projectedAtBedtimeMg = this.active(intakes, nextBedtime(now, sleepTime));
    const decayCurve: DecayPoint[] = Array.from({ length: 7 }, (_, index) => {
      const hourOffset = index * 2;
      return {
        hourOffset,
        label: hourOffset === 0 ? 'Now' : `+${hourOffset}h`,
        mg: this.active(intakes, new Date(now.getTime() + hourOffset * 3_600_000)),
      };
    });
    return {
      activeCaffeineMg,
      limitMg,
      projectedAtBedtimeMg,
      sleepTime,
      safeCutoffTime: this.safeCutoffTime(sleepTime),
      status: this.status(activeCaffeineMg, projectedAtBedtimeMg, limitMg),
      decayCurve,
    };
  }
}
