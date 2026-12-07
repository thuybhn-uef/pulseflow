import { z } from 'zod';

export const userIdSchema = z.string().trim().min(1).max(200);
export const intakeIdSchema = z.object({ id: z.string().min(1).max(200) });
export const logIntakeSchema = z.strictObject({
  drinkType: z.enum(['water', 'electrolyte', 'herbal_tea', 'green_tea', 'matcha', 'espresso', 'cold_brew']),
  volumeMl: z.number().int().min(20).max(2000),
  customCaffeineMg: z.number().int().min(0).max(600).optional(),
});
export const completeEyeBreakSchema = z.strictObject({ durationSec: z.number().int().min(5).max(300).default(20) });
export const settingsSchema = z.strictObject({
  dailyWaterGoalMl: z.number().int().min(500).max(6000),
  caffeineLimitMg: z.number().int().min(50).max(600),
  sleepTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm'),
  eyeBreakIntervalMin: z.number().int().min(5).max(60),
  reminderIntervalMin: z.number().int().min(15).max(180),
  liveActivityEnabled: z.boolean(),
  soundEnabled: z.boolean(),
});
export const updateSettingsSchema = settingsSchema.partial();
