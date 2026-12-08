import type { DatabaseSync } from 'node:sqlite';
import type { UserProgressionState } from '../../domain/entities/progression.js';
import type { IProgressionRepository } from '../../domain/ports/progression.js';
import { ProgressionCalculator } from '../../domain/services/progression.js';

export class SqliteProgressionRepository implements IProgressionRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(userId: string): UserProgressionState {
    const row = this.db.prepare('SELECT * FROM user_progression WHERE user_id = ?').get(userId);
    if (!row) return ProgressionCalculator.initial();
    return { currentStreak: Number(row.current_streak), longestStreak: Number(row.longest_streak),
      lastCheckinDate: row.last_checkin_date === null ? null : String(row.last_checkin_date),
      streakFreezes: Number(row.streak_freezes),
      lastFreezeUsedDate: row.last_freeze_used_date === null ? null : String(row.last_freeze_used_date),
      lastBrokenStreak: Number(row.last_broken_streak), xp: Number(row.xp),
      claimedQuests: JSON.parse(String(row.claimed_quests_json)) as UserProgressionState['claimedQuests'], updatedAt: String(row.updated_at) };
  }

  save(userId: string, state: UserProgressionState): void {
    this.db.prepare(`INSERT INTO user_progression(user_id,current_streak,longest_streak,last_checkin_date,streak_freezes,
      last_freeze_used_date,last_broken_streak,xp,claimed_quests_json,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET current_streak=excluded.current_streak,longest_streak=excluded.longest_streak,
      last_checkin_date=excluded.last_checkin_date,streak_freezes=excluded.streak_freezes,
      last_freeze_used_date=excluded.last_freeze_used_date,last_broken_streak=excluded.last_broken_streak,
      xp=excluded.xp,claimed_quests_json=excluded.claimed_quests_json,updated_at=excluded.updated_at`)
      .run(userId, state.currentStreak, state.longestStreak, state.lastCheckinDate, state.streakFreezes,
        state.lastFreezeUsedDate, state.lastBrokenStreak, state.xp, JSON.stringify(state.claimedQuests), state.updatedAt);
  }
}
