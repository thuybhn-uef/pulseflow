import { DomainValidationError } from '../../domain/entities/models.js';
import type { QuestId } from '../../domain/entities/progression.js';
import type { IProgressionRepository } from '../../domain/ports/progression.js';
import type { Clock, ICompanionRepository, IUnitOfWork } from '../../domain/ports/repositories.js';
import { ProgressionCalculator } from '../../domain/services/progression.js';
import { dateKey } from '../../domain/services/time.js';
import { trimDateHistory } from '../../domain/services/date-history.js';
import type { GetDashboardData } from './get-dashboard-data.js';

export class DailyCheckIn {
  constructor(private readonly progression: IProgressionRepository, private readonly companion: ICompanionRepository,
    private readonly clock: Clock, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string) {
    const now = this.clock.now();
    const today = dateKey(now);
    return this.unitOfWork.transaction(() => {
      const state = this.progression.get(userId);
      const evaluated = ProgressionCalculator.evaluate(state, today);
      if (evaluated.checkedInToday) return { checkedIn: true as const, alreadyCheckedIn: true,
        dayInCycle: (state.currentStreak - 1) % 7 + 1, xpEarned: 0, shellsEarned: 0,
        freezeEarned: false, usedFreeze: false, previousStreakBroken: 0 };
      const usedFreeze = state.lastCheckinDate !== null && evaluated.streakStatus === 'at_risk'
        && ProgressionCalculator.daysBetween(state.lastCheckinDate, today) === 2;
      const currentStreak = evaluated.currentStreak + 1;
      const dayInCycle = (currentStreak - 1) % 7 + 1;
      const reward = ProgressionCalculator.checkinReward(dayInCycle);
      const freezesAfterUse = state.streakFreezes - (usedFreeze ? 1 : 0);
      const freezeEarned = dayInCycle === 7 && freezesAfterUse < 3;
      this.progression.save(userId, { ...state, currentStreak, longestStreak: Math.max(state.longestStreak, currentStreak),
        lastCheckinDate: today, lastFreezeUsedDate: usedFreeze ? today : state.lastFreezeUsedDate,
        streakFreezes: freezesAfterUse + (freezeEarned ? 1 : 0), lastBrokenStreak: evaluated.lastBrokenStreak,
        xp: state.xp + reward.xp, updatedAt: now.toISOString(), claimedQuests: { ...trimDateHistory(state.claimedQuests, today, 45),
          [today]: { ...state.claimedQuests[today], checkin: { xpAwarded: true, shellsClaimed: true } } } });
      const companion = this.companion.get(userId);
      this.companion.save(userId, { ...companion, shells: companion.shells + reward.shells,
        totalEarnedShells: companion.totalEarnedShells + reward.shells });
      return { checkedIn: true as const, alreadyCheckedIn: false, dayInCycle, xpEarned: reward.xp,
        shellsEarned: reward.shells, freezeEarned, usedFreeze,
        previousStreakBroken: evaluated.streakStatus === 'broken' ? evaluated.lastBrokenStreak : 0 };
    });
  }
}

export class BuyStreakFreeze {
  constructor(private readonly progression: IProgressionRepository, private readonly companion: ICompanionRepository,
    private readonly clock: Clock, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string) {
    return this.unitOfWork.transaction(() => {
      const state = this.progression.get(userId);
      if (state.streakFreezes >= 3) throw new DomainValidationError('Maximum 3 streak freezes reached');
      const companion = this.companion.get(userId);
      if (companion.shells < 30) throw new DomainValidationError('Not enough shells');
      this.companion.save(userId, { ...companion, shells: companion.shells - 30 });
      const now = this.clock.now();
      this.progression.save(userId, { ...state, streakFreezes: state.streakFreezes + 1, updatedAt: now.toISOString(),
        claimedQuests: trimDateHistory(state.claimedQuests, dateKey(now), 45) });
      return { streakFreezes: state.streakFreezes + 1 };
    });
  }
}

export class ClaimDailyQuest {
  constructor(private readonly progression: IProgressionRepository, private readonly companion: ICompanionRepository,
    private readonly dashboard: GetDashboardData, private readonly clock: Clock, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, questId: QuestId) {
    const now = this.clock.now();
    const today = dateKey(now);
    const quest = this.dashboard.execute(userId, now).progression.dailyQuests.find(item => item.id === questId)!;
    return this.unitOfWork.transaction(() => {
      const state = this.progression.get(userId);
      if (state.claimedQuests[today]?.[questId]?.shellsClaimed) return { questId, alreadyClaimed: true, shellsEarned: 0 };
      if (!quest.completed) throw new DomainValidationError('Daily quest is not completed');
      this.progression.save(userId, { ...state, updatedAt: now.toISOString(), claimedQuests: { ...trimDateHistory(state.claimedQuests, today, 45),
        [today]: { ...state.claimedQuests[today], [questId]: { xpAwarded: true, shellsClaimed: true } } } });
      const companion = this.companion.get(userId);
      this.companion.save(userId, { ...companion, shells: companion.shells + quest.shells,
        totalEarnedShells: companion.totalEarnedShells + quest.shells });
      return { questId, alreadyClaimed: false, shellsEarned: quest.shells };
    });
  }
}
