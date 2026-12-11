/** Shared API & Live Activity types matching docs/API_CONTRACT.md. */

export type CompanionSpecies = "sea_otter" | "axolotl" | "seal" | "penguin" | "capybara";
export type HabitatId = "sunlit_cove" | "onsen_bamboo" | "coral_reef" | "koi_pond" | "aurora_lagoon";
export type DrinkType = "water" | "electrolyte" | "coconut_water" | "herbal_tea" | "iced_tea_vn" | "green_tea" | "matcha" | "milk_tea" | "ca_phe_sua_da" | "bac_xiu" | "espresso" | "cold_brew";
export type SafetyStatus = "ok" | "pacing_fast" | "overhydration_caution" | "overhydration_high";

export interface IntakeRecord {
  id: string;
  drinkType: DrinkType;
  label: string;
  volumeMl: number;
  effectiveHydrationMl: number;
  caffeineMg: number;
  sugarG: number;
  consumedAt: string;
}

export interface HydrationSummary {
  effectiveHydrationMl: number;
  rawVolumeMl: number;
  goalMl: number;
  percent: number;
  lastHourMl?: number;
  safetyStatus?: SafetyStatus;
}

export interface LiveActivitySnapshot {
  percent: number;
  effectiveMl: number;
  goalMl: number;
  species: CompanionSpecies;
  petName: string;
  mateName: string | null;
  caffeineMg: number;
  nextSipMin: number;
  safetyStatus: SafetyStatus;
  streakDays: number;
  updatedAtIso: string;
}

export interface MobileDashboard {
  hydration: HydrationSummary;
  caffeine: {
    activeMgNow: number;
    bedtimeMg: number;
    dailyMg: number;
    dailyLimitMg: number;
  };
  companion: {
    species: CompanionSpecies;
    activeHabitat: HabitatId;
    shells: number;
    unlockedSpecies: CompanionSpecies[];
    pairedSpecies: CompanionSpecies[];
  };
  progression: {
    level: number;
    xp: number;
    streakDays: number;
    checkedInToday: boolean;
    checkinDayInCycle: number;
  };
  /** Subset of `UserSettings` (API contract); absent offline → defaults 07:30 / 23:00. */
  settings?: { wakeTime: string; sleepTime: string };
  intakes: IntakeRecord[];
  weeklyHistory: Array<{ dayLabel: string; percent: number; isToday?: boolean }>;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

/**
 * The subset of the BFF `GET /bff/v1/dashboard` payload the phone reads
 * (backend/src/bff/schemas/responses.ts `dashboardSchema`). `toMobileDashboard` maps it to `MobileDashboard`.
 */
export interface BackendDashboard {
  hydration: {
    rawVolumeMl: number;
    effectiveHydrationMl: number;
    goalMl: number;
    percent: number;
    safety: { lastHourVolumeMl: number; status: SafetyStatus };
  };
  caffeine: { totalLoggedMg: number; activeCaffeineMg: number; limitMg: number; projectedAtBedtimeMg: number };
  weeklyStreak: Array<{ dayLabel: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun"; hydrationPct: number; isToday: boolean }>;
  recentIntakes: Array<Omit<IntakeRecord, "consumedAt"> & { loggedAt: string }>;
  settings: { wakeTime: string; sleepTime: string };
  companion: {
    species: CompanionSpecies;
    activeHabitat: HabitatId;
    shells: number;
    unlockedSpecies: CompanionSpecies[];
    pairedSpecies: CompanionSpecies[];
  };
  progression: { checkedInToday: boolean; checkinDayInCycle: number; currentStreak: number; level: number; xpInCurrentLevel: number };
}
