import type { CompanionState, DailyTaskRecord, FocusSessionRecord, EyeBreakSession, IntakeRecord, UserSettings } from '../entities/models.js';

export interface IFocusSessionRepository {
  add(userId: string, session: FocusSessionRecord): void;
  listBetween(userId: string, from: string, until: string): FocusSessionRecord[];
  deleteBetween(userId: string, from: string, until: string): void;
}

export interface IDailyTaskRepository {
  add(userId: string, task: DailyTaskRecord): void;
  get(userId: string, id: string): DailyTaskRecord | null;
  save(userId: string, task: DailyTaskRecord): void;
  listBetween(userId: string, from: string, until: string): DailyTaskRecord[];
  countCompletedBetween(userId: string, from: string, until: string): number;
  // Returns true only once in a task's lifetime, including after an undo.
  claimCompletionReward(userId: string, id: string): boolean;
  delete(userId: string, id: string): boolean;
  deleteBetween(userId: string, from: string, until: string): void;
}

export interface ICompanionRepository {
  get(userId: string): CompanionState;
  save(userId: string, state: CompanionState): void;
}

export interface IIntakeRepository {
  add(userId: string, intake: IntakeRecord): void;
  listBetween(userId: string, from: string, until: string): IntakeRecord[];
  delete(userId: string, id: string): boolean;
  deleteBetween(userId: string, from: string, until: string): void;
}

export interface IEyeBreakRepository {
  add(userId: string, session: EyeBreakSession): void;
  listBetween(userId: string, from: string, until: string): EyeBreakSession[];
  deleteBetween(userId: string, from: string, until: string): void;
}

export interface ISettingsRepository {
  get(userId: string): UserSettings;
  save(userId: string, settings: UserSettings): void;
}

export interface IUnitOfWork {
  transaction<T>(operation: () => T): T;
}

export interface Clock { now(): Date }
export interface IdGenerator { next(): string }
