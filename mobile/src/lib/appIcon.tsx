/**
 * Home-screen icon follows the chosen pet. Otti keeps the default droplet icon; the other four have
 * alternates declared in app.json (@mozzius/expo-dynamic-app-icon).
 * - iOS: switches right after the pet changes; iOS always shows its own "icon changed" alert (can't be hidden).
 * - Android: switching an icon restarts the app, so it's deferred until the user leaves the app.
 */
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useOtti } from "./store";
import type { CompanionSpecies } from "./types";

type IconModule = { setAppIcon: (name: string | null) => unknown; getAppIcon: () => string };

// Lazy + guarded: the native module doesn't exist in Expo Go / web, and that must not crash the app.
function iconModule(): IconModule | null {
  try {
    return require("@mozzius/expo-dynamic-app-icon") as IconModule;
  } catch {
    return null;
  }
}

function applyIcon(species: CompanionSpecies): void {
  const mod = iconModule();
  if (!mod) return;
  const want = species === "sea_otter" ? null : species;
  try {
    if (mod.getAppIcon() === (want ?? "DEFAULT")) return; // no change → no iOS alert
    mod.setAppIcon(want);
  } catch {
    /* icon is cosmetic; never break the app over it */
  }
}

export function AppIconSync(): null {
  const species = useOtti().dash.companion.species;
  const first = useRef(true);
  const pending = useRef<CompanionSpecies | null>(null);

  useEffect(() => {
    // Skip the offline placeholder on launch; only react to real changes (server load or user choice).
    if (first.current) {
      first.current = false;
      return;
    }
    if (Platform.OS === "ios") applyIcon(species);
    else if (Platform.OS === "android") pending.current = species;
  }, [species]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "background" || !pending.current) return;
      applyIcon(pending.current);
      pending.current = null;
    });
    return () => sub.remove();
  }, []);

  return null;
}
