import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase, SqliteUnitOfWork } from '../../../backend/src/infrastructure/db/database.js';
import { SqliteCompanionRepository, SqliteDailyTaskRepository, SqliteFocusSessionRepository, SqliteIntakeRepository, SqliteEyeBreakRepository, SqliteSettingsRepository } from '../../../backend/src/infrastructure/repositories/sqlite-repositories.js';
import { CompleteFocusSession, CreateDailyTask, UpdateDailyTask, DeleteDailyTask } from '../../../backend/src/application/use-cases/focus-tasks.js';
import { LogIntake, ResetDay, ManageCompanionAccessory, UpdateSettings } from '../../../backend/src/application/use-cases/commands.js';
import { GetDashboardData } from '../../../backend/src/application/use-cases/get-dashboard-data.js';
import { DomainValidationError, EntityNotFoundError } from '../../../backend/src/domain/entities/models.js';
import { dateKey, dayRange } from '../../../backend/src/domain/services/time.js';
import { SqliteProgressionRepository } from '../../../backend/src/infrastructure/repositories/sqlite-progression-repository.js';

let db: DatabaseSync;
let now: Date;
let sequence: number;
const clock = { now: () => new Date(now) };
const ids = { next: () => `v3-${++sequence}` };
let tasks: SqliteDailyTaskRepository;
let focus: SqliteFocusSessionRepository;
let companion: SqliteCompanionRepository;
let create: CreateDailyTask;
let update: UpdateDailyTask;
let remove: DeleteDailyTask;
let complete: CompleteFocusSession;
let dashboard: GetDashboardData;
let reset: ResetDay;
let log: LogIntake;

beforeEach(() => {
  db = openDatabase(':memory:');
  now = new Date(2026, 11, 7, 12);
  sequence = 0;
  const uow = new SqliteUnitOfWork(db);
  tasks = new SqliteDailyTaskRepository(db);
  focus = new SqliteFocusSessionRepository(db);
  companion = new SqliteCompanionRepository(db);
  const intakes = new SqliteIntakeRepository(db);
  const breaks = new SqliteEyeBreakRepository(db);
  create = new CreateDailyTask(tasks, clock, ids, uow);
  update = new UpdateDailyTask(tasks, clock, companion, uow);
  remove = new DeleteDailyTask(tasks);
  complete = new CompleteFocusSession(focus, tasks, clock, ids, companion, uow);
  dashboard = new GetDashboardData(intakes, breaks, new SqliteSettingsRepository(db), clock, companion, focus, tasks, new SqliteProgressionRepository(db), uow);
  reset = new ResetDay(intakes, breaks, uow, clock, focus, tasks);
  log = new LogIntake(intakes, clock, ids, companion, uow);
});
afterEach(() => db.close());

