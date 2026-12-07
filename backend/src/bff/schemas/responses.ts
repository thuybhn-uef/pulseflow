import { z } from 'zod';
import { settingsSchema } from './requests.js';

const nonnegative = z.number().int().nonnegative();
const percent = nonnegative.max(100);
const caffeineStatus = z.enum(['optimal', 'moderate', 'caution']);
const energyState = z.enum(['Peak Flow', 'Steady Rhythm', 'Recharge Soon', 'Low Battery']);
const isoTime = z.iso.datetime();
export const drinkCatalogItemSchema = z.strictObject({
  type: z.enum(['water', 'electrolyte', 'herbal_tea', 'green_tea', 'matcha', 'espresso', 'cold_brew']),
  label: z.string(), hydrationFactor: z.number().positive(), defaultVolumeMl: nonnegative,
  defaultCaffeineMg: nonnegative, accentColor: z.string().regex(/^#[0-9A-F]{6}$/),
});
export const intakeRecordSchema = z.strictObject({
  id: z.string(), drinkType: drinkCatalogItemSchema.shape.type, label: z.string(), volumeMl: nonnegative,
  effectiveHydrationMl: nonnegative, caffeineMg: nonnegative, accentColor: z.string(), loggedAt: isoTime,
});
export const eyeBreakRecordSchema = z.strictObject({ id: z.string(), durationSec: nonnegative, completedAt: isoTime });
export const dashboardSchema = z.strictObject({
  energy: z.strictObject({ score: percent, state: energyState, hydrationPoints: nonnegative.max(50), eyeBreakPoints: nonnegative.max(25), caffeinePoints: nonnegative.max(25), nextActionTip: z.string() }),
  hydration: z.strictObject({ rawVolumeMl: nonnegative, effectiveHydrationMl: nonnegative, goalMl: nonnegative, percent, remainingMl: nonnegative, nextReminderInMin: nonnegative }),
  caffeine: z.strictObject({
    totalLoggedMg: nonnegative, activeCaffeineMg: nonnegative, limitMg: nonnegative, projectedAtBedtimeMg: nonnegative,
    sleepTime: z.string(), safeCutoffTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), status: caffeineStatus,
    decayCurve: z.array(z.strictObject({ hourOffset: nonnegative, label: z.string(), mg: nonnegative })).length(7),
  }),
  eyeBreak: z.strictObject({ completedToday: nonnegative, targetToday: z.literal(8), intervalMin: nonnegative, nextBreakInSec: nonnegative, lastBreakAt: isoTime.nullable() }),
  weeklyStreak: z.array(z.strictObject({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dayLabel: z.enum(['Mon','Tue','Wed','Thu','Fri','Sat','Sun']), hydrationPct: nonnegative, goalMet: z.boolean(), isToday: z.boolean() })).length(7),
  recentIntakes: z.array(intakeRecordSchema), drinkCatalog: z.array(drinkCatalogItemSchema).length(7), settings: settingsSchema,
});
export const liveActivitySchema = z.strictObject({
  enabled: z.boolean(), updatedAt: isoTime,
  dynamicIsland: z.strictObject({
    minimal: z.strictObject({ hydrationPct: percent, accentColor: z.string(), statusIcon: z.enum(['drop','bolt','eye']) }),
    compact: z.strictObject({ leadingText: z.string(), trailingText: z.string(), progress: z.number().min(0).max(1), accentColor: z.string() }),
    expanded: z.strictObject({ title: z.literal('PulseFlow Rhythm'), energyScore: percent, energyState,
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
  drinkCatalog: z.array(drinkCatalogItemSchema).length(7), previewLiveActivity: liveActivitySchema,
  architectureSummary: z.array(z.strictObject({ layer: z.string(), role: z.string() })).length(4),
  faqs: z.array(z.strictObject({ question: z.string(), answer: z.string() })),
});
export const healthSchema = z.strictObject({
  status: z.literal('healthy'), service: z.literal('pulseflow-bff'),
  layers: z.strictObject({ bff: z.literal('ready'), application: z.literal('ready'), domain: z.literal('ready'), infrastructure: z.literal('sqlite-ready') }),
});
const snapshots = { dashboard: dashboardSchema, liveActivity: liveActivitySchema };
export const logIntakeResponseSchema = z.strictObject({ intake: intakeRecordSchema, ...snapshots });
export const deleteIntakeResponseSchema = z.strictObject({ deletedId: z.string(), ...snapshots });
export const completeEyeBreakResponseSchema = z.strictObject({ eyeBreak: eyeBreakRecordSchema, ...snapshots });
export const updateSettingsResponseSchema = z.strictObject({ settings: settingsSchema, ...snapshots });
export const resetDayResponseSchema = z.strictObject({ reset: z.literal(true), ...snapshots });

export function successEnvelopeSchema<T extends z.ZodType>(data: T) {
  return z.strictObject({ ok: z.literal(true), data, meta: z.strictObject({ timestamp: isoTime, layer: z.literal('bff'), version: z.literal('v1') }), error: z.null() });
}
