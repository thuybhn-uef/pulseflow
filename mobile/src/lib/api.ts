/**
 * BFF API client + iOS Live Activity native bridge for OttiSip Mobile.
 * Connects directly to existing backend (`POST /bff/v1/intakes`, `GET /bff/v1/dashboard`, etc.)
 * and pushes updated hydration state to ActivityKit + WidgetKit via NativeModules.OttiSipLiveActivity.
 */
import Constants from "expo-constants";
import { NativeModules, Platform } from "react-native";
import { effectiveHydration, evaluateSafety, petDisplayName, PET_CATALOG } from "./hydration";
import type { ApiEnvelope, CompanionSpecies, DrinkType, LiveActivitySnapshot, MobileDashboard } from "./types";

const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  "http://localhost:3001";

const DEFAULT_HEADERS = { "Content-Type": "application/json" };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { ...DEFAULT_HEADERS, ...(init?.headers ?? {}) },
  });
  const json = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !json.ok || !json.data) {
    throw new Error(json.error?.message ?? `HTTP ${res.status}`);
  }
  return json.data;
}

export const mobileApi = {
  getDashboard: () => request<MobileDashboard>("/bff/v1/dashboard"),
  logIntake: (drinkType: DrinkType, volumeMl: number) =>
    request<{ dashboard: MobileDashboard }>("/bff/v1/intakes", {
      method: "POST",
      body: JSON.stringify({ drinkType, volumeMl }),
    }),
  deleteIntake: (id: string) =>
    request<{ dashboard: MobileDashboard }>(`/bff/v1/intakes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  checkIn: () =>
    request<{ dashboard: MobileDashboard }>("/bff/v1/progression/checkin", {
      method: "POST",
    }),
  selectSpecies: (species: CompanionSpecies) =>
    request<{ dashboard: MobileDashboard }>("/bff/v1/companion/species", {
      method: "POST",
      body: JSON.stringify({ species }),
    }),
};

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
  const pct = Math.round((nextEff / Math.max(1, dash.hydration.goalMl)) * 100);
  const safetyStatus = evaluateSafety(nextRaw, nextHour, dash.hydration.goalMl);
  return {
    ...dash,
    hydration: { ...dash.hydration, rawVolumeMl: nextRaw, effectiveHydrationMl: nextEff, percent: pct, lastHourMl: nextHour, safetyStatus },
    intakes: [
      {
        id: `local-${Date.now()}`,
        drinkType,
        label: drinkType === "water" ? "Nước lọc" : drinkType === "ca_phe_sua_da" ? "Cà phê sữa đá" : "Điện giải",
        volumeMl,
        effectiveHydrationMl: eff,
        caffeineMg: drinkType === "ca_phe_sua_da" ? 150 : 0,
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

/** Syncs latest hydration snapshot to iOS Dynamic Island, Lock Screen & Home Widget (no-op on Android/Expo Go). */
export async function syncLiveActivity(dash: MobileDashboard, enabled: boolean): Promise<void> {
  if (Platform.OS !== "ios") return;
  const mod = NativeModules.OttiSipLiveActivity as
    | { startOrUpdate: (json: string) => Promise<void>; end: () => Promise<void> }
    | undefined;
  if (!mod) return;
  if (!enabled) {
    await mod.end().catch(() => {});
    return;
  }
  const snap = snapshotFromDashboard(dash);
  await mod.startOrUpdate(JSON.stringify(snap)).catch(() => {});
}
