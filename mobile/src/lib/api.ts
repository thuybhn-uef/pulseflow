/**
 * BFF API client + iOS Live Activity native bridge for OttiSip Mobile.
 * Connects directly to existing backend (`POST /bff/v1/intakes`, `GET /bff/v1/dashboard`, etc.)
 * and pushes updated hydration state to ActivityKit + WidgetKit via NativeModules.OttiSipLiveActivity.
 */
import Constants from "expo-constants";
import { NativeModules, Platform } from "react-native";
import { snapshotFromDashboard, toMobileDashboard } from "./dashboard";
import type { ApiEnvelope, BackendDashboard, CompanionSpecies, DrinkType, MobileDashboard } from "./types";

export { applyLocalPour, fallbackDashboard, snapshotFromDashboard } from "./dashboard";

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

type WithDashboard = { dashboard: BackendDashboard };
const withMobile = async (p: Promise<WithDashboard>) => ({ dashboard: toMobileDashboard((await p).dashboard) });

/** Every call returns the phone's `MobileDashboard`; the BFF shape is mapped in `toMobileDashboard`. */
export const mobileApi = {
  getDashboard: async () => toMobileDashboard(await request<BackendDashboard>("/bff/v1/dashboard")),
  logIntake: (drinkType: DrinkType, volumeMl: number) =>
    withMobile(request<WithDashboard>("/bff/v1/intakes", { method: "POST", body: JSON.stringify({ drinkType, volumeMl }) })),
  deleteIntake: (id: string) =>
    withMobile(request<WithDashboard>(`/bff/v1/intakes/${encodeURIComponent(id)}`, { method: "DELETE" })),
  /** Members only (guests get 401 → the store falls back locally). */
  checkIn: () => withMobile(request<WithDashboard>("/bff/v1/checkin", { method: "POST" })),
  /** `unlock` buys and equips in one go (API_CONTRACT §7.3); members only. */
  selectSpecies: (species: CompanionSpecies, unlocked: boolean) =>
    withMobile(
      request<WithDashboard>("/bff/v1/companion/shop", {
        method: "POST",
        body: JSON.stringify({ category: "species", action: unlocked ? "equip" : "unlock", itemId: species }),
      }),
    ),
};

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
