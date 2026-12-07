import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { DEFAULT_SETTINGS } from '../../domain/entities/models.js';
import type { CompanionState, DrinkType, EyeBreakSession, IntakeRecord, UserSettings } from '../../domain/entities/models.js';
import type { ICompanionRepository, IEyeBreakRepository, IIntakeRepository, ISettingsRepository } from '../../domain/ports/repositories.js';
import { OttiCompanion } from '../../domain/services/otti-companion.js';

type Row = Record<string, SQLOutputValue>;

export class SqliteIntakeRepository implements IIntakeRepository {
  constructor(private readonly db: DatabaseSync) {}

  add(userId: string, intake: IntakeRecord): void {
    this.db.prepare(`INSERT INTO intakes(id,user_id,drink_type,label,volume_ml,effective_hydration_ml,caffeine_mg,accent_color,logged_at)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(intake.id, userId, intake.drinkType, intake.label, intake.volumeMl,
      intake.effectiveHydrationMl, intake.caffeineMg, intake.accentColor, intake.loggedAt);
  }

  listBetween(userId: string, from: string, until: string): IntakeRecord[] {
    return this.db.prepare('SELECT * FROM intakes WHERE user_id = ? AND logged_at >= ? AND logged_at < ? ORDER BY logged_at DESC, rowid DESC')
      .all(userId, from, until).map(row => ({
        id: String(row.id), drinkType: String(row.drink_type) as DrinkType, label: String(row.label),
        volumeMl: Number(row.volume_ml), effectiveHydrationMl: Number(row.effective_hydration_ml),
        caffeineMg: Number(row.caffeine_mg), accentColor: String(row.accent_color), loggedAt: String(row.logged_at),
      }));
  }

  delete(userId: string, id: string): boolean {
    return this.db.prepare('DELETE FROM intakes WHERE user_id = ? AND id = ?').run(userId, id).changes > 0;
  }

  deleteBetween(userId: string, from: string, until: string): void {
    this.db.prepare('DELETE FROM intakes WHERE user_id = ? AND logged_at >= ? AND logged_at < ?').run(userId, from, until);
  }
}

export class SqliteEyeBreakRepository implements IEyeBreakRepository {
  constructor(private readonly db: DatabaseSync) {}

  add(userId: string, session: EyeBreakSession): void {
    this.db.prepare('INSERT INTO eye_breaks(id,user_id,duration_sec,completed_at) VALUES (?,?,?,?)')
      .run(session.id, userId, session.durationSec, session.completedAt);
  }

  listBetween(userId: string, from: string, until: string): EyeBreakSession[] {
    return this.db.prepare('SELECT * FROM eye_breaks WHERE user_id = ? AND completed_at >= ? AND completed_at < ? ORDER BY completed_at DESC, rowid DESC')
      .all(userId, from, until).map(row => ({ id: String(row.id), durationSec: Number(row.duration_sec), completedAt: String(row.completed_at) }));
  }

  deleteBetween(userId: string, from: string, until: string): void {
    this.db.prepare('DELETE FROM eye_breaks WHERE user_id = ? AND completed_at >= ? AND completed_at < ?').run(userId, from, until);
  }
}

function settingsFromRow(row: Row): UserSettings {
  return {
    dailyWaterGoalMl: Number(row.daily_water_goal_ml), caffeineLimitMg: Number(row.caffeine_limit_mg),
    sleepTime: String(row.sleep_time), eyeBreakIntervalMin: Number(row.eye_break_interval_min),
    reminderIntervalMin: Number(row.reminder_interval_min), liveActivityEnabled: Boolean(row.live_activity_enabled),
    soundEnabled: Boolean(row.sound_enabled),
    wakeTime: String(row.wake_time), onboardingCompleted: Boolean(row.onboarding_completed),
  };
}

export class SqliteSettingsRepository implements ISettingsRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(userId: string): UserSettings {
    const row = this.db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
    return row ? settingsFromRow(row) : { ...DEFAULT_SETTINGS };
  }

  save(userId: string, settings: UserSettings): void {
    this.db.prepare(`INSERT INTO settings(user_id,daily_water_goal_ml,caffeine_limit_mg,sleep_time,eye_break_interval_min,reminder_interval_min,live_activity_enabled,sound_enabled,wake_time,onboarding_completed)
      VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET
      daily_water_goal_ml = excluded.daily_water_goal_ml, caffeine_limit_mg = excluded.caffeine_limit_mg,
      sleep_time = excluded.sleep_time, eye_break_interval_min = excluded.eye_break_interval_min,
      reminder_interval_min = excluded.reminder_interval_min, live_activity_enabled = excluded.live_activity_enabled,
      sound_enabled = excluded.sound_enabled, wake_time = excluded.wake_time,
      onboarding_completed = excluded.onboarding_completed`).run(userId, settings.dailyWaterGoalMl, settings.caffeineLimitMg,
      settings.sleepTime, settings.eyeBreakIntervalMin, settings.reminderIntervalMin, Number(settings.liveActivityEnabled), Number(settings.soundEnabled), settings.wakeTime, Number(settings.onboardingCompleted));
  }
}

export class SqliteCompanionRepository implements ICompanionRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(userId: string): CompanionState {
    const row = this.db.prepare('SELECT * FROM companions WHERE user_id = ?').get(userId);
    if (!row) return OttiCompanion.initial();
    return {
      shells: Number(row.shells), totalEarnedShells: Number(row.total_earned_shells),
      unlockedAccessories: JSON.parse(String(row.unlocked_accessories)) as CompanionState['unlockedAccessories'],
      equippedAccessory: String(row.equipped_accessory) as CompanionState['equippedAccessory'],
      dailyRewards: JSON.parse(String(row.daily_rewards)) as CompanionState['dailyRewards'],
    };
  }

  save(userId: string, state: CompanionState): void {
    this.db.prepare(`INSERT INTO companions(user_id,shells,total_earned_shells,unlocked_accessories,equipped_accessory,daily_rewards)
      VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET shells = excluded.shells,
      total_earned_shells = excluded.total_earned_shells, unlocked_accessories = excluded.unlocked_accessories,
      equipped_accessory = excluded.equipped_accessory, daily_rewards = excluded.daily_rewards`)
      .run(userId, state.shells, state.totalEarnedShells, JSON.stringify(state.unlockedAccessories), state.equippedAccessory, JSON.stringify(state.dailyRewards));
  }
}
