// Run: node --test src/lib/hydration.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error -- Node ESM test runner requires explicit .ts extension
import { effectiveHydration, evaluateSafety, isDryBeachMode, waterFillFraction } from "./hydration.ts";

test("effective hydration weights drinks according to API contract", () => {
  assert.equal(effectiveHydration("water", 250), 250);
  assert.equal(effectiveHydration("electrolyte", 350), 368);
  assert.equal(effectiveHydration("ca_phe_sua_da", 200), 170);
  assert.equal(effectiveHydration("milk_tea", 400), 340);
});

test("hydration safety guardrails enforce hourly and daily ceilings", () => {
  assert.equal(evaluateSafety(1000, 1000, 2200), "ok");
  assert.equal(evaluateSafety(1250, 1250, 2200), "pacing_fast");
  assert.equal(evaluateSafety(3500, 250, 2200), "overhydration_caution");
  assert.equal(evaluateSafety(4500, 250, 2200), "overhydration_high");
  assert.equal(evaluateSafety(5000, 250, 4000), "ok");
});

test("fill-from-empty lagoon starts dry below 20% and caps at 88% brim", () => {
  assert.equal(isDryBeachMode(0), true);
  assert.equal(isDryBeachMode(19), true);
  assert.equal(isDryBeachMode(20), false);
  assert.ok(Math.abs(waterFillFraction(0) - 0.05) < 1e-6);
  assert.ok(Math.abs(waterFillFraction(100) - 0.88) < 1e-6);
  assert.ok(Math.abs(waterFillFraction(150) - 0.88) < 1e-6);
});
