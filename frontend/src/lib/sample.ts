import type { DrinkCatalogItem, LiveActivityViewModel } from "./types";

// Static display fallback used ONLY by the marketing page when the BFF is unreachable.
// Labeled "offline sample" in the UI. Values mirror the V2 catalog table in docs/API_CONTRACT.md §2.1.
export const SAMPLE_CATALOG: DrinkCatalogItem[] = [
  { type: "water", label: "Pure Water", region: "global", hydrationFactor: 1.0, defaultVolumeMl: 250, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], accentColor: "#22D3EE" },
  { type: "electrolyte", label: "Electrolyte Mix", region: "global", hydrationFactor: 1.05, defaultVolumeMl: 350, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], accentColor: "#34D399" },
  { type: "coconut_water", label: "Fresh Coconut Water", region: "vn", hydrationFactor: 1.05, defaultVolumeMl: 330, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], accentColor: "#5EEAD4" },
  { type: "herbal_tea", label: "Herbal Infusion", region: "global", hydrationFactor: 1.0, defaultVolumeMl: 250, defaultCaffeineMg: 0, caffeineRangeMg: [0, 0], accentColor: "#2DD4BF" },
  { type: "iced_tea_vn", label: "Vietnamese Iced Tea", region: "vn", hydrationFactor: 0.95, defaultVolumeMl: 300, defaultCaffeineMg: 20, caffeineRangeMg: [10, 35], accentColor: "#A3E635" },
  { type: "green_tea", label: "Sencha Green Tea", region: "global", hydrationFactor: 0.95, defaultVolumeMl: 250, defaultCaffeineMg: 35, caffeineRangeMg: [25, 50], accentColor: "#84CC16" },
  { type: "matcha", label: "Matcha Latte", region: "global", hydrationFactor: 0.92, defaultVolumeMl: 240, defaultCaffeineMg: 70, caffeineRangeMg: [55, 85], accentColor: "#4ADE80" },
  { type: "milk_tea", label: "Boba Milk Tea", region: "vn", hydrationFactor: 0.9, defaultVolumeMl: 400, defaultCaffeineMg: 55, caffeineRangeMg: [35, 80], accentColor: "#F472B6" },
  { type: "ca_phe_sua_da", label: "Phin Iced Milk Coffee", region: "vn", hydrationFactor: 0.85, defaultVolumeMl: 200, defaultCaffeineMg: 150, caffeineRangeMg: [110, 200], accentColor: "#D97706" },
  { type: "bac_xiu", label: "Bac Xiu Coffee", region: "vn", hydrationFactor: 0.9, defaultVolumeMl: 220, defaultCaffeineMg: 75, caffeineRangeMg: [50, 105], accentColor: "#FBBF24" },
  { type: "espresso", label: "Double Espresso", region: "global", hydrationFactor: 0.85, defaultVolumeMl: 60, defaultCaffeineMg: 125, caffeineRangeMg: [100, 150], accentColor: "#F59E0B" },
  { type: "cold_brew", label: "Cold Brew Coffee", region: "global", hydrationFactor: 0.85, defaultVolumeMl: 250, defaultCaffeineMg: 165, caffeineRangeMg: [130, 210], accentColor: "#FB923C" },
];

export const SAMPLE_LIVE: LiveActivityViewModel = {
  enabled: true,
  companion: { name: "Otti", mood: "hydrated", equippedAccessory: "sunglasses", shells: 35, level: 2 },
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
