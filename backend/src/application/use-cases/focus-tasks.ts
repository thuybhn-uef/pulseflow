import { DomainValidationError, EntityNotFoundError } from '../../domain/entities/models.js';
import type { DailyTaskRecord, FocusSessionRecord } from '../../domain/entities/models.js';
import type { Clock, ICompanionRepository, IDailyTaskRepository, IFocusSessionRepository, IdGenerator, IUnitOfWork } from '../../domain/ports/repositories.js';
import { OttiCompanion } from '../../domain/services/otti-companion.js';
import { dateKey, dayRange } from '../../domain/services/time.js';

function validTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length < 1 || trimmed.length > 120) throw new DomainValidationError('Task title must contain 1 to 120 characters');
  return trimmed;
}

function requireTask(tasks: IDailyTaskRepository, userId: string, id: string): DailyTaskRecord {
  const task = tasks.get(userId, id);
  if (!task) throw new EntityNotFoundError('Task not found');
  return task;
}

// Called inside the command transaction so state, the one-time claim and reward are atomic.
function rewardTask(tasks: IDailyTaskRepository, companion: ICompanionRepository, userId: string, taskId: string, now: Date): number {
  if (!tasks.claimCompletionReward(userId, taskId)) return 0;
  const reward = OttiCompanion.reward(companion.get(userId), dateKey(now), 'task');
  companion.save(userId, reward.state);
  return reward.shellsEarned;
}

export class CreateDailyTask {
  constructor(private readonly tasks: IDailyTaskRepository, private readonly clock: Clock,
    private readonly ids: IdGenerator, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, input: { title: string }) {
    const now = this.clock.now();
    const title = validTitle(input.title);
    return this.unitOfWork.transaction(() => {
      const [from, until] = dayRange(now);
      if (this.tasks.listBetween(userId, from, until).length >= 3) {
        throw new DomainValidationError('Maximum 3 daily focus tasks reached');
      }
      const task: DailyTaskRecord = { id: this.ids.next(), title, done: false, focusMinutes: 0,
        createdAt: now.toISOString(), completedAt: null };
      this.tasks.add(userId, task);
      return { task };
    });
  }
}

export class UpdateDailyTask {
  constructor(private readonly tasks: IDailyTaskRepository, private readonly clock: Clock,
    private readonly companion: ICompanionRepository, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, id: string, input: { title?: string | undefined; done?: boolean | undefined }) {
    const title = input.title === undefined ? undefined : validTitle(input.title);
    const now = this.clock.now();
    return this.unitOfWork.transaction(() => {
      const previous = requireTask(this.tasks, userId, id);
      const done = input.done ?? previous.done;
      const task = { ...previous, title: title ?? previous.title, done,
        completedAt: done ? previous.completedAt ?? now.toISOString() : null };
      this.tasks.save(userId, task);
      const shellsEarned = done && !previous.done ? rewardTask(this.tasks, this.companion, userId, id, now) : 0;
      return { task, shellsEarned };
    });
  }
}

export class DeleteDailyTask {
  constructor(private readonly tasks: IDailyTaskRepository) {}

  execute(userId: string, id: string): string {
    if (!this.tasks.delete(userId, id)) throw new EntityNotFoundError('Task not found');
    return id;
  }
}

export interface CompleteFocusSessionInput {
  durationMin: number;
  taskId?: string | undefined;
  taskTitle?: string | undefined;
  markTaskDone?: boolean | undefined;
}

export class CompleteFocusSession {
  constructor(private readonly focus: IFocusSessionRepository, private readonly tasks: IDailyTaskRepository,
    private readonly clock: Clock, private readonly ids: IdGenerator, private readonly companion: ICompanionRepository,
    private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, input: CompleteFocusSessionInput) {
    if (!Number.isFinite(input.durationMin) || input.durationMin < 1 || input.durationMin > 120) {
      throw new DomainValidationError('Focus duration must be between 1 and 120 minutes');
    }
    if (input.taskTitle !== undefined && input.taskTitle.length > 120) throw new DomainValidationError('Task title must not exceed 120 characters');
    const now = this.clock.now();
    return this.unitOfWork.transaction(() => {
      const task = input.taskId === undefined ? null : requireTask(this.tasks, userId, input.taskId);
      const focusSession: FocusSessionRecord = { id: this.ids.next(), durationMin: input.durationMin,
        taskId: task?.id ?? null, taskTitle: input.taskTitle ?? task?.title ?? null, completedAt: now.toISOString() };
      this.focus.add(userId, focusSession);
      const reward = OttiCompanion.reward(this.companion.get(userId), dateKey(now), 'focus');
      this.companion.save(userId, reward.state);
      let shellsEarned = reward.shellsEarned;
      if (task) {
        const newlyDone = input.markTaskDone === true && !task.done;
        this.tasks.save(userId, { ...task, focusMinutes: task.focusMinutes + input.durationMin,
          done: task.done || newlyDone, completedAt: newlyDone ? now.toISOString() : task.completedAt });
        if (newlyDone) shellsEarned += rewardTask(this.tasks, this.companion, userId, task.id, now);
      }
      return { focusSession, shellsEarned };
    });
  }
}
