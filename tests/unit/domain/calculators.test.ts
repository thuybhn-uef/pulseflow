import { describe, expect, it } from 'vitest';
import { DRINK_CATALOG, getDrink } from '../../../backend/src/domain/entities/drink-catalog.js';
import type { IntakeRecord } from '../../../backend/src/domain/entities/models.js';
import { HydrationCalculator } from '../../../backend/src/domain/services/hydration-calculator.js';
import { CaffeineDecayModel } from '../../../backend/src/domain/services/caffeine-decay-model.js';
import { EnergyScoreCalculator } from '../../../backend/src/domain/services/energy-score-calculator.js';
import { dateKey, dayRange, nextBedtime } from '../../../backend/src/domain/services/time.js';

const now = new Date(2026, 11, 7, 12);
const intake = (caffeineMg: number, hoursAgo = 0): IntakeRecord => ({
  id: 'test', drinkType: 'cold_brew', label: 'Cold Brew Coffee', volumeMl: 250,
  effectiveHydrationMl: 205, caffeineMg, accentColor: '#FB923C',
  loggedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
});

describe('drink catalog and hydration', () => {
  it('contains exactly the seven contracted immutable drinks', () => {
    expect(DRINK_CATALOG.map(d => [d.type, d.label, d.hydrationFactor, d.defaultVolumeMl, d.defaultCaffeineMg, d.accentColor])).toEqual([
      ['water', 'Pure Water', 1, 250, 0, '#22D3EE'],
      ['electrolyte', 'Electrolyte Mix', 1.15, 350, 0, '#34D399'],
      ['herbal_tea', 'Herbal Infusion', 1, 250, 0, '#2DD4BF'],
      ['green_tea', 'Sencha Green Tea', 0.9, 250, 35, '#84CC16'],
      ['matcha', 'Ceremonial Matcha', 0.88, 200, 70, '#4ADE80'],
      ['espresso', 'Double Espresso', 0.8, 60, 125, '#F59E0B'],
      ['cold_brew', 'Cold Brew Coffee', 0.82, 250, 165, '#FB923C'],
    ]);
    expect(Object.isFrozen(DRINK_CATALOG)).toBe(true);
    expect(DRINK_CATALOG.every(Object.isFrozen)).toBe(true);
  });

  it.each([
    ['water', 250, 250], ['electrolyte', 350, 402], ['herbal_tea', 250, 250],
    ['green_tea', 250, 225], ['matcha', 200, 176], ['espresso', 60, 48], ['cold_brew', 250, 205],
  ] as const)('calculates effective hydration for %s', (type, volume, effective) => {
    expect(HydrationCalculator.effective(volume, getDrink(type).hydrationFactor)).toBe(effective);
  });

  it('scales caffeine by default serving size and honors zero overrides', () => {
    expect(HydrationCalculator.caffeine(60, getDrink('espresso'))).toBe(125);
    expect(HydrationCalculator.caffeine(120, getDrink('espresso'))).toBe(250);
    expect(HydrationCalculator.caffeine(200, getDrink('matcha'))).toBe(70);
    expect(HydrationCalculator.caffeine(250, getDrink('green_tea'))).toBe(35);
    expect(HydrationCalculator.caffeine(60, getDrink('espresso'), 0)).toBe(0);
    expect(HydrationCalculator.caffeine(250, getDrink('water'), 99)).toBe(99);
  });

  it('sums rounded per-intake hydration and caps progress and remaining', () => {
    expect(HydrationCalculator.totals([intake(0), intake(0)], 400)).toEqual({
      rawVolumeMl: 500, effectiveHydrationMl: 410, goalMl: 400, percent: 100, remainingMl: 0,
    });
    expect(HydrationCalculator.totals([], 2400)).toEqual({ rawVolumeMl: 0, effectiveHydrationMl: 0, goalMl: 2400, percent: 0, remainingMl: 2400 });
  });
});

