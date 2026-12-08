// Mirrors docs/API_CONTRACT.md (V3, backward compatible with V2). V3 fields are optional so an older BFF still renders.
export type DrinkType =
  | "water"
  | "electrolyte"
  | "coconut_water"
  | "herbal_tea"
  | "iced_tea_vn"
  | "green_tea"
  | "matcha"
  | "milk_tea"
  | "ca_phe_sua_da"
  | "bac_xiu"
  | "espresso"
  | "cold_brew";

export type AccessoryId = "none" | "sunglasses" | "headphones" | "bucket_hat" | "leaf_crown" | "boba_float";

// V8 Cove Shop (§7)
export type CompanionSpecies = "sea_otter" | "capybara" | "axolotl" | "seal" | "penguin";
export type HabitatId = "sunlit_cove" | "onsen_bamboo" | "coral_reef" | "koi_pond" | "aurora_lagoon";
export type ShopCategory = "species" | "habitat" | "accessory" | "pair";

// V11 Companion pair mate (§8)
export interface PairCatalogItem {
  species: CompanionSpecies;
  mateName: string;
  label: string;
  costShells: number;
  speciesUnlocked: boolean;
  paired: boolean;
}

export interface ShopCatalogItem<T extends string = string> {
  id: T;
  label: string;
  costShells: number;
  unlocked: boolean;
  equipped: boolean;
}

export type OttiMood = "chill" | "hydrated" | "zoomies" | "overcaffeinated";

export interface DrinkCatalogItem {
  type: DrinkType;
  label: string;
  region: "global" | "vn";
  hydrationFactor: number;
  defaultVolumeMl: number;
  defaultCaffeineMg: number;
  caffeineRangeMg: [number, number];
  accentColor: string;
  defaultSugarG?: number;
  sugarRangeG?: [number, number];
}

export interface AccessoryItem {
  id: AccessoryId;
  label: string;
  costShells: number;
  unlocked: boolean;
  equipped: boolean;
}

export interface CompanionViewModel {
  name: string;
  /** V8: defaults to `sea_otter` on older BFFs. */
  species: CompanionSpecies;
  unlockedSpecies?: CompanionSpecies[];
  speciesCatalog?: ShopCatalogItem<CompanionSpecies>[];
  activeHabitat?: HabitatId;
  unlockedHabitats?: HabitatId[];
  habitatCatalog?: ShopCatalogItem<HabitatId>[];
  /** V11: species that already have a mate (defaults to [] on older BFFs). */
  pairedSpecies?: CompanionSpecies[];
  pairCatalog?: PairCatalogItem[];
  mood: OttiMood;
  level: number;
  xp: number;
  nextLevelXp: number;
  shells: number;
  equippedAccessory: AccessoryId;
  unlockedAccessories: AccessoryId[];
  accessories: AccessoryItem[];
  speechBubble: string;
}

export interface UserSettings {
  dailyWaterGoalMl: number;
  caffeineLimitMg: number;
  wakeTime: string;
  sleepTime: string;
  eyeBreakIntervalMin: number;
  reminderIntervalMin: number;
  liveActivityEnabled: boolean;
  soundEnabled: boolean;
  onboardingCompleted: boolean;
}

export interface IntakeRecord {
  id: string;
  drinkType: DrinkType;
  label: string;
  volumeMl: number;
  effectiveHydrationMl: number;
  caffeineMg: number;
  sugarG?: number;
  accentColor: string;
  loggedAt: string;
}

export type SugarStatus = "low" | "moderate" | "crash_risk";

export interface FocusSessionRecord {
  id: string;
  durationMin: number;
  taskId: string | null;
  taskTitle: string | null;
  completedAt: string;
}

export interface DailyTaskRecord {
  id: string;
  title: string;
  done: boolean;
  focusMinutes: number;
  createdAt: string;
  completedAt: string | null;
}

export interface DecayPoint {
  hourOffset: number;
  label: string;
  mg: number;
  lowMg: number;
  highMg: number;
}

export interface WeeklyStreakDay {
  date: string;
  dayLabel: string;
  hydrationPct: number;
  goalMet: boolean;
  isToday: boolean;
}

export type EnergyState = "Peak Flow" | "Steady Rhythm" | "Recharge Soon" | "Low Battery" | "No Data Yet" | "Caffeine Caution";
export type CaffeineStatus = "optimal" | "moderate" | "caution";

