// Run: node --test src/lib/hydration.edge.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { effectiveHydration, evaluateSafety, isDryBeachMode, petDisplayName, waterFillFraction } from "./hydration.ts";
import type { CompanionSpecies, DrinkType } from "./types";

test("unknown drink type falls back to the water factor", () => {
  assert.equal(effectiveHydration("kombucha" as DrinkType, 333), 333);
});

test("effectiveHydration rounds to the nearest ml", () => {
  assert.equal(effectiveHydration("electrolyte", 10), 11); // 10.5 -> 11
  assert.equal(effectiveHydration("ca_phe_sua_da", 1), 1); // 0.85 -> 1
  assert.equal(effectiveHydration("matcha", 5), 5); // 4.5 -> 5
  assert.equal(effectiveHydration("espresso", 60), 48);
  assert.equal(effectiveHydration("water", 0), 0);
});

test("pacing_fast triggers strictly above 1000 ml in the last hour", () => {
  assert.equal(evaluateSafety(1000, 1000, 2200), "ok");
  assert.equal(evaluateSafety(1001, 1001, 2200), "pacing_fast");
});

test("daily thresholds use floors for small goals and scale with large goals", () => {
  // small goal: floors 3500 / 4500
  assert.equal(evaluateSafety(3499, 0, 1000), "ok");
  assert.equal(evaluateSafety(3500, 0, 1000), "overhydration_caution");
  assert.equal(evaluateSafety(4499, 0, 1000), "overhydration_caution");
  assert.equal(evaluateSafety(4500, 0, 1000), "overhydration_high");
  // goal 4000: caution 6000, high 7200
  assert.equal(evaluateSafety(5999, 0, 4000), "ok");
  assert.equal(evaluateSafety(6000, 0, 4000), "overhydration_caution");
  assert.equal(evaluateSafety(7199, 0, 4000), "overhydration_caution");
  assert.equal(evaluateSafety(7200, 0, 4000), "overhydration_high");
  // goal multiples are rounded: 3333 * 1.5 = 4999.5 -> 5000
  assert.equal(evaluateSafety(4999, 0, 3333), "ok");
  assert.equal(evaluateSafety(5000, 0, 3333), "overhydration_caution");
});

test("daily overhydration outranks pacing_fast", () => {
  assert.equal(evaluateSafety(3500, 2000, 2200), "overhydration_caution");
  assert.equal(evaluateSafety(4500, 2000, 2200), "overhydration_high");
});

test("waterFillFraction clamps negatives to the dry edge", () => {
  assert.ok(Math.abs(waterFillFraction(-50) - 0.05) < 1e-9);
  assert.ok(Math.abs(waterFillFraction(50) - 0.465) < 1e-9);
});

test("dry beach mode switches exactly at 20%", () => {
  assert.equal(isDryBeachMode(19.99), true);
  assert.equal(isDryBeachMode(20), false);
  assert.equal(isDryBeachMode(-1), true);
});

test("petDisplayName covers every species and falls back to Otti", () => {
  const expected: Record<CompanionSpecies, string> = { sea_otter: "Otti", axolotl: "Loti", seal: "Mochi", penguin: "Pino", capybara: "Capi" };
  for (const [species, name] of Object.entries(expected)) assert.equal(petDisplayName(species as CompanionSpecies), name);
  assert.equal(petDisplayName("dragon" as CompanionSpecies), "Otti");
});
