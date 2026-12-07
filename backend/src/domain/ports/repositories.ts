import type { CompanionState, EyeBreakSession, IntakeRecord, UserSettings } from '../entities/models.js';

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
