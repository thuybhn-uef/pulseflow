import { z } from 'zod';
import { accessoryIdSchema, drinkTypeSchema, settingsSchema } from './requests.js';

const nonnegative = z.number().int().nonnegative();
const percent = nonnegative.max(100);
const caffeineStatus = z.enum(['optimal', 'moderate', 'caution']);
const energyState = z.enum(['Peak Flow', 'Steady Rhythm', 'Recharge Soon', 'Low Battery', 'No Data Yet', 'Caffeine Caution']);
const mood = z.enum(['chill', 'hydrated', 'zoomies', 'overcaffeinated']);
const species = z.enum(['sea_otter', 'capybara', 'axolotl', 'seal', 'penguin']);
const habitat = z.enum(['sunlit_cove', 'onsen_bamboo', 'coral_reef', 'koi_pond', 'aurora_lagoon']);
const shopCatalogFields = { label: z.string(), costShells: nonnegative, unlocked: z.boolean(), equipped: z.boolean() };
const companionSummary = { name: z.literal('Otti'), mood, equippedAccessory: accessoryIdSchema, shells: nonnegative, level: z.number().int().min(1),
  species, unlockedSpecies: z.array(species).min(1).max(5), speciesCatalog: z.array(z.strictObject({ id: species, ...shopCatalogFields })).length(5),
  pairedSpecies: z.array(species).max(5), pairCatalog: z.array(z.strictObject({ species, mateName: z.string(), label: z.string(),
    costShells: nonnegative, speciesUnlocked: z.boolean(), paired: z.boolean() })).length(5),
  activeHabitat: habitat, unlockedHabitats: z.array(habitat).min(1).max(5), habitatCatalog: z.array(z.strictObject({ id: habitat, ...shopCatalogFields })).length(5) };
