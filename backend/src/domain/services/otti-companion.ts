import { DomainValidationError } from '../entities/models.js';
import { trimDateHistory } from './date-history.js';
import type { AccessoryId, CaffeineStatus, CompanionShopAction, CompanionSpecies, CompanionState, CompanionViewModel, HabitatId, IntakeRecord, OttiMood, ShopCatalogItem } from '../entities/models.js';

export const SPECIES_CATALOG = Object.freeze([
  { id: 'sea_otter', label: 'Otti Sea Otter', costShells: 0 },
  { id: 'capybara', label: 'Capi Capybara', costShells: 60 },
  { id: 'axolotl', label: 'Loti Axolotl', costShells: 75 },
  { id: 'seal', label: 'Mochi Seal', costShells: 90 },
  { id: 'penguin', label: 'Pino Penguin', costShells: 110 },
] as const);

export const HABITAT_CATALOG = Object.freeze([
  { id: 'sunlit_cove', label: 'Sunlit Cove', costShells: 0 },
  { id: 'onsen_bamboo', label: 'Bamboo Onsen', costShells: 50 },
  { id: 'coral_reef', label: 'Coral Reef', costShells: 65 },
  { id: 'koi_pond', label: 'Koi Pond', costShells: 80 },
  { id: 'aurora_lagoon', label: 'Aurora Lagoon', costShells: 100 },
] as const);

export const PAIR_CATALOG = Object.freeze([
  { species: 'sea_otter', mateName: 'Mây', label: 'Mây · Otter Mate', costShells: 50 },
  { species: 'capybara', mateName: 'Mít', label: 'Mít · Capybara Mate', costShells: 55 },
  { species: 'axolotl', mateName: 'Bông', label: 'Bông · Axolotl Mate', costShells: 65 },
  { species: 'seal', mateName: 'Kem', label: 'Kem · Seal Mate', costShells: 75 },
  { species: 'penguin', mateName: 'Bi', label: 'Bi · Penguin Mate', costShells: 85 },
] as const);

