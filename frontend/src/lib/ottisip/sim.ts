/**
 * /studio local simulation (pure, no network). Seeded read-only from the live BFF snapshot; the
 * +250 / +200 / +350 / Reset buttons only change this local state, so prototyping never touches the real log.
 * Only type imports here, so `node --test` can load the file directly.
 */
import type { CompanionSpecies, HydrationSafetyLevel, LiveActivityViewModel } from "../types";

export type SimDrink = "water" | "coffee" | "electrolyte";

/** Contract §2.1 defaults: water, phin iced coffee (ca_phe_sua_da), electrolyte mix. */
export const SIM_DRINKS: Record<SimDrink, { type: "water" | "ca_phe_sua_da" | "electrolyte"; ml: number; factor: number; caffeineMg: number }> = {
  water: { type: "water", ml: 250, factor: 1, caffeineMg: 0 },
  coffee: { type: "ca_phe_sua_da", ml: 200, factor: 0.85, caffeineMg: 150 },
  electrolyte: { type: "electrolyte", ml: 350, factor: 1.05, caffeineMg: 0 },
};

export type SimState = {
  goalMl: number;
  rawMl: number;
  effectiveMl: number;
  caffeineMg: number;
  /** Raw ml inside the rolling hour: the studio treats every tap as "just now". */
  lastHourMl: number;
  species: CompanionSpecies;
  paired: boolean;
  streakDays: number;
  nextSipMin: number;
  /** Bumps on every drink so every surface's pet gulps. */
  gulpKey: number;
};

export type SimAction =
  | { type: "drink"; drink: SimDrink }
  | { type: "reset" }
  | { type: "species"; species: CompanionSpecies }
  | { type: "pair"; on: boolean }
  /** Replace everything with a fresh snapshot seed (studio load). */
  | { type: "seed"; state: SimState };

const REMINDER_MIN = 45;

export function initialSim(goalMl = 2500): SimState {
  return { goalMl, rawMl: 0, effectiveMl: 0, caffeineMg: 0, lastHourMl: 0, species: "sea_otter", paired: false, streakDays: 0, nextSipMin: REMINDER_MIN, gulpKey: 0 };
}

/** Read-only seed from GET /live-activity (+ the companion from GET /dashboard when available). */
export function seedFromLive(live: LiveActivityViewModel, companion?: { species?: CompanionSpecies; pairedSpecies?: CompanionSpecies[] }): SimState {
  const e = live.dynamicIsland.expanded;
  const days = e.weeklyCompletedDays ?? [];
  let streak = 0;
  for (let i = days.length - 1; i >= 0 && days[i]; i--) streak++;
  const species = companion?.species ?? "sea_otter";
  return {
    goalMl: Math.max(500, e.goalMl || 2500),
    rawMl: Math.max(0, e.effectiveHydrationMl), // the snapshot has no raw volume; effective is the closest honest proxy
    effectiveMl: Math.max(0, e.effectiveHydrationMl),
    caffeineMg: Math.max(0, e.activeCaffeineMg),
    lastHourMl: 0,
    species,
    paired: companion?.pairedSpecies?.includes(species) ?? false,
    streakDays: streak,
    nextSipMin: Math.max(0, e.nextDrinkReminderMin),
    gulpKey: 0,
  };
}

export function simulate(s: SimState, a: SimAction): SimState {
  switch (a.type) {
    case "drink": {
      const d = SIM_DRINKS[a.drink];
      return {
        ...s,
        rawMl: s.rawMl + d.ml,
        effectiveMl: Math.round(s.effectiveMl + d.ml * d.factor),
        caffeineMg: s.caffeineMg + d.caffeineMg,
        lastHourMl: s.lastHourMl + d.ml,
        nextSipMin: REMINDER_MIN,
        gulpKey: s.gulpKey + 1,
      };
    }
    case "reset":
      return { ...s, rawMl: 0, effectiveMl: 0, caffeineMg: 0, lastHourMl: 0, nextSipMin: REMINDER_MIN };
    case "species":
      return { ...s, species: a.species };
    case "pair":
      return { ...s, paired: a.on };
    case "seed":
      return { ...a.state, gulpKey: s.gulpKey };
  }
}

/** Same tiers as contract §10.1 (daily high → daily caution → hourly pacing → ok). */
export function safetyOf(s: SimState): HydrationSafetyLevel {
  if (s.rawMl >= Math.max(4500, Math.round(s.goalMl * 2))) return "overhydration_high";
  if (s.rawMl >= Math.max(3500, Math.round(s.goalMl * 1.5))) return "overhydration_caution";
  if (s.lastHourMl > 1000) return "pacing_fast";
  return "ok";
}

export type SimView = SimState & {
  /** Uncapped percent of goal. */
  pct: number;
  /** Percent for display, capped at 100 (raw ml keeps counting). */
  shownPct: number;
  safety: HydrationSafetyLevel;
  caution: boolean;
  accent: string;
};

export function viewOf(s: SimState): SimView {
  const pct = Math.round((s.effectiveMl / Math.max(1, s.goalMl)) * 100);
  const safety = safetyOf(s);
  const caution = safety !== "ok";
  return { ...s, pct, shownPct: Math.min(100, pct), safety, caution, accent: caution ? "#F59E0B" : "#5EEAD4" };
}

/** "1.6" style litres for tight compact slots. */
export const litres = (ml: number) => (Math.round(ml / 100) / 10).toFixed(1);
