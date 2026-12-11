/**
 * Pure hydration-reminder planner (no React / Expo imports, so `node --test` can load it).
 * Given wake/bed times, last drink, progress and safety, returns the local times to remind at.
 *
 * Rules:
 * - Reminders only inside the awake window: wake + 30 min … bed − 60 min (quiet hours at night).
 * - ~105 min apart (inside the 90–120 min band), never within 45 min of the last logged drink.
 * - Goal reached → nothing more today. Overhydration → nothing more today.
 * - pacing_fast (> 1 L in the last hour) → silent for the next hour, then resume.
 * - Tomorrow is planned from scratch (new day, new goal) so reminders survive the app staying closed.
 */
import type { CompanionSpecies, SafetyStatus } from "./types";

export const REMINDER_INTERVAL_MIN = 105;
export const RECENT_DRINK_MIN = 45;
export const AFTER_WAKE_MIN = 30;
export const BEFORE_BED_MIN = 60;
export const PACING_PAUSE_MIN = 60;
export const DEFAULT_WAKE = "07:30";
export const DEFAULT_SLEEP = "23:00";

export interface ReminderInput {
  now: Date;
  /** "HH:mm" local, from settings (defaults 07:30 / 23:00 per API contract). */
  wakeTime: string;
  sleepTime: string;
  lastDrinkAt: Date | null;
  effectiveMl: number;
  goalMl: number;
  safetyStatus: SafetyStatus;
  lastHourMl: number;
}

const MIN = 60_000;

