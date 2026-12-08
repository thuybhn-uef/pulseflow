import { z } from 'zod';

export const userIdSchema = z.string().trim().min(1).max(200);
export const intakeIdSchema = z.object({ id: z.string().min(1).max(200) });
export const drinkTypeSchema = z.enum(['water', 'electrolyte', 'coconut_water', 'herbal_tea', 'iced_tea_vn', 'green_tea', 'matcha', 'milk_tea', 'ca_phe_sua_da', 'bac_xiu', 'espresso', 'cold_brew']);
export const accessoryIdSchema = z.enum(['none', 'sunglasses', 'headphones', 'bucket_hat', 'leaf_crown', 'boba_float']);
export const manageAccessorySchema = z.strictObject({ action: z.enum(['unlock', 'equip']), accessoryId: accessoryIdSchema });
export const manageCompanionShopSchema = z.strictObject({
  category: z.enum(['species', 'habitat', 'accessory', 'pair']), action: z.enum(['unlock', 'equip']), itemId: z.string().min(1).max(40),
});
export const logIntakeSchema = z.strictObject({
  drinkType: drinkTypeSchema,
  volumeMl: z.number().int().min(20).max(2000),
  customCaffeineMg: z.number().int().min(0).max(600).optional(),
  customSugarG: z.number().min(0).max(150).optional(),
  loggedAt: z.iso.datetime({ offset: true }).optional(),
});
export const completeEyeBreakSchema = z.strictObject({ durationSec: z.number().int().min(5).max(300).default(20) });
export const settingsSchema = z.strictObject({
  dailyWaterGoalMl: z.number().int().min(500).max(6000),
  caffeineLimitMg: z.number().int().min(50).max(600),
  wakeTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm'),
  sleepTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm'),
  eyeBreakIntervalMin: z.number().int().min(5).max(60),
  reminderIntervalMin: z.number().int().min(15).max(180),
  liveActivityEnabled: z.boolean(),
  soundEnabled: z.boolean(),
  onboardingCompleted: z.boolean(),
});
export const updateSettingsSchema = settingsSchema.partial();

export const taskIdSchema = z.strictObject({ id: z.string().min(1).max(200) });
const taskTitleSchema = z.string().trim().min(1).max(120);
export const createDailyTaskSchema = z.strictObject({ title: taskTitleSchema });
export const updateDailyTaskSchema = z.strictObject({ title: taskTitleSchema.optional(), done: z.boolean().optional() });
export const completeFocusSessionSchema = z.strictObject({
  durationMin: z.number().min(1).max(120),
  taskId: z.string().min(1).max(200).optional(),
  taskTitle: z.string().max(120).optional(),
  markTaskDone: z.boolean().optional(),
});
export const questIdSchema = z.strictObject({ id: z.enum(['checkin', 'hydration', 'focus', 'wellness']) });