describe('V3 task and focus application behavior', () => {
  it('creates trimmed tasks in ascending creation order and enforces the exact max-three error', () => {
    const records = ['  Build API  ', 'Review', 'Ship'].map(title => create.execute('alice', { title }).task);
    expect(records[0]).toMatchObject({ title: 'Build API', done: false, focusMinutes: 0, completedAt: null });
    expect(dashboard.execute('alice').tasks).toEqual(records);
    update.execute('alice', records[0]!.id, { done: true });
    expect(() => create.execute('alice', { title: 'Fourth' })).toThrow('Maximum 3 daily focus tasks reached');
    expect(tasks.listBetween('alice', ...dayRange(now))).toHaveLength(3);
    expect(create.execute('bob', { title: 'Separate user' }).task.title).toBe('Separate user');
    remove.execute('alice', records[1]!.id);
    expect(create.execute('alice', { title: 'Replacement' }).task.title).toBe('Replacement');
    now = new Date(2026, 11, 8, 8);
    expect(dashboard.execute('alice').tasks).toEqual([]);
    expect(create.execute('alice', { title: 'Next day' }).task.title).toBe('Next day');
  });

  it('accumulates focus minutes, snapshots task titles, and combines first task/focus rewards', () => {
    const { task } = create.execute('alice', { title: 'Build API' });
    const first = complete.execute('alice', { durationMin: 25, taskId: task.id });
    expect(first.focusSession).toMatchObject({ taskId: task.id, taskTitle: 'Build API', durationMin: 25 });
    expect(first.shellsEarned).toBe(15);
    expect(tasks.get('alice', task.id)).toMatchObject({ done: false, focusMinutes: 25, completedAt: null });
    const second = complete.execute('alice', { durationMin: 15, taskId: task.id, taskTitle: 'Final pass', markTaskDone: true });
    expect(second.shellsEarned).toBe(30);
    expect(second.focusSession.taskTitle).toBe('Final pass');
    expect(tasks.get('alice', task.id)).toMatchObject({ done: true, focusMinutes: 40, completedAt: now.toISOString() });
    expect(dashboard.execute('alice').focus).toEqual({ completedSessionsToday: 2, totalFocusMinutesToday: 40,
      recentSessions: [second.focusSession, first.focusSession] });
    expect(complete.execute('alice', { durationMin: 10, taskId: task.id, markTaskDone: true }).shellsEarned).toBe(15);
    expect(tasks.get('alice', task.id)?.focusMinutes).toBe(50);
  });

  it('supports unlinked focus, optional titles and fractional minutes', () => {
    const first = complete.execute('alice', { durationMin: 1, markTaskDone: true });
    expect(first.focusSession).toMatchObject({ taskId: null, taskTitle: null });
    complete.execute('alice', { durationMin: 1.5, taskTitle: 'Read notes' });
    expect(dashboard.execute('alice').focus.totalFocusMinutesToday).toBe(2.5);
    expect(dashboard.execute('alice').tasks).toEqual([]);
  });

  it('awards task shells only once across patch/focus, undo, rename, and a new calendar day', () => {
    const { task } = create.execute('alice', { title: 'Read' });
    expect(update.execute('alice', task.id, { done: true }).shellsEarned).toBe(15);
    const originalCompletedAt = tasks.get('alice', task.id)!.completedAt;
    now = new Date(now.getTime() + 60_000);
    expect(update.execute('alice', task.id, { title: 'Read revised', done: true })).toMatchObject({ shellsEarned: 0,
      task: { title: 'Read revised', completedAt: originalCompletedAt } });
    expect(update.execute('alice', task.id, { done: false })).toMatchObject({ shellsEarned: 0, task: { done: false, completedAt: null } });
    expect(complete.execute('alice', { taskId: task.id, durationMin: 5, markTaskDone: true }).shellsEarned).toBe(15);
    update.execute('alice', task.id, { done: false });
    now = new Date(2026, 11, 8, 8);
    expect(update.execute('alice', task.id, { done: true }).shellsEarned).toBe(0);
    expect(companion.get('alice').totalEarnedShells).toBe(30);
  });

  it('retains daily focus/task caps through deletion, recreation, reset and new repository instances', () => {
    for (let i = 0; i < 7; i++) {
      const { task } = create.execute('alice', { title: `Task ${i}` });
      expect(update.execute('alice', task.id, { done: true }).shellsEarned).toBe(i < 3 ? 15 : 0);
      expect(complete.execute('alice', { durationMin: 25, taskId: task.id }).shellsEarned).toBe(i < 6 ? 15 : 0);
      remove.execute('alice', task.id);
      reset.execute('alice');
    }
    expect(companion.get('alice')).toMatchObject({ shells: 155, totalEarnedShells: 135 });
    const reconstructed = new CompleteFocusSession(new SqliteFocusSessionRepository(db), new SqliteDailyTaskRepository(db), clock, ids,
      new SqliteCompanionRepository(db), new SqliteUnitOfWork(db));
    expect(reconstructed.execute('alice', { durationMin: 25 }).shellsEarned).toBe(0);
    expect(db.prepare('SELECT daily_focus_shells, daily_task_shells FROM daily_shell_caps WHERE user_id = ? AND day = ?').get('alice', dateKey(now)))
      .toMatchObject({ daily_focus_shells: 90, daily_task_shells: 45 });
    now = new Date(2026, 11, 8, 8);
    const { task } = create.execute('alice', { title: 'Fresh day' });
    expect(reconstructed.execute('alice', { durationMin: 25, taskId: task.id, markTaskDone: true }).shellsEarned).toBe(30);
  });

  it('clears only today and the selected user while preserving settings, accessories, balances and caps', () => {
    const previous = new Date(now);
    const old = create.execute('alice', { title: 'Yesterday' }).task;
    complete.execute('alice', { durationMin: 10, taskId: old.id });
    now = new Date(2026, 11, 8, 12);
    const current = create.execute('alice', { title: 'Today' }).task;
    complete.execute('alice', { durationMin: 25, taskId: current.id, markTaskDone: true });
    create.execute('bob', { title: 'Bob' });
    complete.execute('bob', { durationMin: 20 });
    log.execute('alice', { drinkType: 'milk_tea', volumeMl: 400 });
    new UpdateSettings(new SqliteSettingsRepository(db)).execute('alice', { soundEnabled: false });
    new ManageCompanionAccessory(companion, new SqliteUnitOfWork(db)).execute('alice', { action: 'unlock', accessoryId: 'sunglasses' });
    const state = companion.get('alice');
    reset.execute('alice');
    expect(dashboard.execute('alice')).toMatchObject({ tasks: [], focus: { completedSessionsToday: 0, totalFocusMinutesToday: 0 },
      sugar: { totalSugarG: 0 }, settings: { soundEnabled: false } });
    expect(companion.get('alice')).toEqual(state);
    expect(tasks.listBetween('alice', ...dayRange(previous))).toEqual([{ ...old, focusMinutes: 10 }]);
    expect(focus.listBetween('alice', ...dayRange(previous))).toHaveLength(1);
    expect(dashboard.execute('bob')).toMatchObject({ tasks: [{ title: 'Bob' }], focus: { totalFocusMinutesToday: 20 } });
  });

  it('isolates task lookup, updates, deletes, SQL-like identities and linked focus sessions', () => {
    const { task } = create.execute('alice', { title: 'Private' });
    for (const id of [task.id, "' OR 1=1 --"]) {
      expect(() => update.execute('bob', id, { done: true })).toThrow(EntityNotFoundError);
      expect(() => remove.execute('bob', id)).toThrow(EntityNotFoundError);
      expect(() => complete.execute('bob', { durationMin: 25, taskId: id })).toThrow(EntityNotFoundError);
    }
    expect(focus.listBetween('bob', ...dayRange(now))).toEqual([]);
    expect(companion.get('bob').shells).toBe(20);
    const userId = "user' OR 1=1 --";
    const own = create.execute(userId, { title: 'Owned' }).task;
    expect(update.execute(userId, own.id, { done: true }).shellsEarned).toBe(15);
    expect(tasks.get('alice', task.id)?.done).toBe(false);
  });

  it('rolls back linked task updates, focus records, cap writes and one-time claims on persistence failures', () => {
    const { task } = create.execute('alice', { title: 'Atomic' });
    db.exec("CREATE TRIGGER fail_task_cap BEFORE UPDATE ON daily_shell_caps WHEN NEW.daily_task_shells > 0 BEGIN SELECT RAISE(ABORT, 'cap write failed'); END");
    expect(() => complete.execute('alice', { durationMin: 25, taskId: task.id, markTaskDone: true })).toThrow('cap write failed');
    expect(tasks.get('alice', task.id)).toEqual(task);
    expect(dashboard.execute('alice').focus.completedSessionsToday).toBe(0);
    expect(companion.get('alice').shells).toBe(20);
    expect(db.prepare('SELECT COUNT(*) AS n FROM daily_shell_caps').get()?.n).toBe(0);
    db.exec('DROP TRIGGER fail_task_cap');
    expect(update.execute('alice', task.id, { done: true }).shellsEarned).toBe(15);
  });

  it('rejects invalid application inputs without writing records or rewarding shells', () => {
    expect(() => create.execute('alice', { title: '   ' })).toThrow(DomainValidationError);
    for (const durationMin of [0, 121, NaN, Infinity]) {
      expect(() => complete.execute('alice', { durationMin })).toThrow(DomainValidationError);
    }
    expect(() => log.execute('alice', { drinkType: 'water', volumeMl: 250, customSugarG: 151 })).toThrow(DomainValidationError);
    expect(dashboard.execute('alice')).toMatchObject({ tasks: [], recentIntakes: [], focus: { completedSessionsToday: 0 }, companion: { shells: 20 } });
  });
});