function atTime(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

/** Awake window for the day that starts on `day`; a bedtime at/before wake time means after midnight. */
function awakeWindow(day: Date, wakeTime: string, sleepTime: string): { start: Date; end: Date } {
  const wake = atTime(day, wakeTime);
  const bed = atTime(day, sleepTime);
  if (bed.getTime() <= wake.getTime()) bed.setDate(bed.getDate() + 1);
  return {
    start: new Date(wake.getTime() + AFTER_WAKE_MIN * MIN),
    end: new Date(bed.getTime() - BEFORE_BED_MIN * MIN),
  };
}

function slots(from: Date, end: Date): Date[] {
  const out: Date[] = [];
  for (let t = from.getTime(); t <= end.getTime(); t += REMINDER_INTERVAL_MIN * MIN) out.push(new Date(t));
  return out;
}

/** The awake window `now` belongs to: yesterday's if we're still before today's wake (late night owls). */
function currentDayStart(input: ReminderInput): Date {
  const today = new Date(input.now);
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const prev = awakeWindow(yesterday, input.wakeTime, input.sleepTime);
  return input.now.getTime() < prev.end.getTime() + BEFORE_BED_MIN * MIN ? yesterday : today;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Untrusted input → safe input: bad "HH:mm" (or wake == bed, a 24 h window) falls back to the
 * contract defaults; an unparseable last drink is ignored; a future one (clock skew) counts as now.
 */
function sanitize(input: ReminderInput): ReminderInput {
  const validTimes = HHMM.test(input.wakeTime) && HHMM.test(input.sleepTime) && input.wakeTime !== input.sleepTime;
  const last = input.lastDrinkAt?.getTime();
  return {
    ...input,
    wakeTime: validTimes ? input.wakeTime : DEFAULT_WAKE,
    sleepTime: validTimes ? input.sleepTime : DEFAULT_SLEEP,
    lastDrinkAt: last === undefined || Number.isNaN(last) ? null : new Date(Math.min(last, input.now.getTime())),
  };
}

export function planReminders(raw: ReminderInput): Date[] {
  const input = sanitize(raw);
  const now = input.now.getTime();
  const day = currentDayStart(input);
  const win = awakeWindow(day, input.wakeTime, input.sleepTime);

  const over = input.safetyStatus === "overhydration_caution" || input.safetyStatus === "overhydration_high";
  const goalDone = input.goalMl > 0 && input.effectiveMl >= input.goalMl;
  const pacing = input.safetyStatus === "pacing_fast" || input.lastHourMl > 1000;

  let today: Date[] = [];
  if (!over && !goalDone) {
    const earliest = Math.max(
      win.start.getTime(),
      now + 15 * MIN,
      input.lastDrinkAt ? input.lastDrinkAt.getTime() + REMINDER_INTERVAL_MIN * MIN : 0,
      pacing ? now + PACING_PAUSE_MIN * MIN : 0,
    );
    today = slots(new Date(earliest), win.end);
  }

  const next = new Date(day);
  next.setDate(next.getDate() + 1);
  const nextWin = awakeWindow(next, input.wakeTime, input.sleepTime);
  const tomorrow = slots(nextWin.start, nextWin.end).filter((d) => d.getTime() > now);

  // Belt and braces: never within RECENT_DRINK_MIN of the last drink, never in the past.
  const last = input.lastDrinkAt?.getTime() ?? -Infinity;
  return [...today, ...tomorrow].filter((d) => d.getTime() > now && d.getTime() - last >= RECENT_DRINK_MIN * MIN);
}

/** Otti's reminder copy: rotates by day + slot so consecutive pings never repeat. */
const LINES: Record<"vi" | "en", { morning: string[]; day: string[] }> = {
  vi: {
    morning: [
      "Chào buổi sáng! Ly nước đầu ngày cho {name} nha ☀️",
      "{name} dậy rồi nè, mình mở hàng một ly nước nhé 💧",
      "Sáng rồi! Hồ của {name} đang chờ ly đầu tiên 🌅",
    ],
    day: [
      "Một ngụm nhỏ thôi cũng được nè 💧",
      "{name} thấy hơi khát rồi… cho mình ly nước nha? 🥤",
      "Tới giờ nhấp một ngụm rồi đó 🫧",
      "{name} nhắc nhẹ: uống chút nước rồi làm tiếp nha {emoji}",
      "Hồ đang chờ thêm nước để {name} bơi nè 🌊",
      "Nghỉ tay xíu, uống vài ngụm nhé ✨",
      "Ly nước nhỏ, {name} vui to 😊",
    ],
  },
  en: {
    morning: [
      "Good morning! First glass of the day for {name}? ☀️",
      "{name}'s awake, let's start with a glass of water 💧",
      "Morning! The pool is waiting for its first sip 🌅",
    ],
    day: [
      "Even a small sip counts 💧",
      "{name} is getting a bit thirsty… a glass of water? 🥤",
      "Time for a little sip 🫧",
      "Gentle nudge from {name}: drink a bit, then carry on {emoji}",
      "The pool needs a little more water for {name} to swim 🌊",
      "Take a short break and have a few sips ✨",
      "Small glass, big happy {name} 😊",
    ],
  },
};

const PET_EMOJI: Record<CompanionSpecies, string> = { sea_otter: "🦦", axolotl: "🦎", seal: "🦭", penguin: "🐧", capybara: "" }; // no capybara emoji exists; Capi relies on its photo

/** The pet currently swimming: reminders speak in its name (`petDisplayName(species)`). */
export interface ReminderPet {
  name: string;
  species: CompanionSpecies;
}

/** `slotOfDay` 0 is the morning ping; later slots step through the pool so neighbours always differ. */
export function reminderLine(locale: "vi" | "en", at: Date, slotOfDay: number, pet: ReminderPet): { title: string; body: string } {
  const pool = slotOfDay === 0 ? LINES[locale].morning : LINES[locale].day;
  const emoji = PET_EMOJI[pet.species] ?? "";
  const body = pool[(at.getDate() + slotOfDay) % pool.length].replaceAll("{name}", pet.name).replaceAll("{emoji}", emoji).trim();
  return { title: `${pet.name} ${emoji}`.trim(), body };
}

/**
 * Attach copy to planned times. Reminders are grouped by awake window (a gap longer than the
 * interval = a night), not by calendar date, so a past-midnight bedtime doesn't restart the rotation.
 */
export function withCopy(times: Date[], locale: "vi" | "en", wakeTime: string, pet: ReminderPet): Array<{ at: Date; title: string; body: string }> {
  let groupStart: Date | null = null;
  let prev = -Infinity;
  let slot = 0;
  return times.map((at) => {
    if (at.getTime() - prev > REMINDER_INTERVAL_MIN * MIN) {
      groupStart = at;
      slot = 0;
    } else slot += 1;
    prev = at.getTime();
    const morning = slot === 0 && at.getTime() === atTime(at, wakeTime).getTime() + AFTER_WAKE_MIN * MIN;
    return { at, ...reminderLine(locale, groupStart ?? at, morning ? 0 : slot + 1, pet) };
  });
}
