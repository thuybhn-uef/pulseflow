// Run: node --test src/lib/dashboard.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyLocalPour, fallbackDashboard, snapshotFromDashboard, toMobileDashboard } from "./dashboard.ts";
import { DRINK_FACTORS, PET_CATALOG } from "./hydration.ts";
import type { BackendDashboard, DrinkType, MobileDashboard } from "./types";

function dash(h: Partial<MobileDashboard["hydration"]> = {}, c: Partial<MobileDashboard["companion"]> = {}): MobileDashboard {
  const d = fallbackDashboard();
  return { ...d, hydration: { ...d.hydration, ...h }, companion: { ...d.companion, ...c } };
}

test("fallbackDashboard is a valid starting state", () => {
  const d = fallbackDashboard();
  assert.equal(d.hydration.percent, Math.round((d.hydration.effectiveHydrationMl / d.hydration.goalMl) * 100));
  assert.equal(d.hydration.safetyStatus, "ok");
  assert.equal(d.companion.species, "sea_otter");
  assert.ok(d.companion.unlockedSpecies.includes(d.companion.species));
  assert.deepEqual(d.intakes, []);
  assert.equal(d.weeklyHistory.length, 7);
  assert.equal(d.weeklyHistory.filter((w) => w.isToday).length, 1);
  assert.equal(d.weeklyHistory.at(-1)?.percent, d.hydration.percent);
  assert.notEqual(fallbackDashboard(), fallbackDashboard(), "returns a fresh object each call");
});

test("applyLocalPour adds effective ml with drink factor, raw ml, lastHourMl and recomputes percent", () => {
  const next = applyLocalPour(dash(), "ca_phe_sua_da", 200);
  assert.equal(next.hydration.rawVolumeMl, 420);
  assert.equal(next.hydration.effectiveHydrationMl, 220 + 170);
  assert.equal(next.hydration.lastHourMl, 420);
  assert.equal(next.hydration.percent, Math.round((390 / 2200) * 100));
  assert.equal(next.hydration.safetyStatus, "ok");
});

test("applyLocalPour treats missing lastHourMl as 0 and guards goal 0", () => {
  assert.equal(applyLocalPour(dash({ lastHourMl: undefined }), "water", 300).hydration.lastHourMl, 300);
  const zero = applyLocalPour(dash({ goalMl: 0, effectiveHydrationMl: 0 }), "water", 1);
  assert.equal(zero.hydration.percent, 100);
});

test("applyLocalPour recomputes safety status", () => {
  assert.equal(applyLocalPour(dash({ lastHourMl: 800 }), "water", 201).hydration.safetyStatus, "pacing_fast");
  assert.equal(applyLocalPour(dash({ lastHourMl: 800 }), "water", 200).hydration.safetyStatus, "ok");
  // goal 2200 -> caution at max(3500, 3300) = 3500 raw
  assert.equal(applyLocalPour(dash({ rawVolumeMl: 3300, lastHourMl: 0 }), "water", 200).hydration.safetyStatus, "overhydration_caution");
  // goal 3000 -> caution at max(3500, 4500) = 4500 raw
  const big = dash({ goalMl: 3000, rawVolumeMl: 4000, lastHourMl: 0 });
  assert.equal(applyLocalPour(big, "water", 499).hydration.safetyStatus, "ok");
  assert.equal(applyLocalPour(big, "water", 500).hydration.safetyStatus, "overhydration_caution");
});

test("applyLocalPour prepends intake with label/caffeine for water, coffee and electrolyte", () => {
  const next = applyLocalPour(applyLocalPour(dash(), "water", 250), "ca_phe_sua_da", 200);
  assert.equal(next.intakes.length, 2);
  const [coffee, water] = next.intakes;
  assert.equal(coffee.drinkType, "ca_phe_sua_da");
  assert.equal(coffee.label, "Cà phê sữa đá");
  assert.equal(coffee.caffeineMg, 150);
  assert.equal(coffee.sugarG, 24);
  assert.equal(coffee.volumeMl, 200);
  assert.equal(coffee.effectiveHydrationMl, 170);
  assert.match(coffee.id, /^local-\d+$/);
  assert.ok(!Number.isNaN(Date.parse(coffee.consumedAt)));
  assert.equal(water.label, "Nước lọc");
  assert.equal(water.caffeineMg, 0);
  assert.equal(applyLocalPour(dash(), "electrolyte", 350).intakes[0].label, "Điện giải");
});

test(
  "applyLocalPour labels and caffeine follow DRINK_FACTORS for every drink",
  () => {
    for (const type of Object.keys(DRINK_FACTORS) as DrinkType[]) {
      const meta = DRINK_FACTORS[type];
      const intake = applyLocalPour(dash(), type, meta.defaultMl).intakes[0];
      assert.equal(intake.label, meta.labelVi, `label for ${type}`);
      assert.equal(intake.caffeineMg, meta.caffeineMg, `caffeine for ${type}`);
    }
  },
);

test("applyLocalPour does not mutate the input", () => {
  const d = dash();
  const before = structuredClone(d);
  const next = applyLocalPour(d, "water", 500);
  assert.deepEqual(d, before);
  assert.notEqual(next.hydration, d.hydration);
  assert.notEqual(next.intakes, d.intakes);
});