describe('five-hour caffeine half-life', () => {
  it.each([[0, 200], [5, 100], [10, 50], [15, 25]])('decays 200mg after %ih', (hours, expected) => {
    expect(CaffeineDecayModel.active([intake(200, hours)], now)).toBe(expected);
  });

  it('sums before rounding and excludes future consumption', () => {
    expect(CaffeineDecayModel.active([intake(1, 5), intake(1, 5)], now)).toBe(1);
    expect(CaffeineDecayModel.active([intake(125, -1)], now)).toBe(0);
    expect(CaffeineDecayModel.active([], now)).toBe(0);
  });

  it.each([
    [225, 50, 'optimal'], [226, 50, 'moderate'], [225, 51, 'moderate'],
    [300, 80, 'moderate'], [301, 80, 'caution'], [0, 81, 'caution'],
  ] as const)('classifies active %i and bedtime %i', (active, projected, expected) => {
    expect(CaffeineDecayModel.status(active, projected, 300)).toBe(expected);
  });

  it('projects at bedtime and emits exactly seven two-hour points', () => {
    const result = CaffeineDecayModel.summarize([intake(200)], now, '22:00', 300);
    expect(result.projectedAtBedtimeMg).toBe(50);
    expect(result.decayCurve.map(p => p.hourOffset)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(result.decayCurve.map(p => p.label)).toEqual(['Now', '+2h', '+4h', '+6h', '+8h', '+10h', '+12h']);
    expect(result.decayCurve.map(p => p.mg)).toEqual([200, 152, 115, 87, 66, 50, 38]);
  });

  it('uses the next occurrence of bedtime after midnight', () => {
    const late = new Date(2026, 11, 7, 23, 30);
    expect(nextBedtime(late, '23:00')).toEqual(new Date(2026, 11, 8, 23));
    expect(nextBedtime(new Date(2026, 11, 7, 22), '01:00')).toEqual(new Date(2026, 11, 8, 1));
  });

  it('recommends a standard coffee cutoff and wraps across midnight', () => {
    expect(CaffeineDecayModel.safeCutoffTime('23:00')).toBe('16:23');
    expect(CaffeineDecayModel.safeCutoffTime('05:00')).toBe('22:23');
    expect(CaffeineDecayModel.safeCutoffTime('23:00', 100, 50)).toBe('18:00');
  });
});

describe('energy rhythm', () => {
  it.each([
    [0, 0, 'optimal', 25, 'Low Battery'],
    [2400, 8, 'optimal', 100, 'Peak Flow'],
    [1200, 4, 'moderate', 54, 'Recharge Soon'],
    [2400, 0, 'optimal', 75, 'Steady Rhythm'],
    [9000, 50, 'caution', 81, 'Peak Flow'],
    [240, 0, 'optimal', 30, 'Recharge Soon'],
    [1440, 0, 'optimal', 55, 'Steady Rhythm'],
    [2400, 8, 'caution', 81, 'Peak Flow'],
    [2352, 8, 'caution', 80, 'Peak Flow'],
    [-10, -1, 'caution', 6, 'Low Battery'],
  ] as const)('scores hydration %i, breaks %i, status %s', (water, breaks, status, score, state) => {
    expect(EnergyScoreCalculator.calculate(water, 2400, breaks, status)).toMatchObject({ score, state });
  });

  it('keeps each component within its bounds', () => {
    expect(EnergyScoreCalculator.calculate(9000, 2400, 100, 'moderate')).toEqual({
      score: 91, state: 'Peak Flow', hydrationPoints: 50, eyeBreakPoints: 25, caffeinePoints: 16,
    });
  });
});

describe('local calendar helpers', () => {
  it('uses half-open day ranges and calendar date keys across year changes', () => {
    const date = new Date(2026, 11, 31, 23, 59);
    expect(dateKey(date)).toBe('2026-12-31');
    expect(dayRange(date)).toEqual([new Date(2026, 11, 31).toISOString(), new Date(2027, 0, 1).toISOString()]);
  });
});
