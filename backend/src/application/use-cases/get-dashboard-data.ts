import type { DashboardData } from '../dto/dashboard-data.js';
import { DRINK_CATALOG } from '../../domain/entities/drink-catalog.js';
import type { Clock, ICompanionRepository, IDailyTaskRepository, IFocusSessionRepository, IEyeBreakRepository, IIntakeRepository, ISettingsRepository } from '../../domain/ports/repositories.js';
import { SugarCalculator } from '../../domain/services/sugar-calculator.js';
import { OttiCompanion } from '../../domain/services/otti-companion.js';
import { HydrationCalculator } from '../../domain/services/hydration-calculator.js';
import { CaffeineDecayModel } from '../../domain/services/caffeine-decay-model.js';
import { EnergyScoreCalculator } from '../../domain/services/energy-score-calculator.js';
import { dateKey, dayRange, dayStart, shiftDays } from '../../domain/services/time.js';
import type { IProgressionRepository } from '../../domain/ports/progression.js';
import type { IUnitOfWork } from '../../domain/ports/repositories.js';
import { ProgressionCalculator } from '../../domain/services/progression.js';

export class GetDashboardData {
  private readonly sessions = new Map<string, { date: string; startedAt: number }>();

  constructor(
    private readonly intakes: IIntakeRepository,
    private readonly breaks: IEyeBreakRepository,
    private readonly settings: ISettingsRepository,
    private readonly clock: Clock,
    private readonly companion: ICompanionRepository,
    private readonly focus: IFocusSessionRepository,
    private readonly tasks: IDailyTaskRepository,
    private readonly progression: IProgressionRepository,
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  execute(userId: string, now = this.clock.now()): DashboardData {
    const settings = this.settings.get(userId);
    const [from, until] = dayRange(now);
    // Include previous-day caffeine: midnight does not clear active caffeine.
    const allIntakes = this.intakes.listBetween(userId, '0001-01-01T00:00:00.000Z', new Date(now.getTime() + 1).toISOString());
    const today = allIntakes.filter(intake => intake.loggedAt >= from && intake.loggedAt < until);
    const breaks = this.breaks.listBetween(userId, from, until).filter(session => session.completedAt <= now.toISOString());
    const focusSessions = this.focus.listBetween(userId, from, until).filter(session => session.completedAt <= now.toISOString());
    const lastBreakAt = breaks[0]?.completedAt ?? null;
    let session = this.sessions.get(userId);
    if (!session || session.date !== dateKey(now)) {
      session = { date: dateKey(now), startedAt: now.getTime() };
      this.sessions.set(userId, session);
    }
    const eyeElapsedSec = Math.max(0, (now.getTime() - (lastBreakAt ? new Date(lastBreakAt).getTime() : session.startedAt)) / 1000);
    const latestIntake = today[0];
    const drinkElapsedMin = Math.max(0, (now.getTime() - (latestIntake ? new Date(latestIntake.loggedAt).getTime() : session.startedAt)) / 60_000);
    const hydration = {
      ...HydrationCalculator.totals(today, settings.dailyWaterGoalMl),
      safety: HydrationCalculator.safety(today, settings.dailyWaterGoalMl, now),
      expectedByNowMl: Math.round(settings.dailyWaterGoalMl * EnergyScoreCalculator.pacing(now, settings.wakeTime, settings.sleepTime)),
      nextReminderInMin: Math.max(0, Math.ceil(settings.reminderIntervalMin - drinkElapsedMin)),
    };
    const caffeine = {
      ...CaffeineDecayModel.summarize(allIntakes, now, settings.sleepTime, settings.caffeineLimitMg),
    };
    const weeklyStreak = Array.from({ length: 7 }, (_, index) => {
      const date = shiftDays(dayStart(now), index - 6);
      const [start, end] = dayRange(date);
      const total = allIntakes.filter(intake => intake.loggedAt >= start && intake.loggedAt < end)
        .reduce((sum, intake) => sum + intake.effectiveHydrationMl, 0);
      return {
        date: dateKey(date),
        dayLabel: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]!,
        hydrationPct: Math.round(total / settings.dailyWaterGoalMl * 100),
        goalMet: total >= settings.dailyWaterGoalMl,
        isToday: index === 6,
      };
    });
    const dailyTasks = this.tasks.listBetween(userId, from, until);
    const progress = { effectiveHydrationMl: hydration.effectiveHydrationMl, waterGoalMl: settings.dailyWaterGoalMl,
      focusSessions: focusSessions.length, eyeBreaks: breaks.length,
      completedTasks: this.tasks.countCompletedBetween(userId, from, new Date(now.getTime() + 1).toISOString()) };
    const progression = this.unitOfWork.transaction(() => {
      const state = this.progression.get(userId);
      const evaluated = ProgressionCalculator.evaluate(state, dateKey(now));
      const next = ProgressionCalculator.awardQuestXp({ ...state, currentStreak: evaluated.currentStreak,
        lastBrokenStreak: evaluated.lastBrokenStreak }, dateKey(now), progress);
      // Empty dashboards need no persistent row; real changes are saved atomically.
      if (next.xp !== state.xp || next.currentStreak !== state.currentStreak || next.lastBrokenStreak !== state.lastBrokenStreak) {
        this.progression.save(userId, { ...next, updatedAt: now.toISOString() });
      }
      return ProgressionCalculator.view(next, dateKey(now), progress);
    });
    return {
      progression,
      sugar: SugarCalculator.summarize(today),
      focus: { completedSessionsToday: focusSessions.length,
        totalFocusMinutesToday: focusSessions.reduce((sum, session) => sum + session.durationMin, 0), recentSessions: focusSessions },
      // Retain merge overflow in persistence; present the account's first three tasks chronologically.
      tasks: dailyTasks.slice(0, 3).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      energy: EnergyScoreCalculator.calculate(hydration.effectiveHydrationMl, settings.dailyWaterGoalMl, breaks.length, caffeine.status,
        { now, wakeTime: settings.wakeTime, sleepTime: settings.sleepTime, rawVolumeMl: hydration.rawVolumeMl, totalLoggedMg: caffeine.totalLoggedMg }),
      hydration,
      caffeine,
      eyeBreak: {
        completedToday: breaks.length,
        targetToday: 8,
        intervalMin: settings.eyeBreakIntervalMin,
        nextBreakInSec: Math.max(0, Math.ceil(settings.eyeBreakIntervalMin * 60 - eyeElapsedSec)),
        lastBreakAt,
      },
      weeklyStreak,
      recentIntakes: today,
      drinkCatalog: DRINK_CATALOG.map(drink => ({ ...drink })),
      settings,
      companion: OttiCompanion.view(this.companion.get(userId), caffeine.status, hydration.effectiveHydrationMl, hydration.expectedByNowMl, allIntakes, now),
    };
  }
}
