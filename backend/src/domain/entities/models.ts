export type DrinkType = 'water' | 'electrolyte' | 'coconut_water' | 'herbal_tea' | 'iced_tea_vn' | 'green_tea' | 'matcha' | 'milk_tea' | 'ca_phe_sua_da' | 'bac_xiu' | 'espresso' | 'cold_brew';

export interface DrinkCatalogItem {
  type: DrinkType;
  label: string;
  region: 'global' | 'vn';
  hydrationFactor: number;
  defaultVolumeMl: number;
  defaultCaffeineMg: number;
  defaultSugarG: number;
  sugarRangeG: [number, number];
  caffeineRangeMg: [number, number];
  accentColor: string;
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

export const DEFAULT_SETTINGS: Readonly<UserSettings> = Object.freeze({
  dailyWaterGoalMl: 2200,
  caffeineLimitMg: 300,
  wakeTime: '07:30',
  sleepTime: '23:00',
  eyeBreakIntervalMin: 20,
  reminderIntervalMin: 45,
  liveActivityEnabled: true,
  soundEnabled: true,
  onboardingCompleted: false,
});

export interface IntakeRecord {
  id: string;
  drinkType: DrinkType;
  label: string;
  volumeMl: number;
  effectiveHydrationMl: number;
  caffeineMg: number;
  sugarG: number;
  accentColor: string;
  loggedAt: string;
}

export interface EyeBreakSession {
  id: string;
  durationSec: number;
  completedAt: string;
}

export type HydrationSafetyLevel = 'ok' | 'pacing_fast' | 'overhydration_caution' | 'overhydration_high';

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

export interface SugarSummary {
  totalSugarG: number;
  limitG: number;
  status: 'low' | 'moderate' | 'crash_risk';
}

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

export type CaffeineStatus = 'optimal' | 'moderate' | 'caution';
export type EnergyState = 'Peak Flow' | 'Steady Rhythm' | 'Recharge Soon' | 'Low Battery' | 'No Data Yet' | 'Caffeine Caution';

export interface DecayPoint {
  hourOffset: number;
  label: string;
  mg: number;
  lowMg: number;
  highMg: number;
}

export type AccessoryId = 'none' | 'sunglasses' | 'headphones' | 'bucket_hat' | 'leaf_crown' | 'boba_float';
export type CompanionSpecies = 'sea_otter' | 'capybara' | 'axolotl' | 'seal' | 'penguin';
export type HabitatId = 'sunlit_cove' | 'onsen_bamboo' | 'coral_reef' | 'koi_pond' | 'aurora_lagoon';
export type ShopCategory = 'species' | 'habitat' | 'accessory' | 'pair';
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
export interface CompanionShopAction {
  category: ShopCategory;
  action: 'unlock' | 'equip';
  itemId: string;
}
export type OttiMood = 'chill' | 'hydrated' | 'zoomies' | 'overcaffeinated';
export interface AccessoryItem {
  id: AccessoryId;
  label: string;
  costShells: number;
  unlocked: boolean;
  equipped: boolean;
}
export interface CompanionState {
  activeSpecies: CompanionSpecies;
  unlockedSpecies: CompanionSpecies[];
  pairedSpecies: CompanionSpecies[];
  activeHabitat: HabitatId;
  unlockedHabitats: HabitatId[];
  shells: number;
  totalEarnedShells: number;
  unlockedAccessories: AccessoryId[];
  equippedAccessory: AccessoryId;
  dailyRewards: Record<string, { drink: number; eyeBreak: number; focus?: number; task?: number }>;
}
export interface CompanionViewModel {
  name: 'Otti';
  species: CompanionSpecies;
  unlockedSpecies: CompanionSpecies[];
  speciesCatalog: ShopCatalogItem<CompanionSpecies>[];
  pairedSpecies: CompanionSpecies[];
  pairCatalog: PairCatalogItem[];
  activeHabitat: HabitatId;
  unlockedHabitats: HabitatId[];
  habitatCatalog: ShopCatalogItem<HabitatId>[];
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
export class DomainValidationError extends Error {}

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
