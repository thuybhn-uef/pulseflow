import { describe, expect, it } from 'vitest';
import { DRINK_CATALOG, getDrink } from '../../../backend/src/domain/entities/drink-catalog.js';
import { DomainValidationError } from '../../../backend/src/domain/entities/models.js';
import { SugarCalculator } from '../../../backend/src/domain/services/sugar-calculator.js';
import { OttiCompanion } from '../../../backend/src/domain/services/otti-companion.js';

describe('V3 sugar estimates', () => {
  it('adds the exact sugar defaults/ranges for all twelve V2 drinks', () => {
    expect(DRINK_CATALOG.map(d => [d.type, d.defaultSugarG, d.sugarRangeG])).toEqual([
      ['water', 0, [0, 0]], ['electrolyte', 8, [0, 14]], ['coconut_water', 12, [8, 16]],
      ['herbal_tea', 0, [0, 0]], ['iced_tea_vn', 0, [0, 0]], ['green_tea', 0, [0, 0]],
      ['matcha', 14, [6, 22]], ['milk_tea', 36, [22, 48]], ['ca_phe_sua_da', 24, [16, 32]],
      ['bac_xiu', 28, [20, 38]], ['espresso', 0, [0, 0]], ['cold_brew', 0, [0, 0]],
    ]);
    expect(DRINK_CATALOG.every(d => Object.isFrozen(d.sugarRangeG))).toBe(true);
    for (const drink of DRINK_CATALOG) {
      expect(SugarCalculator.estimate(drink.defaultVolumeMl, drink)).toBe(drink.defaultSugarG);
      expect(SugarCalculator.estimate(drink.defaultVolumeMl * 2, drink)).toBe(drink.defaultSugarG * 2);
    }
  });

  it('scales and rounds per serving, respecting explicit zero and fractional overrides', () => {
    expect(SugarCalculator.estimate(250, getDrink('milk_tea'))).toBe(23);
    expect(SugarCalculator.estimate(250, getDrink('milk_tea'), 0)).toBe(0);
    expect(SugarCalculator.estimate(250, getDrink('water'), 12.5)).toBe(12.5);
    expect(SugarCalculator.estimate(250, getDrink('water'), 150)).toBe(150);
  });

  it.each([-1, 150.1, NaN, Infinity])('rejects invalid custom sugar %s', custom => {
    expect(() => SugarCalculator.estimate(250, getDrink('water'), custom)).toThrow(DomainValidationError);
  });

  it.each([[0, 'low'], [18, 'low'], [18.5, 'moderate'], [19, 'moderate'], [36, 'moderate'], [36.1, 'crash_risk'], [150, 'crash_risk']])
    ('classifies %s grams as %s with a 36g reference', (sugar, status) => {
      expect(SugarCalculator.summarize([{ sugarG: Number(sugar) }])).toEqual({ totalSugarG: sugar, limitG: 36, status });
    });

  it('sums only the records supplied, without changing them', () => {
    const records = Object.freeze([Object.freeze({ sugarG: 12 }), Object.freeze({ sugarG: 28 })]);
    expect(SugarCalculator.summarize(records)).toEqual({ totalSugarG: 40, limitG: 36, status: 'crash_risk' });
    expect(SugarCalculator.summarize([])).toEqual({ totalSugarG: 0, limitG: 36, status: 'low' });
  });
});

describe('V3 Otti rewards', () => {
  it('awards 15 shells per focus/task completion with independent daily caps', () => {
    let state = OttiCompanion.initial();
    for (let i = 0; i < 8; i++) {
      const focus = OttiCompanion.reward(state, '2026-12-07', 'focus');
      expect(focus.shellsEarned).toBe(i < 6 ? 15 : 0);
      const task = OttiCompanion.reward(focus.state, '2026-12-07', 'task');
      expect(task.shellsEarned).toBe(i < 3 ? 15 : 0);
      state = task.state;
    }
    expect(state).toMatchObject({ shells: 155, totalEarnedShells: 135,
      dailyRewards: { '2026-12-07': { focus: 90, task: 45, drink: 0, eyeBreak: 0 } } });
    expect(OttiCompanion.reward(state, '2026-12-07', 'drink').shellsEarned).toBe(5);
    expect(OttiCompanion.reward(state, '2026-12-07', 'eyeBreak').shellsEarned).toBe(10);
    expect(OttiCompanion.reward(state, '2026-12-08', 'focus').shellsEarned).toBe(15);
    expect(OttiCompanion.reward(state, '2026-12-08', 'task').shellsEarned).toBe(15);
  });

  it('accepts V2 cap history and returns a new state without mutating it', () => {
    const state = { ...OttiCompanion.initial(), dailyRewards: { '2026-12-07': { drink: 40, eyeBreak: 80 } } };
    const snapshot = structuredClone(state);
    const result = OttiCompanion.reward(state, '2026-12-07', 'focus');
    expect(result.shellsEarned).toBe(15);
    expect(result.state.dailyRewards['2026-12-07']).toEqual({ drink: 40, eyeBreak: 80, focus: 15, task: 0 });
    expect(state).toEqual(snapshot);
  });
});
