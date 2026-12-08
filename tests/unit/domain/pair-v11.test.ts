import { describe, expect, it } from 'vitest';
import { DomainValidationError } from '../../../backend/src/domain/entities/models.js';
import type { CompanionShopAction, CompanionSpecies } from '../../../backend/src/domain/entities/models.js';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';

// Expected values are taken from API_CONTRACT Section 8.1.
const mates: [CompanionSpecies, string, string, number][] = [
  ['sea_otter', 'Mây', 'Mây · Otter Mate', 50],
  ['capybara', 'Mít', 'Mít · Capybara Mate', 55],
  ['axolotl', 'Bông', 'Bông · Axolotl Mate', 65],
  ['seal', 'Kem', 'Kem · Seal Mate', 75],
  ['penguin', 'Bi', 'Bi · Penguin Mate', 85],
];

describe('V11 companion pair domain', () => {
  it('starts without mates and exposes the exact ordered catalog with current ownership', () => {
    const state = OttiCompanion.initial();
    expect(state.pairedSpecies).toEqual([]);
    const view = OttiCompanion.view(state, 'optimal', 0, 250, [], new Date());
    expect(view.pairedSpecies).toEqual([]);
    expect(view.pairCatalog).toEqual(mates.map(([species, mateName, label, costShells]) => ({
      species, mateName, label, costShells, speciesUnlocked: species === 'sea_otter', paired: false,
    })));
  });

  it.each(mates)('adopts %s at the exact price and reselects an owned pair without paying twice', (species, _name, _label, cost) => {
    const original = { ...OttiCompanion.initial(), shells: cost,
      unlockedSpecies: [...new Set<CompanionSpecies>(['sea_otter', species])] };
    const before = structuredClone(original);
    Object.freeze(original);
    Object.freeze(original.pairedSpecies);
    const next = OttiCompanion.applyShopAction(original, { category: 'pair', action: 'unlock', itemId: species });
    expect(next).toMatchObject({ shells: 0, activeSpecies: species, pairedSpecies: [species], totalEarnedShells: 0 });
    expect(original).toEqual(before);
    const switched = { ...next, activeSpecies: 'sea_otter' as const };
    for (const action of ['unlock', 'equip'] as const) {
      expect(OttiCompanion.applyShopAction(switched, { category: 'pair', action, itemId: species })).toEqual(next);
    }
    const view = OttiCompanion.view(next, 'optimal', 0, 250, [], new Date());
    expect(view.pairCatalog.find(item => item.species === species)).toMatchObject({ speciesUnlocked: true, paired: true });
    view.pairedSpecies.push('penguin');
    expect(next.pairedSpecies).toEqual([species]);
  });

  it.each(mates)('rejects insufficient funds and equip before adopting %s', (species, _name, _label, cost) => {
    const state = { ...OttiCompanion.initial(), shells: cost - 1,
      unlockedSpecies: [...new Set<CompanionSpecies>(['sea_otter', species])] };
    const before = structuredClone(state);
    expect(() => OttiCompanion.applyShopAction(state, { category: 'pair', action: 'unlock', itemId: species })).toThrow('Not enough shells');
    expect(() => OttiCompanion.applyShopAction(state, { category: 'pair', action: 'equip', itemId: species })).toThrow('Item is not unlocked');
    expect(state).toEqual(before);
  });

  it.each(mates.slice(1))('requires unlocked species before adopting %s even with sufficient shells', species => {
    const state = { ...OttiCompanion.initial(), shells: 1000 };
    expect(() => OttiCompanion.applyShopAction(state, { category: 'pair', action: 'unlock', itemId: species })).toThrow('Unlock species before adopting a mate');
    expect(state.pairedSpecies).toEqual([]);
    expect(state.shells).toBe(1000);
  });

  it.each(['unknown', 'none', 'sunlit_cove', 'constructor', ''])('rejects invalid species %s with a domain validation error', itemId => {
    const apply = () => OttiCompanion.applyShopAction(OttiCompanion.initial(), { category: 'pair', action: 'unlock', itemId });
    expect(apply).toThrow(DomainValidationError);
    expect(apply).toThrow('Unknown shop item');
  });

  it('rejects invalid actions and checks species ownership even for an existing pair', () => {
    const state = { ...OttiCompanion.initial(), pairedSpecies: ['capybara' as const] };
    expect(() => OttiCompanion.applyShopAction(state, { category: 'pair', action: 'buy', itemId: 'sea_otter' } as unknown as CompanionShopAction)).toThrow('Unknown shop action');
    expect(() => OttiCompanion.applyShopAction(state, { category: 'pair', action: 'equip', itemId: 'capybara' })).toThrow('Unlock species before adopting a mate');
  });
});
