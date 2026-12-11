// Run: node --test src/lib/reminders.edge.test.ts
// Edge cases for the hydration-reminder planner, asserted against the product spec (not the implementation).
// DST is not covered: it can't be made deterministic in Node without controlling TZ.
import assert from "node:assert/strict";
import { test } from "node:test";
import { planReminders, reminderLine, withCopy, type ReminderInput, type ReminderPet } from "./reminders.ts";

const MIN = 60_000;
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const hm = (x: Date) => `${x.getDate()} ${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;
const onDay = (out: Date[], d: number) => out.filter((x) => x.getDate() === d);

const base: ReminderInput = {
  now: at(11, 9, 0),
  wakeTime: "07:30",
  sleepTime: "23:00",
  lastDrinkAt: at(11, 8, 30),
  effectiveMl: 500,
  goalMl: 2200,
  safetyStatus: "ok",
  lastHourMl: 250,
};

/** Spec window for the day starting on Dec `d`: wake+30 … bed−60, bed at/before wake = after midnight. */
function specWindow(d: number, wake: string, bed: string) {
  const [wh, wm] = wake.split(":").map(Number);
  const [bh, bm] = bed.split(":").map(Number);
  const w = at(d, wh, wm);
  const b = at(d, bh, bm);
  if (b.getTime() <= w.getTime()) b.setDate(b.getDate() + 1);
  return { start: w.getTime() + 30 * MIN, end: b.getTime() - 60 * MIN };
}
const inSomeWindow = (x: Date, wake: string, bed: string) =>
  [9, 10, 11, 12, 13].some((d) => {
    const w = specWindow(d, wake, bed);
    return x.getTime() >= w.start && x.getTime() <= w.end;
  });

/** Spec invariants every plan must satisfy. */
function assertInvariants(input: ReminderInput, out: Date[], label: string) {
  for (let i = 0; i < out.length; i++) {
    const x = out[i];
    assert.ok(x.getTime() > input.now.getTime(), `${label}: ${hm(x)} not in the future`);
    assert.ok(inSomeWindow(x, input.wakeTime, input.sleepTime), `${label}: ${hm(x)} outside awake window`);
    if (input.lastDrinkAt) assert.ok(x.getTime() - input.lastDrinkAt.getTime() >= 45 * MIN, `${label}: ${hm(x)} within 45 min of drink`);
    if (i > 0) assert.ok(x.getTime() > out[i - 1].getTime(), `${label}: not strictly increasing at ${hm(x)}`);
  }
}

test("no drink logged at all: first reminder is soon, inside the window, rest of today planned", () => {
  const input = { ...base, lastDrinkAt: null };
  const out = planReminders(input);
  assertInvariants(input, out, "null drink");
  const today = onDay(out, 11);
  assert.ok(today.length > 0);
  assert.ok(today[0].getTime() - input.now.getTime() <= 120 * MIN, `first today ${hm(today[0])}`);
});

test("no drink logged, now before wake: today starts at wake+30", () => {
  const input = { ...base, now: at(11, 6, 0), lastDrinkAt: null };
  const out = planReminders(input);
  assertInvariants(input, out, "pre-wake");
  assert.equal(hm(out[0]), "11 08:00");
});

test("lastDrinkAt yesterday does not block today", () => {
  const input = { ...base, lastDrinkAt: at(10, 21, 0) };
  const out = planReminders(input);
  assertInvariants(input, out, "drink yesterday");
  const today = onDay(out, 11);
  assert.ok(today.length > 0);
  assert.ok(today[0].getTime() - input.now.getTime() <= 120 * MIN, `first today ${hm(today[0])}`);
});

test("lastDrinkAt slightly in the future (clock skew) still respects the 45 min gap", () => {
  const input = { ...base, lastDrinkAt: at(11, 9, 10) };
  const out = planReminders(input);
  assertInvariants(input, out, "skew");
  assert.ok(out.length > 0);
});

test("goalMl 0 (unset) never crashes and still returns valid times", () => {
  const input = { ...base, goalMl: 0, effectiveMl: 0 };
  const out = planReminders(input);
  assertInvariants(input, out, "goal 0");
  assert.ok(onDay(out, 12).length > 0);
});

test("effectiveMl just below goal keeps today; at goal stops today", () => {
  assert.ok(onDay(planReminders({ ...base, effectiveMl: 2199 }), 11).length > 0);
  assert.equal(onDay(planReminders({ ...base, effectiveMl: 2200 }), 11).length, 0);
  assert.equal(onDay(planReminders({ ...base, effectiveMl: 5000 }), 11).length, 0);
});

test("lastHourMl exactly 1000 is not pacing; 1001 pauses ≥ 60 min", () => {
  const p = { ...base, now: at(11, 10, 0), lastDrinkAt: null };
  const at1000 = planReminders({ ...p, lastHourMl: 1000 });
  assert.ok(at1000[0].getTime() < at(11, 11, 0).getTime(), `1000 ml first ${hm(at1000[0])}`);
  const at1001 = planReminders({ ...p, lastHourMl: 1001 });
  assert.ok(at1001[0].getTime() >= at(11, 11, 0).getTime(), `1001 ml first ${hm(at1001[0])}`);
  assertInvariants({ ...p, lastHourMl: 1001 }, at1001, "1001");
});

test("pacing_fast with no drink logged still pauses ≥ 60 min", () => {
  const input = { ...base, now: at(11, 10, 0), lastDrinkAt: null, safetyStatus: "pacing_fast" as const };
  const out = planReminders(input);
  assert.ok(out[0].getTime() >= at(11, 11, 0).getTime(), hm(out[0]));
  assert.ok(onDay(out, 11).length > 0, "resumes later today");
});

test("now exactly at window start / end", () => {
  const atStart = { ...base, now: at(11, 8, 0), lastDrinkAt: null };
  const s = planReminders(atStart);
  assertInvariants(atStart, s, "at start");
  assert.ok(onDay(s, 11).length > 0);

  const atEnd = { ...base, now: at(11, 22, 0), lastDrinkAt: null };
  const e = planReminders(atEnd);
  assertInvariants(atEnd, e, "at end");
  assert.equal(onDay(e, 11).length, 0);
  assert.equal(hm(e[0]), "12 08:00");
});

test("between bed and midnight: nothing tonight, tomorrow from wake+30", () => {
  const input = { ...base, now: at(11, 23, 30), lastDrinkAt: null };
  const out = planReminders(input);
  assertInvariants(input, out, "after bed");
  assert.equal(hm(out[0]), "12 08:00");
});

test("very short awake window (wake 22:00, bed 23:00) yields no slots", () => {
  const input = { ...base, wakeTime: "22:00", sleepTime: "23:00", now: at(11, 9, 0), lastDrinkAt: null };
  assert.deepEqual(planReminders(input), []);
});

test("late night after midnight (now 00:30, bed 01:00): nothing until wake+30", () => {
  const input = { ...base, sleepTime: "01:00", now: at(12, 0, 30), lastDrinkAt: at(11, 23, 0) };
  const out = planReminders(input);
  assertInvariants(input, out, "00:30");
  assert.equal(hm(out[0]), "12 08:00");
});

test("wake == bed or malformed HH:mm falls back to 07:30–23:00 (never a 24 h window with night pings)", () => {
  for (const patch of [{ sleepTime: "07:30" }, { wakeTime: "7h30" }, { sleepTime: "25:00" }, { wakeTime: "" }]) {
    const out = planReminders({ ...base, ...patch, now: at(11, 22, 30), lastDrinkAt: null });
    assert.equal(hm(out[0]), "12 08:00", JSON.stringify(patch));
    assert.ok(out.every((d: Date) => d.getHours() >= 8 && d.getHours() < 23), JSON.stringify(patch));
  }
});

test("unparseable lastDrinkAt is ignored instead of wiping the plan", () => {
  const bad = planReminders({ ...base, lastDrinkAt: new Date("not a date") }).map(hm);
  assert.deepEqual(bad, planReminders({ ...base, lastDrinkAt: null }).map(hm));
  assert.ok(bad.length > 0);
});

test("a lastDrinkAt far in the future counts as 'just now', tomorrow survives", () => {
  const out = planReminders({ ...base, lastDrinkAt: at(13, 9, 0) });
  assert.deepEqual(out.map(hm), planReminders({ ...base, lastDrinkAt: base.now }).map(hm));
  assert.ok(onDay(out, 12).length > 0);
});

test("tomorrow always starts at wake+30 regardless of today's state", () => {
  const patches: Partial<ReminderInput>[] = [
    {},
    { lastDrinkAt: null },
    { effectiveMl: 9999 },
    { safetyStatus: "overhydration_high" },
    { safetyStatus: "pacing_fast" },
    { lastHourMl: 1500 },
    { now: at(11, 23, 59) },
    { wakeTime: "06:15", sleepTime: "22:00" },
  ];
  for (const patch of patches) {
    const input = { ...base, ...patch };
    const [wh, wm] = input.wakeTime.split(":").map(Number);
    const tomorrow = onDay(planReminders(input), 12);
    assert.equal(tomorrow[0]?.getTime(), at(12, wh, wm + 30).getTime(), JSON.stringify(patch));
  }
});

test("within a day reminders are strictly increasing and spaced 90–120 min", () => {
  const cases: Partial<ReminderInput>[] = [{}, { lastDrinkAt: null }, { now: at(11, 6, 0), lastDrinkAt: null }, { sleepTime: "01:00" }, { wakeTime: "05:00", sleepTime: "21:30" }];
  for (const patch of cases) {
    const input = { ...base, ...patch };
    const out = planReminders(input);
    assertInvariants(input, out, JSON.stringify(patch));
    for (let i = 1; i < out.length; i++) {
      const sameWindow = [10, 11, 12].some((d) => {
        const w = specWindow(d, input.wakeTime, input.sleepTime);
        return [out[i - 1], out[i]].every((x) => x.getTime() >= w.start && x.getTime() <= w.end);
      });
      if (!sameWindow) continue;
      const gap = (out[i].getTime() - out[i - 1].getTime()) / MIN;
      assert.ok(gap >= 90 && gap <= 120, `${JSON.stringify(patch)}: gap ${gap} before ${hm(out[i])}`);
    }
  }
});

const PETS: Array<ReminderPet & { title: string }> = [
  { name: "Otti", species: "sea_otter", title: "Otti 🦦" },
  { name: "Axo", species: "axolotl", title: "Axo 🦎" },
  { name: "Sealy", species: "seal", title: "Sealy 🦭" },
  { name: "Pino", species: "penguin", title: "Pino 🐧" },
  { name: "Capi", species: "capybara", title: "Capi" },
];

test("all 5 species × 2 locales produce valid copy", () => {
  for (const pet of PETS) {
    for (const locale of ["vi", "en"] as const) {
      const label = `${pet.species}/${locale}`;
      const out = withCopy(planReminders({ ...base, lastDrinkAt: null }), locale, base.wakeTime, pet);
      assert.ok(out.length > 0, label);
      for (const r of out) {
        assert.equal(r.title, pet.title, label);
        assert.ok(r.body.length > 0, label);
        assert.ok(!/\{name\}|\{emoji\}/.test(r.body), `${label}: placeholder in "${r.body}"`);
        assert.equal(r.body, r.body.replace(/\s+$/, ""), `${label}: trailing whitespace`);
        assert.equal(r.title, r.title.trim(), `${label}: title whitespace`);
      }
      assert.ok(out.some((r) => r.body.includes(pet.name)), `${label}: never speaks as ${pet.name}`);
      // reminderLine direct, across many slots and dates
      for (let slot = 0; slot < 12; slot++) {
        for (const d of [1, 15, 31]) {
          const r = reminderLine(locale, at(d, 10), slot, pet);
          assert.equal(r.title, pet.title);
          assert.ok(!/\{name\}|\{emoji\}|\s$/.test(r.body), `${label} slot ${slot}: "${r.body}"`);
        }
      }
    }
  }
});

test("first awake slot of a day uses a morning line (pre-wake plan, both locales)", () => {
  const input = { ...base, now: at(11, 6, 0), lastDrinkAt: null };
  for (const [locale, re] of [["vi", /sáng|dậy/i], ["en", /morning|awake/i]] as const) {
    const out = withCopy(planReminders(input), locale, input.wakeTime, PETS[0]);
    for (const d of [11, 12]) {
      const first = out.find((r) => r.at.getDate() === d)!;
      assert.equal(hm(first.at), `${d} 08:00`);
      assert.match(first.body, re, `${locale} day ${d}`);
    }
  }
});

function assertNoNeighbourRepeats(cases: Partial<ReminderInput>[]) {
  for (const patch of cases) {
    for (const locale of ["vi", "en"] as const) {
      const input = { ...base, ...patch };
      const out = withCopy(planReminders(input), locale, input.wakeTime, PETS[1]);
      for (let i = 1; i < out.length; i++) {
        assert.notEqual(out[i].body, out[i - 1].body, `${locale} ${JSON.stringify(patch)} at ${hm(out[i].at)}`);
      }
    }
  }
}

test("neighbouring reminders never repeat (same-day windows)", () => {
  assertNoNeighbourRepeats([
    { lastDrinkAt: null },
    { now: at(11, 6, 0), lastDrinkAt: null },
    { sleepTime: "03:30", wakeTime: "06:00", now: at(11, 5, 0), lastDrinkAt: null },
    { wakeTime: "05:00", sleepTime: "23:59", now: at(11, 4, 0), lastDrinkAt: null },
  ]);
});

test(
  "neighbouring reminders never repeat across midnight with a past-midnight bedtime",
  () => {
    assertNoNeighbourRepeats([{ sleepTime: "02:00", lastDrinkAt: null }]);
  },
);
