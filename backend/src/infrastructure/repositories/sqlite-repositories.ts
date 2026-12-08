import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { DEFAULT_SETTINGS } from '../../domain/entities/models.js';
import type { CompanionState, DailyTaskRecord, FocusSessionRecord, DrinkType, EyeBreakSession, IntakeRecord, UserSettings } from '../../domain/entities/models.js';
import type { ICompanionRepository, IDailyTaskRepository, IFocusSessionRepository, IEyeBreakRepository, IIntakeRepository, ISettingsRepository } from '../../domain/ports/repositories.js';
import { HABITAT_CATALOG, OttiCompanion, SPECIES_CATALOG } from '../../domain/services/otti-companion.js';

type Row = Record<string, SQLOutputValue>;

function pairedSpecies(encoded: unknown): CompanionState['pairedSpecies'] {
  let parsed: unknown = encoded;
  if (typeof encoded === 'string') {
    try { parsed = JSON.parse(encoded); } catch { return []; }
  }
  const validIds: readonly string[] = SPECIES_CATALOG.map(item => item.id);
  return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is CompanionState['pairedSpecies'][number] =>
    typeof id === 'string' && validIds.includes(id)))] : [];
}

function shopSelection<T extends string>(active: unknown, encoded: unknown, catalog: readonly { id: T }[], fallback: T): { active: T; unlocked: T[] } {
  let parsed: unknown;
  try { parsed = JSON.parse(String(encoded)); } catch { parsed = []; }
  const validIds = catalog.map(item => item.id);
  const unlocked = [...new Set([fallback, ...(Array.isArray(parsed)
    ? parsed.filter((id): id is T => validIds.includes(id)) : [])])];
  return { active: unlocked.find(id => id === active) ?? fallback, unlocked };
}

export class SqliteIntakeRepository implements IIntakeRepository {
  constructor(private readonly db: DatabaseSync) {}

