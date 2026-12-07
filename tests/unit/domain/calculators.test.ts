import { describe, expect, it } from 'vitest';
import { DRINK_CATALOG, getDrink } from '../../../backend/src/domain/entities/drink-catalog.js';
import type { IntakeRecord } from '../../../backend/src/domain/entities/models.js';
import { HydrationCalculator } from '../../../backend/src/domain/services/hydration-calculator.js';
import { CaffeineDecayModel } from '../../../backend/src/domain/services/caffeine-decay-model.js';
import { EnergyScoreCalculator } from '../../../backend/src/domain/services/energy-score-calculator.js';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';
import { dateKey, dayRange, nextBedtime } from '../../../backend/src/domain/services/time.js';

const now = new Date(2026, 11, 7, 12);
const intake = (caffeineMg: number, hoursAgo = 0): IntakeRecord => ({
  id: 'test', drinkType: 'cold_brew', label: 'Cold Brew Coffee', volumeMl: 250,
  effectiveHydrationMl: 213, caffeineMg, sugarG: 0, accentColor: '#FB923C',
  loggedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
});

describe('V2 drink catalog and hydration', () => {
  const expected = [
    ['water', 'Pure Water', 'global', 1, 250, 0, [0, 0], '#22D3EE'],
    ['electrolyte', 'Electrolyte Mix', 'global', 1.05, 350, 0, [0, 0], '#34D399'],
    ['coconut_water', 'Fresh Coconut Water', 'vn', 1.05, 330, 0, [0, 0], '#5EEAD4'],
    ['herbal_tea', 'Herbal Infusion', 'global', 1, 250, 0, [0, 0], '#2DD4BF'],
    ['iced_tea_vn', 'Vietnamese Iced Tea', 'vn', 0.95, 300, 20, [10, 35], '#A3E635'],
    ['green_tea', 'Sencha Green Tea', 'global', 0.95, 250, 35, [25, 50], '#84CC16'],
    ['matcha', 'Matcha Latte', 'global', 0.92, 240, 70, [55, 85], '#4ADE80'],
    ['milk_tea', 'Boba Milk Tea', 'vn', 0.9, 400, 55, [35, 80], '#F472B6'],
    ['ca_phe_sua_da', 'Phin Iced Milk Coffee', 'vn', 0.85, 200, 150, [110, 200], '#D97706'],
    ['bac_xiu', 'Bac Xiu Coffee', 'vn', 0.9, 220, 75, [50, 105], '#FBBF24'],
    ['espresso', 'Double Espresso', 'global', 0.85, 60, 125, [100, 150], '#F59E0B'],
    ['cold_brew', 'Cold Brew Coffee', 'global', 0.85, 250, 165, [130, 210], '#FB923C'],
  ];
  it('matches all twelve exact contracted records and freezes nested caffeine ranges', () => {
    expect(DRINK_CATALOG.map(d => [d.type, d.label, d.region, d.hydrationFactor, d.defaultVolumeMl, d.defaultCaffeineMg, d.caffeineRangeMg, d.accentColor])).toEqual(expected);
    expect(Object.isFrozen(DRINK_CATALOG)).toBe(true);
    expect(DRINK_CATALOG.every(d => Object.isFrozen(d) && Object.isFrozen(d.caffeineRangeMg))).toBe(true);
  });
  it.each([
    ['water', 250, 250], ['electrolyte', 350, 368], ['coconut_water', 330, 347], ['herbal_tea', 250, 250],
    ['iced_tea_vn', 300, 285], ['green_tea', 250, 238], ['matcha', 240, 221], ['milk_tea', 400, 360],
    ['ca_phe_sua_da', 200, 170], ['bac_xiu', 220, 198], ['espresso', 60, 51], ['cold_brew', 250, 213],
  ] as const)('estimates hydration for %s', (type, volume, effective) => {
    expect(HydrationCalculator.effective(volume, getDrink(type).hydrationFactor)).toBe(effective);
  });
  it('uses per-drink default caffeine doses and honors a zero override', () => {
    for (const drink of DRINK_CATALOG) expect(HydrationCalculator.caffeine(drink.defaultVolumeMl, drink)).toBe(drink.defaultCaffeineMg);
    expect(HydrationCalculator.caffeine(60, getDrink('espresso'))).toBe(125);
    expect(HydrationCalculator.caffeine(120, getDrink('espresso'))).toBe(250);
    expect(HydrationCalculator.caffeine(60, getDrink('espresso'), 0)).toBe(0);
  });
  it('caps progress while retaining actual amounts', () => {
    expect(HydrationCalculator.totals([intake(0), intake(0)], 400)).toEqual({ rawVolumeMl: 500, effectiveHydrationMl: 426, goalMl: 400, percent: 100, remainingMl: 0 });
  });
});

