import type { DailyQuestItem, DailyQuestProgress, ProgressionViewModel, StreakStatus, UserProgressionState } from '../entities/progression.js';
import { trimDateHistory } from './date-history.js';

const CHECKIN_REWARDS = [
  { xp: 15, shells: 5 }, { xp: 20, shells: 5 }, { xp: 25, shells: 10 },
  { xp: 25, shells: 10 }, { xp: 30, shells: 15 }, { xp: 35, shells: 15 }, { xp: 50, shells: 25 },
] as const;

export class ProgressionCalculator {
  static initial(): UserProgressionState {
    return { currentStreak: 0, longestStreak: 0, lastCheckinDate: null, streakFreezes: 0,
      lastFreezeUsedDate: null, lastBrokenStreak: 0, xp: 0, claimedQuests: {}, updatedAt: '' };
  }

  static level(xp: number) {
    // XP before level L is 30 * L * (L - 1).
    const level = Math.floor((1 + Math.sqrt(1 + 4 * xp / 30)) / 2);
    return { level, xpInCurrentLevel: xp - 30 * level * (level - 1), nextLevelXp: level * 60 };
  }

  static daysBetween(from: string, until: string): number {
    // Keys already represent local calendar days; UTC arithmetic avoids DST gaps.
    return (Date.parse(`${until}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  }

  static evaluate(state: UserProgressionState, todayKey: string) {
    let streakStatus: StreakStatus;
    let currentStreak = state.currentStreak;
    let lastBrokenStreak = state.lastBrokenStreak;
    const checkedInToday = state.lastCheckinDate === todayKey;
    const gap = state.lastCheckinDate ? this.daysBetween(state.lastCheckinDate, todayKey) : null;
    if (gap === null) streakStatus = 'new';
    else if (checkedInToday) streakStatus = state.lastFreezeUsedDate === todayKey ? 'saved_by_freeze' : 'active';
    else if (gap === 1 || (gap === 2 && state.streakFreezes > 0)) streakStatus = 'at_risk';
    else {
      streakStatus = 'broken';
      lastBrokenStreak = currentStreak > 0 ? currentStreak : lastBrokenStreak;
      currentStreak = 0;
    }
    return { ...state, currentStreak, lastBrokenStreak, checkedInToday, streakStatus };
  }

  static checkinReward(dayInCycle: number) { return CHECKIN_REWARDS[dayInCycle - 1]!; }

  static quests(state: UserProgressionState, todayKey: string, progress: DailyQuestProgress): DailyQuestItem[] {
    const values = [
      { id: 'checkin' as const, xp: 15, shells: 5, current: state.lastCheckinDate === todayKey ? 1 : 0, target: 1 },
      { id: 'hydration' as const, xp: 25, shells: 10, current: progress.effectiveHydrationMl, target: progress.waterGoalMl / 2 },
      { id: 'focus' as const, xp: 30, shells: 15, current: progress.focusSessions, target: 1 },
      { id: 'wellness' as const, xp: 20, shells: 10, current: progress.eyeBreaks + progress.completedTasks, target: 1 },
    ];
    return values.map(quest => ({ ...quest, completed: quest.current >= quest.target,
      claimed: state.claimedQuests[todayKey]?.[quest.id]?.shellsClaimed ?? false }));
  }

  static awardQuestXp(state: UserProgressionState, todayKey: string, progress: DailyQuestProgress): UserProgressionState {
    const claims = { ...state.claimedQuests[todayKey] };
    let xp = state.xp;
    for (const quest of this.quests(state, todayKey, progress)) {
      if (quest.completed && !claims[quest.id]?.xpAwarded) {
        xp += quest.xp;
        claims[quest.id] = { xpAwarded: true, shellsClaimed: claims[quest.id]?.shellsClaimed ?? false };
      }
    }
    return { ...state, xp, claimedQuests: { ...trimDateHistory(state.claimedQuests, todayKey, 45), [todayKey]: claims } };
  }

  static view(state: UserProgressionState, todayKey: string, progress: DailyQuestProgress): ProgressionViewModel {
    const evaluated = this.evaluate(state, todayKey);
    return { checkedInToday: evaluated.checkedInToday,
      checkinDayInCycle: evaluated.checkedInToday ? (evaluated.currentStreak - 1) % 7 + 1 : evaluated.currentStreak % 7 + 1,
      currentStreak: evaluated.currentStreak, longestStreak: state.longestStreak,
      streakFreezes: state.streakFreezes, streakFreezeCost: 30, streakStatus: evaluated.streakStatus,
      lastBrokenStreak: evaluated.lastBrokenStreak, xp: state.xp, ...this.level(state.xp),
      dailyQuests: this.quests(state, todayKey, progress) };
  }
}
