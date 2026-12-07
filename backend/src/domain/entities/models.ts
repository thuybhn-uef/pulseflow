export type DrinkType = 'water' | 'electrolyte' | 'herbal_tea' | 'green_tea' | 'matcha' | 'espresso' | 'cold_brew';

export interface DrinkCatalogItem {
  type: DrinkType;
  label: string;
  hydrationFactor: number;
  defaultVolumeMl: number;
  defaultCaffeineMg: number;
  accentColor: string;
}

export interface UserSettings {
  dailyWaterGoalMl: number;
  caffeineLimitMg: number;
  sleepTime: string;
  eyeBreakIntervalMin: number;
  reminderIntervalMin: number;
  liveActivityEnabled: boolean;
  soundEnabled: boolean;
}

export const DEFAULT_SETTINGS: Readonly<UserSettings> = Object.freeze({
  dailyWaterGoalMl: 2400,
  caffeineLimitMg: 300,
  sleepTime: '23:00',
  eyeBreakIntervalMin: 20,
  reminderIntervalMin: 45,
  liveActivityEnabled: true,
  soundEnabled: true,
});

export interface IntakeRecord {
  id: string;
  drinkType: DrinkType;
  label: string;
  volumeMl: number;
  effectiveHydrationMl: number;
  caffeineMg: number;
  accentColor: string;
  loggedAt: string;
}

export interface EyeBreakSession {
  id: string;
  durationSec: number;
  completedAt: string;
}

export type CaffeineStatus = 'optimal' | 'moderate' | 'caution';
export type EnergyState = 'Peak Flow' | 'Steady Rhythm' | 'Recharge Soon' | 'Low Battery';

export interface DecayPoint {
  hourOffset: number;
  label: string;
  mg: number;
}

export interface WeeklyStreakDay {
  date: string;
  dayLabel: string;
  hydrationPct: number;
  goalMet: boolean;
  isToday: boolean;
}

export class EntityNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntityNotFoundError';
  }
}
