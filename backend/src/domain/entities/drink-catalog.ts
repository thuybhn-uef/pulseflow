import type { DrinkCatalogItem, DrinkType } from './models.js';

export const DRINK_CATALOG: readonly Readonly<DrinkCatalogItem>[] = Object.freeze(([
  { type: 'water', label: 'Pure Water', region: 'global', hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#22D3EE' },
  { type: 'electrolyte', label: 'Electrolyte Mix', region: 'global', hydrationFactor: 1.05, defaultVolumeMl: 350, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], defaultSugarG: 8, sugarRangeG: [0, 14], accentColor: '#34D399' },
  { type: 'coconut_water', label: 'Fresh Coconut Water', region: 'vn', hydrationFactor: 1.05, defaultVolumeMl: 330, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], defaultSugarG: 12, sugarRangeG: [8, 16], accentColor: '#5EEAD4' },
  { type: 'herbal_tea', label: 'Herbal Infusion', region: 'global', hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#2DD4BF' },
  { type: 'iced_tea_vn', label: 'Vietnamese Iced Tea', region: 'vn', hydrationFactor: 0.95, defaultVolumeMl: 300, defaultCaffeineMg: 20, caffeineRangeMg: [10, 35], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#A3E635' },
  { type: 'green_tea', label: 'Sencha Green Tea', region: 'global', hydrationFactor: 0.95, defaultVolumeMl: 250, defaultCaffeineMg: 35, caffeineRangeMg: [25, 50], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#84CC16' },
  { type: 'matcha', label: 'Matcha Latte', region: 'global', hydrationFactor: 0.92, defaultVolumeMl: 240, defaultCaffeineMg: 70, caffeineRangeMg: [55, 85], defaultSugarG: 14, sugarRangeG: [6, 22], accentColor: '#4ADE80' },
  { type: 'milk_tea', label: 'Boba Milk Tea', region: 'vn', hydrationFactor: 0.9, defaultVolumeMl: 400, defaultCaffeineMg: 55, caffeineRangeMg: [35, 80], defaultSugarG: 36, sugarRangeG: [22, 48], accentColor: '#F472B6' },
  { type: 'ca_phe_sua_da', label: 'Phin Iced Milk Coffee', region: 'vn', hydrationFactor: 0.85, defaultVolumeMl: 200, defaultCaffeineMg: 150, caffeineRangeMg: [110, 200], defaultSugarG: 24, sugarRangeG: [16, 32], accentColor: '#D97706' },
  { type: 'bac_xiu', label: 'Bac Xiu Coffee', region: 'vn', hydrationFactor: 0.9, defaultVolumeMl: 220, defaultCaffeineMg: 75, caffeineRangeMg: [50, 105], defaultSugarG: 28, sugarRangeG: [20, 38], accentColor: '#FBBF24' },
  { type: 'espresso', label: 'Double Espresso', region: 'global', hydrationFactor: 0.85, defaultVolumeMl: 60, defaultCaffeineMg: 125, caffeineRangeMg: [100, 150], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#F59E0B' },
  { type: 'cold_brew', label: 'Cold Brew Coffee', region: 'global', hydrationFactor: 0.85, defaultVolumeMl: 250, defaultCaffeineMg: 165, caffeineRangeMg: [130, 210], defaultSugarG: 0, sugarRangeG: [0, 0], accentColor: '#FB923C' },
] satisfies DrinkCatalogItem[]).map(item => {
  Object.freeze(item.caffeineRangeMg);
  Object.freeze(item.sugarRangeG);
  return Object.freeze(item);
}));

export function getDrink(type: DrinkType): Readonly<DrinkCatalogItem> {
  const item = DRINK_CATALOG.find(drink => drink.type === type);
  if (!item) throw new RangeError('Unknown drink type');
  return item;
}
