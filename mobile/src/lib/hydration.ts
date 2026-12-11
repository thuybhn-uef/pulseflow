/**
 * Pure hydration math, safety guardrails, and fill-from-empty lagoon geometry for OttiSip Mobile.
 * Mirrors backend domain & frontend swim-math so Web, iOS App, and SwiftUI Live Activity never drift.
 */
import type { CompanionSpecies, DrinkType, SafetyStatus } from "./types";

export const DRINK_FACTORS: Record<DrinkType, { factor: number; defaultMl: number; caffeineMg: number; labelVi: string }> = {
  water: { factor: 1.0, defaultMl: 250, caffeineMg: 0, labelVi: "Nước lọc" },
  electrolyte: { factor: 1.05, defaultMl: 350, caffeineMg: 0, labelVi: "Điện giải" },
  coconut_water: { factor: 1.0, defaultMl: 330, caffeineMg: 0, labelVi: "Nước dừa" },
  herbal_tea: { factor: 1.0, defaultMl: 250, caffeineMg: 0, labelVi: "Trà thảo mộc" },
  iced_tea_vn: { factor: 0.95, defaultMl: 300, caffeineMg: 20, labelVi: "Trà đá" },
  green_tea: { factor: 0.95, defaultMl: 250, caffeineMg: 35, labelVi: "Trà xanh" },
  matcha: { factor: 0.9, defaultMl: 240, caffeineMg: 70, labelVi: "Matcha latte" },
  milk_tea: { factor: 0.85, defaultMl: 400, caffeineMg: 55, labelVi: "Trà sữa" },
  ca_phe_sua_da: { factor: 0.85, defaultMl: 200, caffeineMg: 150, labelVi: "Cà phê sữa đá" },
  bac_xiu: { factor: 0.88, defaultMl: 220, caffeineMg: 75, labelVi: "Bạc xỉu" },
  espresso: { factor: 0.8, defaultMl: 60, caffeineMg: 125, labelVi: "Espresso" },
  cold_brew: { factor: 0.85, defaultMl: 250, caffeineMg: 165, labelVi: "Cold brew" },
};

/** Order, mates and prices follow backend SPECIES_CATALOG / PAIR_CATALOG (docs/API_CONTRACT.md §8.1). */
export const PET_CATALOG: Array<{ species: CompanionSpecies; name: string; titleVi: string; mate: string; cost: number }> = [
  { species: "sea_otter", name: "Otti", titleVi: "Rái cá biển", mate: "Mây", cost: 0 },
  { species: "capybara", name: "Capi", titleVi: "Chuột lang nước", mate: "Mít", cost: 60 },
  { species: "axolotl", name: "Loti", titleVi: "Kỳ nhông hồng", mate: "Bông", cost: 75 },
  { species: "seal", name: "Mochi", titleVi: "Hải cẩu tròn", mate: "Kem", cost: 90 },
  { species: "penguin", name: "Pino", titleVi: "Chim cánh cụt", mate: "Bi", cost: 110 },
];

export const DRY_BEACH_THRESHOLD_PCT = 20;

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function effectiveHydration(type: DrinkType, volumeMl: number): number {
  const meta = DRINK_FACTORS[type] ?? DRINK_FACTORS.water;
  return Math.round(volumeMl * meta.factor);
}

/**
 * Hydration safety tiers per docs/API_CONTRACT.md §10.1:
 * - > 1,000 ml in last hour → pacing_fast
 * - >= max(4,500, goal * 1.8) raw ml/day → overhydration_high
 * - >= max(3,500, goal * 1.5) raw ml/day → overhydration_caution
 */
export function evaluateSafety(rawDailyMl: number, lastHourMl: number, goalMl: number): SafetyStatus {
  const highAt = Math.max(4500, Math.round(goalMl * 1.8));
  const cautionAt = Math.max(3500, Math.round(goalMl * 1.5));
  if (rawDailyMl >= highAt) return "overhydration_high";
  if (rawDailyMl >= cautionAt) return "overhydration_caution";
  if (lastHourMl > 1000) return "pacing_fast";
  return "ok";
}

/** Fill fraction from bottom (0.05 dry tidal edge at 0% → 0.88 brimming at 100%). */
export function waterFillFraction(pct: number): number {
  return 0.05 + 0.83 * (clamp(pct, 0, 100) / 100);
}

export function isDryBeachMode(pct: number): boolean {
  return pct < DRY_BEACH_THRESHOLD_PCT;
}

export function petDisplayName(species: CompanionSpecies): string {
  return PET_CATALOG.find((p) => p.species === species)?.name ?? "Otti";
}