test("snapshotFromDashboard clamps percent 0..100 and rounds numbers", () => {
  const base = dash({ percent: 140.6, effectiveHydrationMl: 3100.4, goalMl: 2200.6 });
  const over = snapshotFromDashboard({ ...base, caffeine: { ...base.caffeine, activeMgNow: 74.5 } });
  assert.equal(over.percent, 100);
  assert.equal(over.effectiveMl, 3100);
  assert.equal(over.goalMl, 2201);
  assert.equal(over.caffeineMg, 75);
  assert.equal(snapshotFromDashboard(dash({ percent: -5 })).percent, 0);
  assert.equal(snapshotFromDashboard(dash({ percent: 42.5 })).percent, 43);
  const s = snapshotFromDashboard(dash());
  assert.equal(s.streakDays, 1);
  assert.equal(s.nextSipMin, 35);
  assert.ok(!Number.isNaN(Date.parse(s.updatedAtIso)));
});

test("snapshotFromDashboard uses mate name only when the active species is paired", () => {
  assert.equal(snapshotFromDashboard(dash({}, { pairedSpecies: [] })).mateName, null);
  assert.equal(snapshotFromDashboard(dash({}, { pairedSpecies: ["sea_otter"] })).mateName, "Mây");
  assert.equal(snapshotFromDashboard(dash({}, { species: "seal", pairedSpecies: ["sea_otter"] })).mateName, null);
  assert.equal(snapshotFromDashboard(dash({}, { species: "seal", pairedSpecies: ["seal"] })).mateName, "Kem"); // API_CONTRACT §8.1
});

test("snapshotFromDashboard keeps given safetyStatus, else falls back to evaluateSafety", () => {
  assert.equal(snapshotFromDashboard(dash({ safetyStatus: "pacing_fast" })).safetyStatus, "pacing_fast");
  assert.equal(snapshotFromDashboard(dash({ safetyStatus: undefined, lastHourMl: 1001 })).safetyStatus, "pacing_fast");
  assert.equal(snapshotFromDashboard(dash({ safetyStatus: undefined, lastHourMl: undefined, rawVolumeMl: 4500 })).safetyStatus, "overhydration_high");
  assert.equal(snapshotFromDashboard(dash({ safetyStatus: undefined, lastHourMl: undefined })).safetyStatus, "ok");
});

test("snapshotFromDashboard petName follows species", () => {
  for (const pet of PET_CATALOG) {
    assert.equal(snapshotFromDashboard(dash({}, { species: pet.species })).petName, pet.name);
  }
});

/** Shaped like a real `GET /bff/v1/dashboard` payload (backend/src/bff/schemas/responses.ts), trimmed to what the phone reads. */
const backend: BackendDashboard = {
  hydration: { rawVolumeMl: 1250, effectiveHydrationMl: 1190, goalMl: 2200, percent: 54, safety: { lastHourVolumeMl: 1100, status: "pacing_fast" } },
  caffeine: { totalLoggedMg: 150, activeCaffeineMg: 120, limitMg: 300, projectedAtBedtimeMg: 40 },
  weeklyStreak: [
    { dayLabel: "Mon", hydrationPct: 80, isToday: false },
    { dayLabel: "Sun", hydrationPct: 54, isToday: true },
  ],
  recentIntakes: [
    { id: "i1", drinkType: "espresso", label: "Espresso", volumeMl: 60, effectiveHydrationMl: 48, caffeineMg: 125, sugarG: 0, loggedAt: "2026-12-11T02:30:00.000Z" },
  ],
  settings: { wakeTime: "06:45", sleepTime: "00:30" },
  companion: { species: "penguin", activeHabitat: "onsen_bamboo", shells: 42, unlockedSpecies: ["sea_otter", "penguin"], pairedSpecies: ["penguin"] },
  progression: { checkedInToday: true, checkinDayInCycle: 3, currentStreak: 9, level: 4, xpInCurrentLevel: 12 },
};

test("toMobileDashboard maps the BFF payload onto the phone's field names", () => {
  const m = toMobileDashboard(backend);
  assert.equal(m.hydration.lastHourMl, 1100);
  assert.equal(m.hydration.safetyStatus, "pacing_fast");
  assert.equal(m.hydration.percent, 54);
  assert.deepEqual(m.caffeine, { activeMgNow: 120, bedtimeMg: 40, dailyMg: 150, dailyLimitMg: 300 });
  assert.equal(m.intakes[0].consumedAt, "2026-12-11T02:30:00.000Z");
  assert.ok(!("loggedAt" in m.intakes[0]));
  assert.deepEqual(m.weeklyHistory, [{ dayLabel: "T2", percent: 80, isToday: false }, { dayLabel: "CN", percent: 54, isToday: true }]);
  assert.deepEqual(m.settings, { wakeTime: "06:45", sleepTime: "00:30" });
  assert.equal(m.companion.species, "penguin");
  assert.deepEqual(m.progression, { level: 4, xp: 12, streakDays: 9, checkedInToday: true, checkinDayInCycle: 3 });
  // The mapped result drives the Live Activity without NaN.
  const snap = snapshotFromDashboard(m);
  assert.equal(snap.caffeineMg, 120);
  assert.equal(snap.mateName, "Bi");
});