export interface DashboardViewModel {
  energy: {
    score: number;
    state: EnergyState;
    hydrationPoints: number;
    eyeBreakPoints: number;
    caffeinePoints: number;
    isInsufficientData: boolean;
    nextActionTip: string;
  };
  hydration: {
    rawVolumeMl: number;
    effectiveHydrationMl: number;
    goalMl: number;
    percent: number;
    remainingMl: number;
    expectedByNowMl: number;
    nextReminderInMin: number;
    /** V13: absent on pre-V13 BFFs. */
    safety?: HydrationSafety;
  };
  caffeine: {
    totalLoggedMg: number;
    activeCaffeineMg: number;
    activeRangeMg: [number, number];
    limitMg: number;
    projectedAtBedtimeMg: number;
    projectedRangeAtBedtimeMg: [number, number];
    sleepTime: string;
    safeCutoffTime: string;
    cutoffPassed: boolean;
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
  companion: CompanionViewModel;
  sugar?: { totalSugarG: number; limitG: number; status: SugarStatus };
  focus?: { completedSessionsToday: number; totalFocusMinutesToday: number; recentSessions: FocusSessionRecord[] };
  tasks?: DailyTaskRecord[];
  /** V7 (docs/API_CONTRACT.md §6.2). */
  progression?: ProgressionViewModel;
}

/* ---------- V7 Progression (docs/API_CONTRACT.md §6) ---------- */

export type QuestId = "checkin" | "hydration" | "focus" | "wellness";

export interface DailyQuestItem {
  id: QuestId;
  xp: number;
  shells: number;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export type StreakStatus = "new" | "active" | "at_risk" | "saved_by_freeze" | "broken";

export interface ProgressionViewModel {
  checkedInToday: boolean;
  checkinDayInCycle: number; // 1..7
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number; // 0..3
  streakFreezeCost: number;
  streakStatus: StreakStatus;
  lastBrokenStreak: number;
  xp: number;
  level: number;
  xpInCurrentLevel: number;
  nextLevelXp: number;
  dailyQuests: DailyQuestItem[];
}

export interface LiveActivityViewModel {
  enabled: boolean;
  companion: { name: "Otti"; mood: OttiMood; equippedAccessory: AccessoryId; shells: number; level: number };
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
      focusMinutesToday?: number;
      tasksCompleted?: number;
      tasksTotal?: number;
      sugarG?: number;
      sugarStatus?: SugarStatus;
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

export interface CheckInResponse extends Snapshots {
  checkedIn: true;
  alreadyCheckedIn: boolean;
  dayInCycle: number;
  xpEarned: number;
  shellsEarned: number;
  freezeEarned: boolean;
  usedFreeze: boolean;
  previousStreakBroken: number;
}

export interface BuyFreezeResponse extends Snapshots {
  streakFreezes: number;
}

/** Not yet in the contract (§6 says quests auto-credit); fields optional until the BFF locks them. */
export interface ClaimQuestResponse extends Snapshots {
  xpEarned?: number;
  shellsEarned?: number;
}

/* ---------- V4 Auth (docs/API_CONTRACT.md §4.2–4.3) ---------- */

export type AuthProvider = "password" | "google" | "facebook";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  providers: AuthProvider[];
  /** V5: OAuth & pre-V5 accounts default to true. */
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthMeResponse {
  authenticated: boolean;
  isGuest: boolean;
  guestId: string | null;
  user: AuthUser | null;
  providers: {
    google: { enabled: boolean; loginUrl: string };
    facebook: { enabled: boolean; loginUrl: string };
  };
  /** V5 §5.1 */
  emailDelivery?: { configured: boolean; provider: "resend" | "smtp" | "dev_preview" };
}

/** Response of POST /auth/login (200) and /auth/verify-email (200). */
export interface AuthMutationResponse extends Snapshots {
  user: AuthUser;
  mergedFromGuest: boolean;
}

/* ---------- V5 Email OTP & password reset (docs/API_CONTRACT.md §5.2) ---------- */

export type EmailDelivery = "sent" | "dev_preview";

/** Response of POST /auth/register (201). */
export interface RegisterPendingResponse {
  verificationRequired: true;
  email: string;
  expiresInSec: number;
  cooldownSec: number;
  delivery: EmailDelivery;
  devPreviewCode?: string;
}

/** Response of POST /auth/resend-verification and /auth/forgot-password (200). */
export interface OtpSentResponse {
  sent: true;
  expiresInSec: number;
  cooldownSec: number;
  delivery: EmailDelivery;
  devPreviewCode?: string;
}

/** Response of POST /auth/reset-password (200). */
export interface ResetPasswordResponse {
  reset: true;
}

/* ---------------- V13 safe hydration ---------------- */

export type HydrationSafetyLevel = "ok" | "pacing_fast" | "overhydration_caution" | "overhydration_high";

export interface HydrationSafety {
  minRecommendedMl: number;
  idealMinMl: number;
  idealMaxMl: number;
  hourlySafeMaxMl: number;
  dailyCautionMl: number;
  dailyHighRiskMl: number;
  lastHourVolumeMl: number;
  status: HydrationSafetyLevel;
  rewardPaused: boolean;
}
