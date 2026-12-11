// Run: node --test src/lib/reminders.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error -- Node ESM test runner requires explicit .ts extension
import { planReminders, withCopy, type ReminderInput } from "./reminders.ts";

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const hm = (x: Date) => `${x.getDate()} ${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;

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

test("spaces reminders ~105 min from the last drink and stops an hour before bed", () => {
  const today = planReminders(base).filter((d: Date) => d.getDate() === 11).map(hm);
  assert.deepEqual(today, ["11 10:15", "11 12:00", "11 13:45", "11 15:30", "11 17:15", "11 19:00", "11 20:45"]);
});

test("plans tomorrow from wake + 30 min so reminders work without reopening the app", () => {
  const tomorrow = planReminders(base).filter((d: Date) => d.getDate() === 12).map(hm);
  assert.equal(tomorrow[0], "12 08:00");
  assert.ok(tomorrow.every((s: string) => s <= "12 22:00"));
});

test("never reminds within 45 min of a drink or in the past", () => {
  const out = planReminders({ ...base, now: at(11, 14, 0), lastDrinkAt: at(11, 13, 50) });
  assert.ok(out.every((d: Date) => d.getTime() - at(11, 13, 50).getTime() >= 45 * 60_000));
  assert.ok(out.every((d: Date) => d.getTime() > at(11, 14, 0).getTime()));
});

test("goal reached or overhydration → nothing more today, tomorrow still planned", () => {
  for (const patch of [{ effectiveMl: 2200 }, { safetyStatus: "overhydration_caution" as const }, { safetyStatus: "overhydration_high" as const }]) {
    const out = planReminders({ ...base, ...patch });
    assert.equal(out.filter((d: Date) => d.getDate() === 11).length, 0, JSON.stringify(patch));
    assert.ok(out.some((d: Date) => d.getDate() === 12));
  }
});

test("pacing_fast (>1 L/hour) pauses reminders for at least an hour", () => {
  for (const patch of [{ safetyStatus: "pacing_fast" as const }, { lastHourMl: 1200 }]) {
    const out = planReminders({ ...base, now: at(11, 10, 0), lastDrinkAt: at(11, 9, 0), ...patch });
    assert.ok(out[0].getTime() >= at(11, 11, 0).getTime(), JSON.stringify(patch));
  }
});

test("quiet hours: late at night only tomorrow is planned", () => {
  const out = planReminders({ ...base, now: at(11, 22, 30), lastDrinkAt: at(11, 18, 0) });
  assert.equal(hm(out[0]), "12 08:00");
});

test("after-midnight bedtime keeps the evening window open", () => {
  const out = planReminders({ ...base, sleepTime: "01:00", now: at(11, 22, 0), lastDrinkAt: at(11, 21, 0) });
  assert.equal(hm(out[0]), "11 22:45");
  assert.ok(out.every((d: Date) => !(d.getDate() === 12 && d.getHours() < 8)));
});

test("copy: morning line first, neighbouring reminders never repeat", () => {
  const out = withCopy(planReminders(base), "vi", base.wakeTime, { name: "Otti", species: "sea_otter" });
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].body, out[i - 1].body);
  const morning = out.find((r: { at: Date }) => hm(r.at) === "12 08:00");
  assert.match(morning!.body, /sáng|dậy/i);
});

test("copy speaks as the chosen pet, never as Otti", () => {
  for (const locale of ["vi", "en"] as const) {
    const out = withCopy(planReminders(base), locale, base.wakeTime, { name: "Pino", species: "penguin" });
    assert.ok(out.every((r: { title: string }) => r.title === "Pino 🐧"));
    assert.ok(out.every((r: { body: string }) => !/Otti|\{name\}|\{emoji\}/.test(r.body)), locale);
    assert.ok(out.some((r: { body: string }) => r.body.includes("Pino")));
  }
});

test("Capi has no stand-in emoji (no beaver)", () => {
  const out = withCopy(planReminders(base), "en", base.wakeTime, { name: "Capi", species: "capybara" });
  assert.ok(out.every((r: { title: string; body: string }) => r.title === "Capi" && !r.body.includes("🦫") && r.body === r.body.trim()));
});