describe('three caffeine half-life scenarios', () => {
  it.each([[0, 200], [5, 100], [10, 50], [15, 25]])('decays 200mg after %ih at the typical rate', (hours, expected) => {
    expect(CaffeineDecayModel.active([intake(200, hours)], now)).toBe(expected);
  });
  it.each([3.5, 5, 7])('halves after %ih for the selected scenario', hours => {
    expect(CaffeineDecayModel.active([intake(200, hours)], now, hours)).toBe(100);
  });
  it('sums before rounding and excludes future consumption from projections', () => {
    expect(CaffeineDecayModel.active([intake(1, 5), intake(1, 5)], now)).toBe(1);
    expect(CaffeineDecayModel.summarize([intake(125, -1)], now, '23:00', 300).projectedAtBedtimeMg).toBe(0);
  });
  it.each([
    [225, 50, 'optimal'], [226, 50, 'moderate'], [225, 51, 'moderate'],
    [300, 80, 'moderate'], [301, 80, 'caution'], [0, 81, 'caution'],
  ] as const)('classifies total daily %i and bedtime %i separately', (total, projected, expected) => {
    expect(CaffeineDecayModel.status(total, projected, 300)).toBe(expected);
  });
  it('keeps a high daily total in caution even after the dose decays', () => {
    const result = CaffeineDecayModel.summarize([intake(400, 10)], now, '22:00', 300);
    expect(result).toMatchObject({ totalLoggedMg: 400, activeCaffeineMg: 100, projectedAtBedtimeMg: 25, status: 'caution' });
  });
  it('emits ordered uncertainty ranges and seven independently checked two-hour points', () => {
    const records = [intake(200, 5), intake(75, 1)];
    const result = CaffeineDecayModel.summarize(records, now, '22:00', 300);
    expect(result.activeRangeMg).toEqual([Math.round(200 * 0.5 ** (5 / 3.5) + 75 * 0.5 ** (1 / 3.5)), Math.round(200 * 0.5 ** (5 / 7) + 75 * 0.5 ** (1 / 7))]);
    expect(result.projectedRangeAtBedtimeMg).toEqual([Math.round(200 * 0.5 ** (15 / 3.5) + 75 * 0.5 ** (11 / 3.5)), Math.round(200 * 0.5 ** (15 / 7) + 75 * 0.5 ** (11 / 7))]);
    expect(result.decayCurve.map(p => p.hourOffset)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    for (const point of result.decayCurve) {
      expect(point.mg).toBe(Math.round(200 * 0.5 ** ((5 + point.hourOffset) / 5) + 75 * 0.5 ** ((1 + point.hourOffset) / 5)));
      expect(point.lowMg).toBeLessThanOrEqual(point.mg);
      expect(point.mg).toBeLessThanOrEqual(point.highMg);
    }
  });
  it('moves the cutoff earlier when existing caffeine uses part of the bedtime budget', () => {
    const empty = CaffeineDecayModel.summarize([], now, '23:00', 300);
    const residual = CaffeineDecayModel.summarize([intake(100)], now, '23:00', 300);
    expect(empty).toMatchObject({ safeCutoffTime: '16:23', cutoffPassed: false });
    expect(residual.safeCutoffTime < empty.safeCutoffTime).toBe(true);
    expect(CaffeineDecayModel.safeCutoffTime('23:00', [intake(100)], now)).toBe(residual.safeCutoffTime);
    const [h, m] = residual.safeCutoffTime.split(':').map(Number);
    const cutoff = new Date(2026, 11, 7, h, m);
    const bedtime = new Date(2026, 11, 7, 23);
    expect(CaffeineDecayModel.remaining(100, now, bedtime) + CaffeineDecayModel.remaining(125, cutoff, bedtime)).toBeLessThanOrEqual(50);
  });
  it('returns a valid time and passed flag for exhausted budgets and elapsed cutoffs', () => {
    expect(CaffeineDecayModel.summarize([intake(600)], now, '23:00', 300)).toMatchObject({ safeCutoffTime: '00:00', cutoffPassed: true });
    expect(CaffeineDecayModel.summarize([], new Date(2026, 11, 7, 18), '23:00', 300).cutoffPassed).toBe(true);
    expect(CaffeineDecayModel.safeCutoffTime('05:00', [], now)).toBe('22:23');
  });
  it('uses the next occurrence of bedtime for overnight schedules', () => {
    expect(nextBedtime(new Date(2026, 11, 7, 22), '01:00')).toEqual(new Date(2026, 11, 8, 1));
  });
});

describe('time-of-day rhythm and caffeine hard gate', () => {
  const context = { now, wakeTime: '07:30', sleepTime: '23:00', rawVolumeMl: 1000, totalLoggedMg: 0 };
  it('paces hydration and breaks against waking hours', () => {
    expect(EnergyScoreCalculator.calculate(639, 2200, 2, 'optimal', context)).toEqual({ score: 100, state: 'Peak Flow', hydrationPoints: 60, eyeBreakPoints: 25, caffeinePoints: 15, isInsufficientData: false });
    expect(EnergyScoreCalculator.calculate(320, 2200, 1, 'moderate', context)).toMatchObject({ score: 51, hydrationPoints: 30, eyeBreakPoints: 13, caffeinePoints: 8, state: 'Recharge Soon' });
  });
  it.each([5, 7, 8, 9])('shows neutral No Data Yet at %i:00 before enough data exists', hour => {
    const result = EnergyScoreCalculator.calculate(0, 2200, 0, 'optimal', { ...context, now: new Date(2026, 11, 7, hour), rawVolumeMl: 0 });
    expect(result).toMatchObject({ state: 'No Data Yet', isInsufficientData: true });
  });
  it('does not show insufficient data after a drink or an eye break', () => {
    const morning = { ...context, now: new Date(2026, 11, 7, 8) };
    expect(EnergyScoreCalculator.calculate(250, 2200, 0, 'optimal', morning).isInsufficientData).toBe(false);
    expect(EnergyScoreCalculator.calculate(0, 2200, 1, 'optimal', { ...morning, rawVolumeMl: 0 }).isInsufficientData).toBe(false);
  });
  it.each([0, 250, 2200, 9000])('always gates caution with %iml even at perfect break compliance', water => {
    const result = EnergyScoreCalculator.calculate(water, 2200, 50, 'caution', context);
    expect(result.state).toBe('Caffeine Caution');
    expect(result.score).toBeLessThanOrEqual(60);
    expect(result.hydrationPoints).toBeLessThanOrEqual(60);
    expect(result.eyeBreakPoints).toBeLessThanOrEqual(25);
    expect(result.caffeinePoints).toBeLessThanOrEqual(15);
  });
  it('gives caution priority over the early no-data state', () => {
    expect(EnergyScoreCalculator.calculate(0, 2200, 0, 'caution', { ...context, now: new Date(2026, 11, 7, 8), rawVolumeMl: 0 }).state).toBe('Caffeine Caution');
  });
  it('clamps before wake and after bedtime and handles overnight wake schedules', () => {
    expect(EnergyScoreCalculator.pacing(new Date(2026, 11, 7, 5), '07:30', '23:00')).toBe(0.08);
    expect(EnergyScoreCalculator.pacing(new Date(2026, 11, 7, 23, 30), '07:30', '23:00')).toBe(1);
    expect(EnergyScoreCalculator.pacing(new Date(2026, 11, 8, 1), '16:00', '08:00')).toBe(9 / 16);
  });
});

describe('Otti shells, accessories and moods', () => {
  it('starts with 20 spendable shells and zero earned XP', () => {
    expect(OttiCompanion.view(OttiCompanion.initial(), 'optimal', 0, 250, [], now)).toMatchObject({ name: 'Otti', species: 'sea_otter', shells: 20, level: 1, xp: 0, nextLevelXp: 40, mood: 'chill', unlockedAccessories: ['none'] });
  });
  it('caps each daily reward independently and starts new caps the next day', () => {
    let state = OttiCompanion.initial();
    for (let i = 0; i < 10; i++) {
      state = OttiCompanion.reward(state, '2026-12-07', 'drink').state;
      state = OttiCompanion.reward(state, '2026-12-07', 'eyeBreak').state;
    }
    expect(state).toMatchObject({ shells: 140, totalEarnedShells: 120, dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80 } } });
    expect(OttiCompanion.view(state, 'optimal', 0, 250, [], now)).toMatchObject({ level: 4, xp: 0 });
    expect(OttiCompanion.reward(state, '2026-12-08', 'drink').shellsEarned).toBe(5);
  });
  it('unlocks and auto-equips without charging again and keeps earned XP when spending', () => {
    const initial = OttiCompanion.initial();
    const unlocked = OttiCompanion.manage(initial, 'unlock', 'sunglasses');
    expect(unlocked).toMatchObject({ shells: 5, totalEarnedShells: 0, equippedAccessory: 'sunglasses', unlockedAccessories: ['none', 'sunglasses'] });
    expect(initial.shells).toBe(20);
    expect(OttiCompanion.manage(unlocked, 'unlock', 'sunglasses').shells).toBe(5);
    expect(OttiCompanion.manage(unlocked, 'equip', 'none').equippedAccessory).toBe('none');
    expect(() => OttiCompanion.manage(unlocked, 'unlock', 'headphones')).toThrow('Not enough shells');
    expect(() => OttiCompanion.manage(unlocked, 'equip', 'headphones')).toThrow('Accessory is locked');
  });
  it('exposes all six exact accessories and prices', () => {
    expect(OttiCompanion.view(OttiCompanion.initial(), 'optimal', 0, 250, [], now).accessories.map(a => [a.id, a.label, a.costShells])).toEqual([
      ['none', 'Classic Otti', 0], ['sunglasses', 'Cool Shades', 15], ['headphones', 'Dev Headphones', 25], ['bucket_hat', 'Beach Bucket Hat', 35], ['leaf_crown', 'Lotus Leaf Crown', 50], ['boba_float', 'Boba Pool Float', 70],
    ]);
  });
  it('prioritizes caution, recent caffeine, hydration pacing, then chill', () => {
    const view = (status: 'optimal' | 'caution', ml: number, records: IntakeRecord[]) => OttiCompanion.view(OttiCompanion.initial(), status, ml, 500, records, now).mood;
    expect(view('caution', 500, [intake(125)])).toBe('overcaffeinated');
    expect(view('optimal', 500, [intake(125, 1.5)])).toBe('zoomies');
    expect(view('optimal', 500, [intake(125, 1.51)])).toBe('hydrated');
    expect(view('optimal', 499, [intake(0)])).toBe('chill');
    expect(view('optimal', 0, [intake(125, -1)])).toBe('chill');
  });
});

it('uses half-open local day ranges across year changes', () => {
  const date = new Date(2026, 11, 31, 23, 59);
  expect(dateKey(date)).toBe('2026-12-31');
  expect(dayRange(date)).toEqual([new Date(2026, 11, 31).toISOString(), new Date(2027, 0, 1).toISOString()]);
});
