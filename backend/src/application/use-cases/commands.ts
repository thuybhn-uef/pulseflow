import { getDrink } from '../../domain/entities/drink-catalog.js';
import { EntityNotFoundError } from '../../domain/entities/models.js';
import type { DrinkType, EyeBreakSession, IntakeRecord, UserSettings } from '../../domain/entities/models.js';
import type { Clock, IdGenerator, IEyeBreakRepository, IIntakeRepository, ISettingsRepository, IUnitOfWork } from '../../domain/ports/repositories.js';
import { HydrationCalculator } from '../../domain/services/hydration-calculator.js';
import { dayRange } from '../../domain/services/time.js';

export interface LogIntakeInput {
  drinkType: DrinkType;
  volumeMl: number;
  customCaffeineMg?: number | undefined;
}

export class LogIntake {
  constructor(private readonly intakes: IIntakeRepository, private readonly clock: Clock, private readonly ids: IdGenerator) {}

  execute(userId: string, input: LogIntakeInput): IntakeRecord {
    const drink = getDrink(input.drinkType);
    const intake: IntakeRecord = {
      id: this.ids.next(),
      drinkType: input.drinkType,
      label: drink.label,
      volumeMl: input.volumeMl,
      effectiveHydrationMl: HydrationCalculator.effective(input.volumeMl, drink.hydrationFactor),
      caffeineMg: HydrationCalculator.caffeine(input.volumeMl, drink, input.customCaffeineMg),
      accentColor: drink.accentColor,
      loggedAt: this.clock.now().toISOString(),
    };
    this.intakes.add(userId, intake);
    return intake;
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
  constructor(private readonly breaks: IEyeBreakRepository, private readonly clock: Clock, private readonly ids: IdGenerator) {}

  execute(userId: string, durationSec = 20): EyeBreakSession {
    const session = { id: this.ids.next(), durationSec, completedAt: this.clock.now().toISOString() };
    this.breaks.add(userId, session);
    return session;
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
  ) {}

  execute(userId: string): true {
    const [from, until] = dayRange(this.clock.now());
    this.unitOfWork.transaction(() => {
      this.intakes.deleteBetween(userId, from, until);
      this.breaks.deleteBetween(userId, from, until);
    });
    return true;
  }
}
