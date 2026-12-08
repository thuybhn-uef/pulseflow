import { getDrink } from '../../domain/entities/drink-catalog.js';
import { DomainValidationError, EntityNotFoundError } from '../../domain/entities/models.js';
import type { AccessoryId, CompanionShopAction, DrinkType, IntakeRecord, UserSettings } from '../../domain/entities/models.js';
import type { Clock, ICompanionRepository, IDailyTaskRepository, IFocusSessionRepository, IdGenerator, IEyeBreakRepository, IIntakeRepository, ISettingsRepository, IUnitOfWork } from '../../domain/ports/repositories.js';
import { SugarCalculator } from '../../domain/services/sugar-calculator.js';
import { OttiCompanion } from '../../domain/services/otti-companion.js';
import { HydrationCalculator } from '../../domain/services/hydration-calculator.js';
import { dateKey, dayRange } from '../../domain/services/time.js';

export interface LogIntakeInput {
  drinkType: DrinkType;
  volumeMl: number;
  customCaffeineMg?: number | undefined;
  customSugarG?: number | undefined;
  loggedAt?: string | undefined;
}

export class LogIntake {
  constructor(private readonly intakes: IIntakeRepository, private readonly clock: Clock, private readonly ids: IdGenerator,
    private readonly companion: ICompanionRepository, private readonly unitOfWork: IUnitOfWork,
    private readonly settings?: ISettingsRepository) {}

  execute(userId: string, input: LogIntakeInput) {
    const now = this.clock.now();
    const loggedAt = input.loggedAt ? new Date(input.loggedAt) : now;
    if (!Number.isFinite(loggedAt.getTime()) || loggedAt > now) throw new DomainValidationError('loggedAt must be a valid time at or before now');
    const drink = getDrink(input.drinkType);
    const intake: IntakeRecord = {
      id: this.ids.next(),
      drinkType: input.drinkType,
      label: drink.label,
      volumeMl: input.volumeMl,
      effectiveHydrationMl: HydrationCalculator.effective(input.volumeMl, drink.hydrationFactor),
      caffeineMg: HydrationCalculator.caffeine(input.volumeMl, drink, input.customCaffeineMg),
      sugarG: SugarCalculator.estimate(input.volumeMl, drink, input.customSugarG),
      accentColor: drink.accentColor,
      loggedAt: loggedAt.toISOString(),
    };
    return this.unitOfWork.transaction(() => {
      this.intakes.add(userId, intake);
      const today = this.intakes.listBetween(userId, ...dayRange(now));
      const safety = HydrationCalculator.safety(today, this.settings?.get(userId).dailyWaterGoalMl ?? 2200, now);
      if (safety.rewardPaused) return { intake, shellsEarned: 0 };
      // Rewards belong to the action day, so backdating cannot bypass today's cap.
      const reward = OttiCompanion.reward(this.companion.get(userId), dateKey(now), 'drink');
      this.companion.save(userId, reward.state);
      return { intake, shellsEarned: reward.shellsEarned };
    });
  }
}

export class DeleteIntake {
  constructor(private readonly intakes: IIntakeRepository) {}

  execute(userId: string, id: string): string {
    if (!this.intakes.delete(userId, id)) throw new EntityNotFoundError('Intake not found');
    return id;
  }
}

export class CompleteEyeBreak {
  constructor(private readonly breaks: IEyeBreakRepository, private readonly clock: Clock, private readonly ids: IdGenerator,
    private readonly companion: ICompanionRepository, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, durationSec = 20) {
    const now = this.clock.now();
    const session = { id: this.ids.next(), durationSec, completedAt: now.toISOString() };
    return this.unitOfWork.transaction(() => {
      this.breaks.add(userId, session);
      const reward = durationSec >= 20 ? OttiCompanion.reward(this.companion.get(userId), dateKey(now), 'eyeBreak')
        : { state: this.companion.get(userId), shellsEarned: 0 };
      this.companion.save(userId, reward.state);
      return { eyeBreak: session, shellsEarned: reward.shellsEarned };
    });
  }
}

export class ManageCompanionAccessory {
  constructor(private readonly companion: ICompanionRepository, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, input: { action: 'unlock' | 'equip'; accessoryId: AccessoryId }) {
    return this.unitOfWork.transaction(() => {
      const state = OttiCompanion.manage(this.companion.get(userId), input.action, input.accessoryId);
      this.companion.save(userId, state);
      return state;
    });
  }
}

export class ManageCompanionShop {
  constructor(private readonly companion: ICompanionRepository, private readonly unitOfWork: IUnitOfWork) {}

  execute(userId: string, input: CompanionShopAction) {
    return this.unitOfWork.transaction(() => {
      const state = OttiCompanion.applyShopAction(this.companion.get(userId), input);
      this.companion.save(userId, state);
      return state;
    });
  }
}

export class UpdateSettings {
  constructor(private readonly settings: ISettingsRepository) {}

  execute(userId: string, patch: { [K in keyof UserSettings]?: UserSettings[K] | undefined }): UserSettings {
    const settings = applyDefined(this.settings.get(userId), patch);
    this.settings.save(userId, settings);
    return settings;
  }
}

function applyDefined<T>(base: T, patch: { [K in keyof T]?: T[K] | undefined }): T {
  const result = { ...base };
  for (const key in patch) {
    const value = patch[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export class ResetDay {
  constructor(
    private readonly intakes: IIntakeRepository,
    private readonly breaks: IEyeBreakRepository,
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: Clock,
    private readonly focus: IFocusSessionRepository,
    private readonly tasks: IDailyTaskRepository,
  ) {}

  execute(userId: string): true {
    const [from, until] = dayRange(this.clock.now());
    this.unitOfWork.transaction(() => {
      this.intakes.deleteBetween(userId, from, until);
      this.breaks.deleteBetween(userId, from, until);
      this.focus.deleteBetween(userId, from, until);
      this.tasks.deleteBetween(userId, from, until);
    });
    return true;
  }
}
