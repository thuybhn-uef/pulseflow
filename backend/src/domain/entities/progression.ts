export type QuestId = 'checkin' | 'hydration' | 'focus' | 'wellness';
export type StreakStatus = 'new' | 'active' | 'at_risk' | 'saved_by_freeze' | 'broken';

export interface DailyQuestItem {
  id: QuestId;
  xp: number;
  shells: number;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

// XP completion and shell claims are separate so legacy action rewards stay stable.
export type QuestClaims = Record<string, Partial<Record<QuestId, { xpAwarded: boolean; shellsClaimed: boolean }>>>;

export interface UserProgressionState {
  currentStreak: number;
  longestStreak: number;
  lastCheckinDate: string | null;
  streakFreezes: number;
  lastFreezeUsedDate: string | null;
  lastBrokenStreak: number;
  xp: number;
  claimedQuests: QuestClaims;
  updatedAt: string;
}

export interface ProgressionViewModel {
  checkedInToday: boolean;
  checkinDayInCycle: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  streakFreezeCost: number;
  streakStatus: StreakStatus;
  lastBrokenStreak: number;
  xp: number;
  level: number;
  xpInCurrentLevel: number;
  nextLevelXp: number;
  dailyQuests: DailyQuestItem[];
}

export interface DailyQuestProgress {
  effectiveHydrationMl: number;
  waterGoalMl: number;
  focusSessions: number;
  eyeBreaks: number;
  completedTasks: number;
}
