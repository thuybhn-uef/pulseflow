/**
 * Pure dashboard state helpers (offline seed, optimistic pour, Live Activity snapshot).
 * No Expo / React Native imports so `node --test` can load it directly.
 */
import { DRINK_FACTORS, effectiveHydration, evaluateSafety, petDisplayName, PET_CATALOG } from "./hydration.ts";
import type { BackendDashboard, DrinkType, LiveActivitySnapshot, MobileDashboard } from "./types";

const DAY_VI: Record<BackendDashboard["weeklyStreak"][number]["dayLabel"], string> = {
  Mon: "T2", Tue: "T3", Wed: "T4", Thu: "T5", Fri: "T6", Sat: "T7", Sun: "CN",
};

/** BFF dashboard → the phone's view model (field names differ: recentIntakes/loggedAt, safety.status, …). */
export function toMobileDashboard(b: BackendDashboard): MobileDashboard {
  return {
    hydration: {
      effectiveHydrationMl: b.hydration.effectiveHydrationMl,
      rawVolumeMl: b.hydration.rawVolumeMl,
      goalMl: b.hydration.goalMl,
      percent: b.hydration.percent,
      lastHourMl: b.hydration.safety.lastHourVolumeMl,
      safetyStatus: b.hydration.safety.status,
    },
    caffeine: {
      activeMgNow: b.caffeine.activeCaffeineMg,
      bedtimeMg: b.caffeine.projectedAtBedtimeMg,
      dailyMg: b.caffeine.totalLoggedMg,
      dailyLimitMg: b.caffeine.limitMg,
    },
    companion: {
      species: b.companion.species,
      activeHabitat: b.companion.activeHabitat,
      shells: b.companion.shells,
      unlockedSpecies: b.companion.unlockedSpecies,
      pairedSpecies: b.companion.pairedSpecies,
    },
    progression: {
      level: b.progression.level,
      xp: b.progression.xpInCurrentLevel,
      streakDays: b.progression.currentStreak,
      checkedInToday: b.progression.checkedInToday,
      checkinDayInCycle: b.progression.checkinDayInCycle,
    },
    settings: { wakeTime: b.settings.wakeTime, sleepTime: b.settings.sleepTime },
    intakes: b.recentIntakes.map(({ loggedAt, ...rest }) => ({ ...rest, consumedAt: loggedAt })),
    weeklyHistory: b.weeklyStreak.map((d) => ({ dayLabel: DAY_VI[d.dayLabel], percent: d.hydrationPct, isToday: d.isToday })),
  };
}

/** Offline-safe seed when the phone cannot reach localhost:3001 during local preview. */
export function fallbackDashboard(): MobileDashboard {
  return {
    hydration: { effectiveHydrationMl: 220, rawVolumeMl: 220, goalMl: 2200, percent: 10, lastHourMl: 220, safetyStatus: "ok" },
    caffeine: { activeMgNow: 0, bedtimeMg: 0, dailyMg: 0, dailyLimitMg: 300 },
    companion: { species: "sea_otter", activeHabitat: "sunlit_cove", shells: 55, unlockedSpecies: ["sea_otter"], pairedSpecies: [] },
    progression: { level: 1, xp: 25, streakDays: 1, checkedInToday: false, checkinDayInCycle: 1 },
    intakes: [],
    weeklyHistory: [
      { dayLabel: "T2", percent: 72 },
      { dayLabel: "T3", percent: 88 },
      { dayLabel: "T4", percent: 100 },
      { dayLabel: "T5", percent: 64 },
      { dayLabel: "T6", percent: 95 },
      { dayLabel: "T7", percent: 80 },
      { dayLabel: "CN", percent: 10, isToday: true },
    ],
  };
}

export function applyLocalPour(dash: MobileDashboard, drinkType: DrinkType, volumeMl: number): MobileDashboard {
  const eff = effectiveHydration(drinkType, volumeMl);
  const nextRaw = dash.hydration.rawVolumeMl + volumeMl;
  const nextEff = dash.hydration.effectiveHydrationMl + eff;
  const nextHour = (dash.hydration.lastHourMl ?? 0) + volumeMl;
  const pct = Math.min(100, Math.round((nextEff / Math.max(1, dash.hydration.goalMl)) * 100)); // backend caps at 100 too
  const meta = DRINK_FACTORS[drinkType] ?? DRINK_FACTORS.water;
  const safetyStatus = evaluateSafety(nextRaw, nextHour, dash.hydration.goalMl);
  return {
    ...dash,
    hydration: { ...dash.hydration, rawVolumeMl: nextRaw, effectiveHydrationMl: nextEff, percent: pct, lastHourMl: nextHour, safetyStatus },
    intakes: [
      {
        id: `local-${Date.now()}`,
        drinkType,
        label: meta.labelVi,
        volumeMl,
        effectiveHydrationMl: eff,
        caffeineMg: Math.round((meta.caffeineMg * volumeMl) / meta.defaultMl),
        sugarG: drinkType === "ca_phe_sua_da" ? 24 : 0,
        consumedAt: new Date().toISOString(),
      },
      ...dash.intakes,
    ],
  };
}

export function snapshotFromDashboard(dash: MobileDashboard): LiveActivitySnapshot {
  const species = dash.companion.species;
  const paired = dash.companion.pairedSpecies.includes(species);
  const mateName = paired ? PET_CATALOG.find((p) => p.species === species)?.mate ?? null : null;
  const safetyStatus =
    dash.hydration.safetyStatus ??
    evaluateSafety(dash.hydration.rawVolumeMl, dash.hydration.lastHourMl ?? 0, dash.hydration.goalMl);
  return {
    percent: Math.min(100, Math.max(0, Math.round(dash.hydration.percent))),
    effectiveMl: Math.round(dash.hydration.effectiveHydrationMl),
    goalMl: Math.round(dash.hydration.goalMl),
    species,
    petName: petDisplayName(species),
    mateName,
    caffeineMg: Math.round(dash.caffeine.activeMgNow),
    nextSipMin: 35,
    safetyStatus,
    streakDays: dash.progression.streakDays,
    updatedAtIso: new Date().toISOString(),
  };
}