export const companionSchema = z.strictObject({
  ...companionSummary, xp: nonnegative.max(39), nextLevelXp: z.literal(40),
  unlockedAccessories: z.array(accessoryIdSchema).min(1).max(6), speechBubble: z.string(),
  accessories: z.array(z.strictObject({ id: accessoryIdSchema, label: z.string(), costShells: nonnegative, unlocked: z.boolean(), equipped: z.boolean() })).length(6),
});
const isoTime = z.iso.datetime();
export const drinkCatalogItemSchema = z.strictObject({
  type: drinkTypeSchema, region: z.enum(['global', 'vn']), caffeineRangeMg: z.tuple([nonnegative, nonnegative]),
  label: z.string(), hydrationFactor: z.number().positive(), defaultVolumeMl: nonnegative,
  defaultCaffeineMg: nonnegative, accentColor: z.string().regex(/^#[0-9A-F]{6}$/),
  defaultSugarG: nonnegative, sugarRangeG: z.tuple([nonnegative, nonnegative]),
});
export const intakeRecordSchema = z.strictObject({
  id: z.string(), drinkType: drinkCatalogItemSchema.shape.type, label: z.string(), volumeMl: nonnegative,
  effectiveHydrationMl: nonnegative, caffeineMg: nonnegative, accentColor: z.string(), loggedAt: isoTime,
  sugarG: z.number().nonnegative(),
});
export const eyeBreakRecordSchema = z.strictObject({ id: z.string(), durationSec: nonnegative, completedAt: isoTime });
const sugarStatus = z.enum(['low', 'moderate', 'crash_risk']);
export const sugarSummarySchema = z.strictObject({ totalSugarG: z.number().nonnegative(), limitG: z.literal(36), status: sugarStatus });
export const focusSessionRecordSchema = z.strictObject({ id: z.string(), durationMin: z.number().min(1).max(120),
  taskId: z.string().nullable(), taskTitle: z.string().max(120).nullable(), completedAt: isoTime });
export const dailyTaskRecordSchema = z.strictObject({ id: z.string(), title: z.string().trim().min(1).max(120),
  done: z.boolean(), focusMinutes: z.number().nonnegative(), createdAt: isoTime, completedAt: isoTime.nullable() });
const questId = z.enum(['checkin', 'hydration', 'focus', 'wellness']);
export const progressionSchema = z.strictObject({
  checkedInToday: z.boolean(), checkinDayInCycle: z.number().int().min(1).max(7),
  currentStreak: nonnegative, longestStreak: nonnegative, streakFreezes: nonnegative.max(3), streakFreezeCost: z.literal(30),
  streakStatus: z.enum(['new', 'active', 'at_risk', 'saved_by_freeze', 'broken']), lastBrokenStreak: nonnegative,
  xp: nonnegative, level: z.number().int().min(1), xpInCurrentLevel: nonnegative, nextLevelXp: nonnegative,
  dailyQuests: z.array(z.strictObject({ id: questId, xp: nonnegative, shells: nonnegative,
    current: z.number().nonnegative(), target: z.number().positive(), completed: z.boolean(), claimed: z.boolean() })).length(4),
});
export const dashboardSchema = z.strictObject({
  progression: progressionSchema,
  sugar: sugarSummarySchema,
  focus: z.strictObject({ completedSessionsToday: nonnegative, totalFocusMinutesToday: z.number().nonnegative(), recentSessions: z.array(focusSessionRecordSchema) }),
  tasks: z.array(dailyTaskRecordSchema).max(3),
  energy: z.strictObject({ score: percent, state: energyState, hydrationPoints: nonnegative.max(60), eyeBreakPoints: nonnegative.max(25), caffeinePoints: nonnegative.max(15), nextActionTip: z.string(), isInsufficientData: z.boolean() }),
  hydration: z.strictObject({ rawVolumeMl: nonnegative, effectiveHydrationMl: nonnegative, goalMl: nonnegative, percent, remainingMl: nonnegative, nextReminderInMin: nonnegative, expectedByNowMl: nonnegative,
    safety: z.strictObject({ minRecommendedMl: z.literal(1500), idealMinMl: z.literal(2000), idealMaxMl: z.literal(2500),
      hourlySafeMaxMl: z.literal(1000), dailyCautionMl: nonnegative, dailyHighRiskMl: nonnegative,
      lastHourVolumeMl: nonnegative, status: z.enum(['ok', 'pacing_fast', 'overhydration_caution', 'overhydration_high']), rewardPaused: z.boolean() }) }),
  caffeine: z.strictObject({
    totalLoggedMg: nonnegative, activeCaffeineMg: nonnegative, limitMg: nonnegative, projectedAtBedtimeMg: nonnegative,
    activeRangeMg: z.tuple([nonnegative, nonnegative]), projectedRangeAtBedtimeMg: z.tuple([nonnegative, nonnegative]), cutoffPassed: z.boolean(),
    sleepTime: z.string(), safeCutoffTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), status: caffeineStatus,
    decayCurve: z.array(z.strictObject({ hourOffset: nonnegative, label: z.string(), mg: nonnegative, lowMg: nonnegative, highMg: nonnegative })).length(7),
  }),
  eyeBreak: z.strictObject({ completedToday: nonnegative, targetToday: z.literal(8), intervalMin: nonnegative, nextBreakInSec: nonnegative, lastBreakAt: isoTime.nullable() }),
  weeklyStreak: z.array(z.strictObject({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dayLabel: z.enum(['Mon','Tue','Wed','Thu','Fri','Sat','Sun']), hydrationPct: nonnegative, goalMet: z.boolean(), isToday: z.boolean() })).length(7),
  recentIntakes: z.array(intakeRecordSchema), drinkCatalog: z.array(drinkCatalogItemSchema).length(12), settings: settingsSchema,
  companion: companionSchema,
});
export const liveActivitySchema = z.strictObject({
  enabled: z.boolean(), updatedAt: isoTime,
  companion: z.strictObject(companionSummary),
  dynamicIsland: z.strictObject({
    minimal: z.strictObject({ hydrationPct: percent, accentColor: z.string(), statusIcon: z.enum(['drop','bolt','eye']) }),
    compact: z.strictObject({ leadingText: z.string(), trailingText: z.string(), progress: z.number().min(0).max(1), accentColor: z.string() }),
    expanded: z.strictObject({ title: z.literal('PulseFlow Rhythm'), energyScore: percent, energyState,
      focusMinutesToday: z.number().nonnegative(), tasksCompleted: nonnegative.max(3), tasksTotal: nonnegative.max(3),
      sugarG: z.number().nonnegative(), sugarStatus,
      effectiveHydrationMl: nonnegative, goalMl: nonnegative, hydrationPct: percent, activeCaffeineMg: nonnegative,
      caffeineStatus, nextEyeBreakMin: nonnegative, nextDrinkReminderMin: nonnegative,
      weeklyCompletedDays: z.array(z.boolean()).length(7), quickActionLabel: z.literal('+250ml Water') }),
  }),
  lockScreen: z.strictObject({ headline: z.string(), subline: z.string(), hydrationPct: percent, energyScore: percent,
    nextBreakMin: nonnegative, caffeineMg: nonnegative, theme: z.literal('frosted-obsidian') }),
  homeWidget: z.strictObject({ hydrationPct: percent, effectiveHydrationMl: nonnegative, goalMl: nonnegative, energyScore: percent,
    nextCountdownLabel: z.string(), quickLogDrink: z.strictObject({ drinkType: z.literal('water'), volumeMl: z.literal(250), label: z.literal('+250ml') }) }),
});
export const landingSchema = z.strictObject({
  brand: z.strictObject({ name: z.literal('PulseFlow'), tagline: z.string(), version: z.string() }),
  drinkCatalog: z.array(drinkCatalogItemSchema).length(12), previewLiveActivity: liveActivitySchema,
  architectureSummary: z.array(z.strictObject({ layer: z.string(), role: z.string() })).length(4),
  faqs: z.array(z.strictObject({ question: z.string(), answer: z.string() })),
});
export const healthSchema = z.strictObject({
  database: z.literal('ok'),
  storage: z.strictObject({ driver: z.literal('sqlite'), persistent: z.boolean(), maintenanceEnabled: z.boolean() }),
  status: z.literal('healthy'), service: z.literal('pulseflow-bff'),
  layers: z.strictObject({ bff: z.literal('ready'), application: z.literal('ready'), domain: z.literal('ready'), infrastructure: z.literal('sqlite-ready') }),
});
const snapshots = { dashboard: dashboardSchema, liveActivity: liveActivitySchema };
export const checkinResponseSchema = z.strictObject({ checkedIn: z.literal(true), alreadyCheckedIn: z.boolean(),
  dayInCycle: z.number().int().min(1).max(7), xpEarned: nonnegative, shellsEarned: nonnegative,
  freezeEarned: z.boolean(), usedFreeze: z.boolean(), previousStreakBroken: nonnegative, ...snapshots });
