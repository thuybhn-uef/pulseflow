import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '../../../backend/src/domain/entities/models.js';
import type { CompanionShopAction } from '../../../backend/src/domain/entities/models.js';
import { ACCESSORIES, HABITAT_CATALOG, OttiCompanion, SPECIES_CATALOG } from '../../../backend/src/domain/services/otti-companion.js';

const items = [
  ...SPECIES_CATALOG.map(item => ({ ...item, category: 'species' as const })),
  ...HABITAT_CATALOG.map(item => ({ ...item, category: 'habitat' as const })),
  ...ACCESSORIES.map(item => ({ ...item, category: 'accessory' as const })),
];

describe('V8 pure companion shop', () => {
  it('exposes the exact species and habitat prices and default selections', () => {
    const state = OttiCompanion.initial();
    const view = OttiCompanion.view(state, 'optimal', 0, 250, [], new Date());
    expect(view).toMatchObject({ species: 'sea_otter', unlockedSpecies: ['sea_otter'], activeHabitat: 'sunlit_cove', unlockedHabitats: ['sunlit_cove'] });
    expect(view.speciesCatalog.map(item => [item.id, item.costShells])).toEqual([
      ['sea_otter', 0], ['capybara', 60], ['axolotl', 75], ['seal', 90], ['penguin', 110],
    ]);
    expect(view.habitatCatalog.map(item => [item.id, item.costShells])).toEqual([
      ['sunlit_cove', 0], ['onsen_bamboo', 50], ['coral_reef', 65], ['koi_pond', 80], ['aurora_lagoon', 100],
    ]);
  });

  it.each(items)('unlocks and equips $category/$id exactly once without mutating the input', item => {
    const original = { ...OttiCompanion.initial(), shells: item.costShells };
    const snapshot = structuredClone(original);
    Object.freeze(original);
    Object.freeze(original.unlockedSpecies);
    Object.freeze(original.unlockedHabitats);
    Object.freeze(original.unlockedAccessories);
    const input = { category: item.category, action: 'unlock' as const, itemId: item.id };
    const next = OttiCompanion.applyShopAction(original, input);
    const repeated = OttiCompanion.applyShopAction(next, input);
    expect(repeated).toEqual(next);
    expect(original).toEqual(snapshot);
    expect(next.shells).toBe(item.costShells === 0 ? original.shells : 0);
    expect(next.totalEarnedShells).toBe(original.totalEarnedShells);
    const view = OttiCompanion.view(next, 'optimal', 0, 250, [], new Date());
    const catalog = item.category === 'species' ? view.speciesCatalog : item.category === 'habitat' ? view.habitatCatalog : view.accessories;
    expect(catalog.filter(entry => entry.equipped).map(entry => entry.id)).toEqual([item.id]);
    expect(catalog.find(entry => entry.id === item.id)?.unlocked).toBe(true);
    expect(OttiCompanion.applyShopAction(next, { ...input, action: 'equip' })).toEqual(next);
  });

  it.each(items.filter(item => item.costShells > 0))('rejects locked equip and insufficient balance for $category/$id', item => {
    const state = { ...OttiCompanion.initial(), shells: item.costShells - 1 };
    expect(() => OttiCompanion.applyShopAction(state, { category: item.category, action: 'equip', itemId: item.id })).toThrow('Item is not unlocked');
    expect(() => OttiCompanion.applyShopAction(state, { category: item.category, action: 'unlock', itemId: item.id })).toThrow('Not enough shells');
    expect(state.shells).toBe(item.costShells - 1);
  });

  it.each([
    { category: 'species', itemId: 'onsen_bamboo' },
    { category: 'habitat', itemId: 'capybara' },
    { category: 'accessory', itemId: 'penguin' },
    { category: 'species', itemId: 'constructor' },
    { category: 'unknown', itemId: 'sea_otter' },
  ])('rejects category/item mismatch $category/$itemId', input => {
    expect(() => OttiCompanion.applyShopAction(OttiCompanion.initial(), { ...input, action: 'unlock' } as CompanionShopAction)).toThrow(DomainValidationError);
  });

  it('re-equips owned species and habitats even when no shells remain', () => {
    let state = { ...OttiCompanion.initial(), shells: 110 };
    for (const [category, itemId] of [['species', 'capybara'], ['habitat', 'onsen_bamboo']] as const) {
      state = OttiCompanion.applyShopAction(state, { category, action: 'unlock', itemId });
    }
    state = OttiCompanion.applyShopAction(state, { category: 'species', action: 'equip', itemId: 'sea_otter' });
    state = OttiCompanion.applyShopAction(state, { category: 'habitat', action: 'equip', itemId: 'sunlit_cove' });
    state = OttiCompanion.applyShopAction(state, { category: 'species', action: 'unlock', itemId: 'capybara' });
    state = OttiCompanion.applyShopAction(state, { category: 'habitat', action: 'unlock', itemId: 'onsen_bamboo' });
    expect(state).toMatchObject({ shells: 0, activeSpecies: 'capybara', activeHabitat: 'onsen_bamboo',
      unlockedSpecies: ['sea_otter', 'capybara'], unlockedHabitats: ['sunlit_cove', 'onsen_bamboo'] });
  });
});
