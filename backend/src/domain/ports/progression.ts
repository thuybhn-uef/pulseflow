import type { UserProgressionState } from '../entities/progression.js';

export interface IProgressionRepository {
  get(userId: string): UserProgressionState;
  save(userId: string, state: UserProgressionState): void;
}