function catalogView<T extends string>(catalog: readonly Pick<ShopCatalogItem<T>, 'id' | 'label' | 'costShells'>[], unlocked: readonly T[], active: T): ShopCatalogItem<T>[] {
  return catalog.map(item => ({ ...item, unlocked: unlocked.includes(item.id), equipped: active === item.id }));
}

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
    return { shells: 20, totalEarnedShells: 0, unlockedAccessories: ['none'], equippedAccessory: 'none', dailyRewards: {},
      activeSpecies: 'sea_otter', unlockedSpecies: ['sea_otter'], pairedSpecies: [], activeHabitat: 'sunlit_cove', unlockedHabitats: ['sunlit_cove'] };
  }

  static reward(state: CompanionState, day: string, kind: 'drink' | 'eyeBreak' | 'focus' | 'task') {
    const daily = { drink: 0, eyeBreak: 0, focus: 0, task: 0, ...state.dailyRewards[day] };
    const amount = { drink: 5, eyeBreak: 10, focus: 15, task: 15 }[kind];
    const cap = { drink: 40, eyeBreak: 80, focus: 90, task: 45 }[kind];
    const shellsEarned = Math.max(0, Math.min(amount, cap - daily[kind]));
    return { shellsEarned, state: {
      ...state, shells: state.shells + shellsEarned, totalEarnedShells: state.totalEarnedShells + shellsEarned,
      dailyRewards: { ...trimDateHistory(state.dailyRewards, day, 45), [day]: { ...daily, [kind]: daily[kind] + shellsEarned } },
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

  static applyShopAction(state: CompanionState, input: CompanionShopAction): CompanionState {
    const { category, action, itemId } = input;
    if (category === 'pair') {
      const item = PAIR_CATALOG.find(entry => entry.species === itemId);
      if (!item) throw new DomainValidationError('Unknown shop item');
      if (action !== 'unlock' && action !== 'equip') throw new DomainValidationError('Unknown shop action');
      const paired = state.pairedSpecies.includes(item.species);
      if (action === 'equip' && !paired) throw new DomainValidationError('Item is not unlocked');
      if (!state.unlockedSpecies.includes(item.species)) throw new DomainValidationError('Unlock species before adopting a mate');
      if (!paired && state.shells < item.costShells) throw new DomainValidationError('Not enough shells');
      return { ...state, activeSpecies: item.species, shells: state.shells - (paired ? 0 : item.costShells),
        pairedSpecies: paired ? [...state.pairedSpecies] : [...state.pairedSpecies, item.species] };
    }
    const catalog = category === 'species' ? SPECIES_CATALOG : category === 'habitat' ? HABITAT_CATALOG : category === 'accessory' ? ACCESSORIES : [];
    const item = catalog.find(entry => entry.id === itemId);
    if (!item) throw new DomainValidationError('Unknown shop item');
    if (action !== 'unlock' && action !== 'equip') throw new DomainValidationError('Unknown shop action');
    const owned: readonly string[] = category === 'species' ? state.unlockedSpecies : category === 'habitat' ? state.unlockedHabitats : state.unlockedAccessories;
    const unlocked = owned.includes(itemId);
    if (action === 'equip' && !unlocked) throw new DomainValidationError('Item is not unlocked');
    if (!unlocked && state.shells < item.costShells) throw new DomainValidationError('Not enough shells');
    const next = { ...state, shells: state.shells - (unlocked ? 0 : item.costShells) };
    if (category === 'species') return { ...next, activeSpecies: itemId as CompanionSpecies,
      unlockedSpecies: unlocked ? [...state.unlockedSpecies] : [...state.unlockedSpecies, itemId as CompanionSpecies] };
    if (category === 'habitat') return { ...next, activeHabitat: itemId as HabitatId,
      unlockedHabitats: unlocked ? [...state.unlockedHabitats] : [...state.unlockedHabitats, itemId as HabitatId] };
    return { ...next, equippedAccessory: itemId as AccessoryId,
      unlockedAccessories: unlocked ? [...state.unlockedAccessories] : [...state.unlockedAccessories, itemId as AccessoryId] };
  }

  static view(state: CompanionState, status: CaffeineStatus, effectiveMl: number, expectedMl: number, intakes: readonly IntakeRecord[], now: Date): CompanionViewModel {
    const recentCaffeine = intakes.some(intake => {
      const elapsed = now.getTime() - new Date(intake.loggedAt).getTime();
      return intake.caffeineMg > 0 && elapsed >= 0 && elapsed <= 90 * 60_000;
    });
    const mood: OttiMood = status === 'caution' ? 'overcaffeinated' : recentCaffeine ? 'zoomies'
      : effectiveMl > 0 && effectiveMl >= expectedMl ? 'hydrated' : 'chill';
    return {
      name: 'Otti', species: state.activeSpecies, mood, level: 1 + Math.floor(state.totalEarnedShells / 40),
      unlockedSpecies: [...state.unlockedSpecies], speciesCatalog: catalogView(SPECIES_CATALOG, state.unlockedSpecies, state.activeSpecies),
      pairedSpecies: [...state.pairedSpecies], pairCatalog: PAIR_CATALOG.map(item => ({ ...item,
        speciesUnlocked: state.unlockedSpecies.includes(item.species), paired: state.pairedSpecies.includes(item.species) })),
      activeHabitat: state.activeHabitat, unlockedHabitats: [...state.unlockedHabitats], habitatCatalog: catalogView(HABITAT_CATALOG, state.unlockedHabitats, state.activeHabitat),
      xp: state.totalEarnedShells % 40, nextLevelXp: 40, shells: state.shells,
      equippedAccessory: state.equippedAccessory, unlockedAccessories: [...state.unlockedAccessories],
      accessories: ACCESSORIES.map(item => ({ ...item, unlocked: state.unlockedAccessories.includes(item.id), equipped: state.equippedAccessory === item.id })),
      speechBubble: { chill: 'Floating through the workday with you.', hydrated: 'A lovely, steady water rhythm!', zoomies: 'Ready for a little focus time!', overcaffeinated: 'Let’s take a caffeine-free pause.' }[mood],
    };
  }
}
