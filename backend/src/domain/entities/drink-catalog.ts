import type { DrinkCatalogItem, DrinkType } from './models.js';

export const DRINK_CATALOG: readonly Readonly<DrinkCatalogItem>[] = Object.freeze([
  { type: 'water', label: 'Pure Water', hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, accentColor: '#22D3EE' },
  { type: 'electrolyte', label: 'Electrolyte Mix', hydrationFactor: 1.15, defaultVolumeMl: 350, defaultCaffeineMg: 0, accentColor: '#34D399' },
  { type: 'herbal_tea', label: 'Herbal Infusion', hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, accentColor: '#2DD4BF' },
  { type: 'green_tea', label: 'Sencha Green Tea', hydrationFactor: 0.9, defaultVolumeMl: 250, defaultCaffeineMg: 35, accentColor: '#84CC16' },
  { type: 'matcha', label: 'Ceremonial Matcha', hydrationFactor: 0.88, defaultVolumeMl: 200, defaultCaffeineMg: 70, accentColor: '#4ADE80' },
  { type: 'espresso', label: 'Double Espresso', hydrationFactor: 0.8, defaultVolumeMl: 60, defaultCaffeineMg: 125, accentColor: '#F59E0B' },
  { type: 'cold_brew', label: 'Cold Brew Coffee', hydrationFactor: 0.82, defaultVolumeMl: 250, defaultCaffeineMg: 165, accentColor: '#FB923C' },
].map(item => Object.freeze(item as DrinkCatalogItem)));

export function getDrink(type: DrinkType): Readonly<DrinkCatalogItem> {
  const item = DRINK_CATALOG.find(drink => drink.type === type);
  if (!item) throw new RangeError('Unknown drink type');
  return item;
}
