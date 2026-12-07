import type { DrinkCatalogItem, LiveActivityViewModel } from "./types";

// Static display fallback used ONLY by the marketing page when the BFF is unreachable.
// Labeled "offline sample" in the UI. Values mirror the catalog table in docs/API_CONTRACT.md §2.1.
export const SAMPLE_CATALOG: DrinkCatalogItem[] = [
  { type: "water", label: "Pure Water", hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, accentColor: "#22D3EE" },
  { type: "electrolyte", label: "Electrolyte Mix", hydrationFactor: 1.15, defaultVolumeMl: 350, defaultCaffeineMg: 0, accentColor: "#34D399" },
  { type: "herbal_tea", label: "Herbal Infusion", hydrationFactor: 1, defaultVolumeMl: 250, defaultCaffeineMg: 0, accentColor: "#2DD4BF" },
  { type: "green_tea", label: "Sencha Green Tea", hydrationFactor: 0.9, defaultVolumeMl: 250, defaultCaffeineMg: 35, accentColor: "#84CC16" },
  { type: "matcha", label: "Ceremonial Matcha", hydrationFactor: 0.88, defaultVolumeMl: 200, defaultCaffeineMg: 70, accentColor: "#4ADE80" },
  { type: "espresso", label: "Double Espresso", hydrationFactor: 0.8, defaultVolumeMl: 60, defaultCaffeineMg: 125, accentColor: "#F59E0B" },
  { type: "cold_brew", label: "Cold Brew Coffee", hydrationFactor: 0.82, defaultVolumeMl: 250, defaultCaffeineMg: 165, accentColor: "#FB923C" },
];

export const SAMPLE_LIVE: LiveActivityViewModel = {
  enabled: true,
  updatedAt: "2026-12-07T09:55:00.000Z",
  dynamicIsland: {
    minimal: { hydrationPct: 62, accentColor: "#22D3EE", statusIcon: "drop" },
    compact: { leadingText: "62%", trailingText: "14m", progress: 0.62, accentColor: "#22D3EE" },
    expanded: {
      title: "PulseFlow Rhythm",
      energyScore: 78,
      energyState: "Steady Rhythm",
      effectiveHydrationMl: 1480,
      goalMl: 2400,
      hydrationPct: 62,
      activeCaffeineMg: 78,
      caffeineStatus: "optimal",
      nextEyeBreakMin: 14,
      nextDrinkReminderMin: 22,
      weeklyCompletedDays: [true, true, false, true, true, false, false],
      quickActionLabel: "+250ml Water",
    },
  },
  lockScreen: {
    headline: "1,480 / 2,400 ml · Steady Rhythm",
    subline: "Next eye break in 14m · 78mg caffeine active",
    hydrationPct: 62,
    energyScore: 78,
    nextBreakMin: 14,
    caffeineMg: 78,
    theme: "frosted-obsidian",
  },
  homeWidget: {
    hydrationPct: 62,
    effectiveHydrationMl: 1480,
    goalMl: 2400,
    energyScore: 78,
    nextCountdownLabel: "Eye break · 14m",
    quickLogDrink: { drinkType: "water", volumeMl: 250, label: "+250ml" },
  },
};
