import type { CompanionViewModel, DailyTaskRecord, FocusSessionRecord, SugarSummary, DrinkCatalogItem, IntakeRecord, UserSettings, WeeklyStreakDay } from '../../domain/entities/models.js';
import type { HydrationCalculator } from '../../domain/services/hydration-calculator.js';
import type { CaffeineDecayModel } from '../../domain/services/caffeine-decay-model.js';
import type { EnergyScoreCalculator } from '../../domain/services/energy-score-calculator.js';

export interface DashboardData {
  sugar: SugarSummary;
  focus: { completedSessionsToday: number; totalFocusMinutesToday: number; recentSessions: FocusSessionRecord[] };
  tasks: DailyTaskRecord[];
  energy: ReturnType<typeof EnergyScoreCalculator.calculate>;
  hydration: ReturnType<typeof HydrationCalculator.totals> & { nextReminderInMin: number; expectedByNowMl: number };
  caffeine: ReturnType<typeof CaffeineDecayModel.summarize> & { totalLoggedMg: number };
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
}