export const buyFreezeResponseSchema = z.strictObject({ streakFreezes: nonnegative.max(3), ...snapshots });
export const claimQuestResponseSchema = z.strictObject({ questId, alreadyClaimed: z.boolean(), shellsEarned: nonnegative, ...snapshots });
export const logIntakeResponseSchema = z.strictObject({ intake: intakeRecordSchema, shellsEarned: nonnegative.max(5), ...snapshots });
export const deleteIntakeResponseSchema = z.strictObject({ deletedId: z.string(), ...snapshots });
export const completeEyeBreakResponseSchema = z.strictObject({ eyeBreak: eyeBreakRecordSchema, shellsEarned: nonnegative.max(10), ...snapshots });
export const manageAccessoryResponseSchema = z.strictObject({ companion: companionSchema, ...snapshots });
export const manageCompanionShopResponseSchema = z.strictObject({ companion: companionSchema, ...snapshots });
export const updateSettingsResponseSchema = z.strictObject({ settings: settingsSchema, ...snapshots });
export const resetDayResponseSchema = z.strictObject({ reset: z.literal(true), ...snapshots });
export const completeFocusSessionResponseSchema = z.strictObject({ focusSession: focusSessionRecordSchema, shellsEarned: nonnegative.max(30), ...snapshots });
export const createDailyTaskResponseSchema = z.strictObject({ task: dailyTaskRecordSchema, ...snapshots });
export const updateDailyTaskResponseSchema = z.strictObject({ task: dailyTaskRecordSchema, shellsEarned: nonnegative.max(15), ...snapshots });
export const deleteDailyTaskResponseSchema = z.strictObject({ deletedId: z.string(), ...snapshots });

export function successEnvelopeSchema<T extends z.ZodType>(data: T) {
  return z.strictObject({ ok: z.literal(true), data, meta: z.strictObject({ timestamp: isoTime, layer: z.literal('bff'), version: z.literal('v1') }), error: z.null() });
}