  add(userId: string, intake: IntakeRecord): void {
    this.db.prepare(`INSERT INTO intakes(id,user_id,drink_type,label,volume_ml,effective_hydration_ml,caffeine_mg,accent_color,logged_at,sugar_g)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(intake.id, userId, intake.drinkType, intake.label, intake.volumeMl,
      intake.effectiveHydrationMl, intake.caffeineMg, intake.accentColor, intake.loggedAt, intake.sugarG);
  }

  listBetween(userId: string, from: string, until: string): IntakeRecord[] {
    return this.db.prepare('SELECT * FROM intakes WHERE user_id = ? AND logged_at >= ? AND logged_at < ? ORDER BY logged_at DESC, rowid DESC')
      .all(userId, from, until).map(row => ({
        id: String(row.id), drinkType: String(row.drink_type) as DrinkType, label: String(row.label),
        volumeMl: Number(row.volume_ml), effectiveHydrationMl: Number(row.effective_hydration_ml),
        caffeineMg: Number(row.caffeine_mg), sugarG: Number(row.sugar_g), accentColor: String(row.accent_color), loggedAt: String(row.logged_at),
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
    const species = shopSelection(row.active_species, row.unlocked_species_json, SPECIES_CATALOG, 'sea_otter');
    const habitat = shopSelection(row.active_habitat, row.unlocked_habitats_json, HABITAT_CATALOG, 'sunlit_cove');
    const dailyRewards = JSON.parse(String(row.daily_rewards)) as CompanionState['dailyRewards'];
    for (const cap of this.db.prepare('SELECT * FROM daily_shell_caps WHERE user_id = ?').all(userId)) {
      const day = String(cap.day);
      dailyRewards[day] = { drink: 0, eyeBreak: 0, ...dailyRewards[day], focus: Number(cap.daily_focus_shells), task: Number(cap.daily_task_shells) };
    }
    return {
      activeSpecies: species.active, unlockedSpecies: species.unlocked,
      pairedSpecies: pairedSpecies(row.paired_species_json),
      activeHabitat: habitat.active, unlockedHabitats: habitat.unlocked,
      shells: Number(row.shells), totalEarnedShells: Number(row.total_earned_shells),
      unlockedAccessories: JSON.parse(String(row.unlocked_accessories)) as CompanionState['unlockedAccessories'],
      equippedAccessory: String(row.equipped_accessory) as CompanionState['equippedAccessory'],
      dailyRewards,
    };
  }

  save(userId: string, state: CompanionState): void {
    this.db.prepare(`INSERT INTO companions(user_id,shells,total_earned_shells,unlocked_accessories,equipped_accessory,daily_rewards,
      active_species,unlocked_species_json,active_habitat,unlocked_habitats_json,paired_species_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET shells = excluded.shells,
      total_earned_shells = excluded.total_earned_shells, unlocked_accessories = excluded.unlocked_accessories,
      equipped_accessory = excluded.equipped_accessory, daily_rewards = excluded.daily_rewards,
      active_species = excluded.active_species, unlocked_species_json = excluded.unlocked_species_json,
      active_habitat = excluded.active_habitat, unlocked_habitats_json = excluded.unlocked_habitats_json,
      paired_species_json = excluded.paired_species_json`)
      .run(userId, state.shells, state.totalEarnedShells, JSON.stringify(state.unlockedAccessories), state.equippedAccessory, JSON.stringify(state.dailyRewards),
        state.activeSpecies, JSON.stringify(state.unlockedSpecies), state.activeHabitat, JSON.stringify(state.unlockedHabitats),
        JSON.stringify(pairedSpecies(state.pairedSpecies)));
    const saveCap = this.db.prepare(`INSERT INTO daily_shell_caps(user_id,day,daily_focus_shells,daily_task_shells)
      VALUES (?,?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET
      daily_focus_shells = excluded.daily_focus_shells, daily_task_shells = excluded.daily_task_shells`);
    for (const [day, rewards] of Object.entries(state.dailyRewards)) {
      saveCap.run(userId, day, rewards.focus ?? 0, rewards.task ?? 0);
    }
  }
}

export class SqliteFocusSessionRepository implements IFocusSessionRepository {
  constructor(private readonly db: DatabaseSync) {}

  add(userId: string, session: FocusSessionRecord): void {
    this.db.prepare('INSERT INTO focus_sessions(id,user_id,duration_min,task_id,task_title,completed_at) VALUES (?,?,?,?,?,?)')
      .run(session.id, userId, session.durationMin, session.taskId, session.taskTitle, session.completedAt);
  }

  listBetween(userId: string, from: string, until: string): FocusSessionRecord[] {
    return this.db.prepare('SELECT * FROM focus_sessions WHERE user_id = ? AND completed_at >= ? AND completed_at < ? ORDER BY completed_at DESC, rowid DESC')
      .all(userId, from, until).map(row => ({
        id: String(row.id), durationMin: Number(row.duration_min), taskId: row.task_id === null ? null : String(row.task_id),
        taskTitle: row.task_title === null ? null : String(row.task_title), completedAt: String(row.completed_at),
      }));
  }

  deleteBetween(userId: string, from: string, until: string): void {
    this.db.prepare('DELETE FROM focus_sessions WHERE user_id = ? AND completed_at >= ? AND completed_at < ?').run(userId, from, until);
  }
}

function taskFromRow(row: Row): DailyTaskRecord {
  return { id: String(row.id), title: String(row.title), done: Boolean(row.done), focusMinutes: Number(row.focus_minutes),
    createdAt: String(row.created_at), completedAt: row.completed_at === null ? null : String(row.completed_at) };
}

export class SqliteDailyTaskRepository implements IDailyTaskRepository {
  constructor(private readonly db: DatabaseSync) {}

  add(userId: string, task: DailyTaskRecord): void {
    this.db.prepare('INSERT INTO daily_tasks(id,user_id,title,done,focus_minutes,created_at,completed_at) VALUES (?,?,?,?,?,?,?)')
      .run(task.id, userId, task.title, Number(task.done), task.focusMinutes, task.createdAt, task.completedAt);
  }

  get(userId: string, id: string): DailyTaskRecord | null {
    const row = this.db.prepare('SELECT * FROM daily_tasks WHERE user_id = ? AND id = ?').get(userId, id);
    return row ? taskFromRow(row) : null;
  }

  save(userId: string, task: DailyTaskRecord): void {
    this.db.prepare('UPDATE daily_tasks SET title = ?, done = ?, focus_minutes = ?, completed_at = ? WHERE user_id = ? AND id = ?')
      .run(task.title, Number(task.done), task.focusMinutes, task.completedAt, userId, task.id);
  }

  listBetween(userId: string, from: string, until: string): DailyTaskRecord[] {
    return this.db.prepare('SELECT * FROM daily_tasks WHERE user_id = ? AND created_at >= ? AND created_at < ? ORDER BY merge_priority ASC, created_at ASC, rowid ASC')
      .all(userId, from, until).map(taskFromRow);
  }

  claimCompletionReward(userId: string, id: string): boolean {
    return this.db.prepare('UPDATE daily_tasks SET completion_reward_claimed = 1 WHERE user_id = ? AND id = ? AND completion_reward_claimed = 0')
      .run(userId, id).changes > 0;
  }

  countCompletedBetween(userId: string, from: string, until: string): number {
    return Number(this.db.prepare(`SELECT COUNT(*) AS count FROM daily_tasks
      WHERE user_id = ? AND done = 1 AND completed_at >= ? AND completed_at < ?`).get(userId, from, until)?.count);
  }

  delete(userId: string, id: string): boolean {
    return this.db.prepare('DELETE FROM daily_tasks WHERE user_id = ? AND id = ?').run(userId, id).changes > 0;
  }

  deleteBetween(userId: string, from: string, until: string): void {
    this.db.prepare('DELETE FROM daily_tasks WHERE user_id = ? AND created_at >= ? AND created_at < ?').run(userId, from, until);
  }
}
