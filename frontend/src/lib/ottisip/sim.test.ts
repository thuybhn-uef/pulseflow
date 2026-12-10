// Run: node --test src/lib/ottisip/sim.test.ts   (Node ≥ 22.6 strips the types natively)
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error -- Node's ESM loader needs the .ts extension; the app's tsconfig doesn't allow it.
import { initialSim, litres, safetyOf, seedFromLive, simulate, viewOf } from "./sim.ts";
import type { SimState } from "./sim";

const drink = (s: SimState, d: "water" | "coffee" | "electrolyte", n = 1) => {
  for (let i = 0; i < n; i++) s = simulate(s, { type: "drink", drink: d });
  return s;
};

test("three waters = 750 ml, 30% of a 2,500 ml goal", () => {
  const v = viewOf(drink(initialSim(2500), "water", 3));
  assert.equal(v.rawMl, 750);
  assert.equal(v.effectiveMl, 750);
  assert.equal(v.pct, 30);
  assert.equal(v.gulpKey, 3);
});

test("coffee hydrates at 0.85 and adds 150 mg; electrolyte at 1.05", () => {
  const s = drink(drink(initialSim(), "coffee"), "electrolyte");
  assert.equal(s.effectiveMl, 170 + 368);
  assert.equal(s.caffeineMg, 150);
  assert.equal(s.rawMl, 550);
});

test("more than 1,000 ml within the hour → pacing_fast; 1,000 exactly is still ok", () => {
  assert.equal(safetyOf(drink(initialSim(), "water", 4)), "ok");
  const fast = viewOf(drink(initialSim(), "water", 5));
  assert.equal(fast.safety, "pacing_fast");
  assert.equal(fast.caution, true);
  assert.equal(fast.accent, "#F59E0B");
});

test("daily tiers follow contract §10.1 (goal 2,000 → caution 3,500, high 4,500)", () => {
  const base = { ...initialSim(2000), lastHourMl: 0 };
  assert.equal(safetyOf({ ...base, rawMl: 3499 }), "ok");
  assert.equal(safetyOf({ ...base, rawMl: 3500 }), "overhydration_caution");
  assert.equal(safetyOf({ ...base, rawMl: 4500 }), "overhydration_high");
  // a big goal raises the thresholds: 4,000 → caution 6,000
  assert.equal(safetyOf({ ...initialSim(4000), rawMl: 5000 }), "ok");
});

test("display percent caps at 100 while the raw percent keeps counting", () => {
  const v = viewOf(drink(initialSim(1000), "water", 6));
  assert.equal(v.pct, 150);
  assert.equal(v.shownPct, 100);
});

test("reset zeroes the day but keeps pet, pair and goal", () => {
  let s = simulate(drink(initialSim(2200), "coffee", 2), { type: "species", species: "seal" });
  s = simulate(simulate(s, { type: "pair", on: true }), { type: "reset" });
  assert.deepEqual([s.rawMl, s.effectiveMl, s.caffeineMg, s.lastHourMl], [0, 0, 0, 0]);
  assert.equal(s.species, "seal");
  assert.equal(s.paired, true);
  assert.equal(s.goalMl, 2200);
});

test("seedFromLive reads the snapshot and counts the trailing streak", () => {
  const live = {
    dynamicIsland: {
      expanded: { goalMl: 2400, effectiveHydrationMl: 1200, activeCaffeineMg: 80, nextDrinkReminderMin: 12, weeklyCompletedDays: [true, false, true, true, true] },
    },
  } as unknown as Parameters<typeof seedFromLive>[0];
  const s = seedFromLive(live, { species: "penguin", pairedSpecies: ["penguin"] });
  assert.equal(viewOf(s).pct, 50);
  assert.equal(s.streakDays, 3);
  assert.equal(s.species, "penguin");
  assert.equal(s.paired, true);
  assert.equal(s.nextSipMin, 12);
  assert.equal(litres(1650), "1.7");
});

test("stairs climbs in monotonic eased steps that pause between pulls", async () => {
  // @ts-expect-error -- Node's ESM loader needs the .ts extension.
  const { stairs } = await import("./swim-math.ts");
  assert.equal(stairs(0, 4), 0);
  assert.equal(stairs(1, 4), 1);
  assert.equal(stairs(0.5, 4), 0.5);
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const v = stairs(i / 100, 4);
    assert.ok(v >= prev - 1e-9);
    prev = v;
  }
  // near each step boundary the motion nearly stops (a pause), mid-step it moves fast
  assert.ok(stairs(0.255, 4) - stairs(0.245, 4) < stairs(0.13, 4) - stairs(0.12, 4));
});

test("Otti's lines escalate with pace and rotate instead of repeating", async () => {
  // @ts-expect-error -- Node's ESM loader needs the .ts extension.
  const { ottiLine, tierOf } = await import("./ottiLines.ts");
  const base = { pct: 50, effectiveMl: 1100, goalMl: 2200, lastHourMl: 0, status: "ok" as const };
  assert.equal(tierOf({ ...base, lastHourMl: 500 }), "steady"); // 2 glasses in an hour is fine
  assert.equal(tierOf({ ...base, lastHourMl: 1250, status: "pacing_fast" }), "fast");
  assert.equal(tierOf({ ...base, lastHourMl: 1750, status: "pacing_fast" }), "fastHard");
  assert.equal(tierOf({ ...base, status: "overhydration_high" }), "over"); // safety beats everything
  assert.equal(tierOf({ ...base, pct: 10 }), "dry");
  assert.equal(tierOf({ ...base, pct: 100 }), "goal");
  const fast = { ...base, lastHourMl: 1250, status: "pacing_fast" as const };
  const seen = new Set([0, 1, 2, 3, 4].map((s) => ottiLine(fast, "vi", s)));
  assert.ok(seen.size >= 4, "several different sentences");
  assert.match(ottiLine({ ...base, lastHourMl: 500 }, "vi", 0)!, /2 ly/);
});
