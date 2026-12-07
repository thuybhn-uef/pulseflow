import { DomainValidationError } from '../entities/models.js';
import type { AccessoryId, CaffeineStatus, CompanionState, CompanionViewModel, IntakeRecord, OttiMood } from '../entities/models.js';

export const ACCESSORIES = Object.freeze([
  { id: 'none', label: 'Classic Otti', costShells: 0 },
  { id: 'sunglasses', label: 'Cool Shades', costShells: 15 },
  { id: 'headphones', label: 'Dev Headphones', costShells: 25 },
  { id: 'bucket_hat', label: 'Beach Bucket Hat', costShells: 35 },
  { id: 'leaf_crown', label: 'Lotus Leaf Crown', costShells: 50 },
  { id: 'boba_float', label: 'Boba Pool Float', costShells: 70 },
] as const);

export class OttiCompanion {
  static initial(): CompanionState {
    return { shells: 20, totalEarnedShells: 0, unlockedAccessories: ['none'], equippedAccessory: 'none', dailyRewards: {} };
  }

  static reward(state: CompanionState, day: string, kind: 'drink' | 'eyeBreak' | 'focus' | 'task') {
    const daily = { drink: 0, eyeBreak: 0, focus: 0, task: 0, ...state.dailyRewards[day] };
    const amount = { drink: 5, eyeBreak: 10, focus: 15, task: 15 }[kind];
    const cap = { drink: 40, eyeBreak: 80, focus: 90, task: 45 }[kind];
    const shellsEarned = Math.max(0, Math.min(amount, cap - daily[kind]));
    return { shellsEarned, state: {
      ...state, shells: state.shells + shellsEarned, totalEarnedShells: state.totalEarnedShells + shellsEarned,
      dailyRewards: { ...state.dailyRewards, [day]: { ...daily, [kind]: daily[kind] + shellsEarned } },
    } };
  }

  static manage(state: CompanionState, action: 'unlock' | 'equip', accessoryId: AccessoryId): CompanionState {
    const accessory = ACCESSORIES.find(item => item.id === accessoryId);
    if (!accessory) throw new DomainValidationError('Unknown accessory');
    const unlocked = state.unlockedAccessories.includes(accessoryId);
    if (action === 'equip' && !unlocked) throw new DomainValidationError('Accessory is locked');
    if (action === 'unlock' && !unlocked && state.shells < accessory.costShells) throw new DomainValidationError('Not enough shells');
    return {
      ...state, equippedAccessory: accessoryId,
      shells: state.shells - (unlocked ? 0 : accessory.costShells),
      unlockedAccessories: unlocked ? [...state.unlockedAccessories] : [...state.unlockedAccessories, accessoryId],
    };
  }

  static view(state: CompanionState, status: CaffeineStatus, effectiveMl: number, expectedMl: number, intakes: readonly IntakeRecord[], now: Date): CompanionViewModel {
    const recentCaffeine = intakes.some(intake => {
      const elapsed = now.getTime() - new Date(intake.loggedAt).getTime();
      return intake.caffeineMg > 0 && elapsed >= 0 && elapsed <= 90 * 60_000;
    });
    const mood: OttiMood = status === 'caution' ? 'overcaffeinated' : recentCaffeine ? 'zoomies'
      : effectiveMl > 0 && effectiveMl >= expectedMl ? 'hydrated' : 'chill';
    return {
      name: 'Otti', species: 'sea_otter', mood, level: 1 + Math.floor(state.totalEarnedShells / 40),
      xp: state.totalEarnedShells % 40, nextLevelXp: 40, shells: state.shells,
      equippedAccessory: state.equippedAccessory, unlockedAccessories: [...state.unlockedAccessories],
      accessories: ACCESSORIES.map(item => ({ ...item, unlocked: state.unlockedAccessories.includes(item.id), equipped: state.equippedAccessory === item.id })),
      speechBubble: { chill: 'Floating through the workday with you.', hydrated: 'A lovely, steady water rhythm!', zoomies: 'Ready for a little focus time!', overcaffeinated: 'Let’s take a caffeine-free pause.' }[mood],
    };
  }
}
