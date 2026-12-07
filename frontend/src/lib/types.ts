// Mirrors docs/API_CONTRACT.md §3 — do not diverge without Coordinator approval.
export type DrinkType =
  | "water"
  | "electrolyte"
  | "herbal_tea"
  | "green_tea"
  | "matcha"
  | "espresso"
  | "cold_brew";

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

export type EnergyState = "Peak Flow" | "Steady Rhythm" | "Recharge Soon" | "Low Battery";
export type CaffeineStatus = "optimal" | "moderate" | "caution";

export interface DashboardViewModel {
  energy: {
    score: number;
    state: EnergyState;
    hydrationPoints: number;
    eyeBreakPoints: number;
    caffeinePoints: number;
    nextActionTip: string;
  };
  hydration: {
    rawVolumeMl: number;
    effectiveHydrationMl: number;
    goalMl: number;
    percent: number;
    remainingMl: number;
    nextReminderInMin: number;
  };
  caffeine: {
    totalLoggedMg: number;
    activeCaffeineMg: number;
    limitMg: number;
    projectedAtBedtimeMg: number;
    sleepTime: string;
    safeCutoffTime: string;
    status: CaffeineStatus;
    decayCurve: DecayPoint[];
  };
  eyeBreak: {
    completedToday: number;
    targetToday: number;
    intervalMin: number;
    nextBreakInSec: number;
    lastBreakAt: string | null;
  };
  weeklyStreak: WeeklyStreakDay[];
  recentIntakes: IntakeRecord[];
  drinkCatalog: DrinkCatalogItem[];
  settings: UserSettings;
}

export interface LiveActivityViewModel {
  enabled: boolean;
  updatedAt: string;
  dynamicIsland: {
    minimal: {
      hydrationPct: number;
      accentColor: string;
      statusIcon: "drop" | "bolt" | "eye";
    };
    compact: {
      leadingText: string;
      trailingText: string;
      progress: number;
      accentColor: string;
    };
    expanded: {
      title: string;
      energyScore: number;
      energyState: string;
      effectiveHydrationMl: number;
      goalMl: number;
      hydrationPct: number;
      activeCaffeineMg: number;
      caffeineStatus: CaffeineStatus;
      nextEyeBreakMin: number;
      nextDrinkReminderMin: number;
      weeklyCompletedDays: boolean[];
      quickActionLabel: string;
    };
  };
  lockScreen: {
    headline: string;
    subline: string;
    hydrationPct: number;
    energyScore: number;
    nextBreakMin: number;
    caffeineMg: number;
    theme: "frosted-obsidian";
  };
  homeWidget: {
    hydrationPct: number;
    effectiveHydrationMl: number;
    goalMl: number;
    energyScore: number;
    nextCountdownLabel: string;
    quickLogDrink: { drinkType: "water"; volumeMl: 250; label: "+250ml" };
  };
}

export interface LandingViewModel {
  brand: { name: "PulseFlow"; tagline: string; version: string };
  drinkCatalog: DrinkCatalogItem[];
  previewLiveActivity: LiveActivityViewModel;
  architectureSummary: Array<{ layer: string; role: string }>;
  faqs: Array<{ question: string; answer: string }>;
}

/** Every write endpoint returns fresh snapshots of both surfaces. */
export interface Snapshots {
  dashboard: DashboardViewModel;
  liveActivity: LiveActivityViewModel;
}
