/** Dream World times of day: palettes, water level, pet scale, seeded RNG. */
import { clamp } from "../scene3d/materials";

export type DreamTime = "morning" | "sunset" | "night";

/* ---------------- palettes ---------------- */

type Palette = {
  sky: string;
  fog: string;
  fogDensity: number;
  water: string;
  deep: string;
  hemi: [string, string, number];
  sun: [string, number];
  sunPos: [number, number, number];
  disc: string;
  discPos: [number, number, number];
  lantern: number;
  stars: number;
  aurora: number;
  clouds: number;
  /** Cloud tint (luminous white by day, peach-gold at sunset). */
  cloudTint: string;
  /** Distant coastal hill silhouette tone (blended into the fog colour). */
  hill: string;
  fireflies: number;
};
export const PALETTES: Record<DreamTime, Palette> = {
  morning: {
    sky: "linear-gradient(180deg,#8FD3F0 0%,#BFE8F2 45%,#F3F8EC 78%,#FFF1DA 100%)",
    fog: "#EEF6EC",
    fogDensity: 0.03,
    water: "#3FC1CF",
    deep: "#1E8FA6",
    hemi: ["#FFF6E4", "#7FC6C9", 1.2],
    sun: ["#FFF0D2", 2.6],
    sunPos: [8, 16, 6],
    disc: "#FFF7DD",
    discPos: [26, 20, -70],
    lantern: 0,
    stars: 0,
    aurora: 0,
    clouds: 1,
    cloudTint: "#FFFFFF",
    hill: "#5E9C86",
    fireflies: 0,
  },
  sunset: {
    sky: "linear-gradient(180deg,#6E6AA8 0%,#D58AA0 34%,#F6A878 62%,#FFD6A0 85%,#FFE7C4 100%)",
    fog: "#F7C9A4",
    fogDensity: 0.032,
    water: "#E59A74",
    deep: "#7A5A8C",
    hemi: ["#FFD9B0", "#7A5A8C", 1.0],
    sun: ["#FFB06A", 2.2],
    sunPos: [-12, 4, -14],
    disc: "#FFC27A",
    discPos: [-24, 6, -70],
    lantern: 4,
    stars: 0.15,
    aurora: 0,
    clouds: 0.85,
    cloudTint: "#FFD7B5",
    hill: "#8A5C82",
    fireflies: 0.35,
  },
  night: {
    sky: "linear-gradient(180deg,#070B24 0%,#141A44 40%,#272A63 75%,#3D3A78 100%)",
    fog: "#2B2C66",
    fogDensity: 0.034,
    water: "#3348A8",
    deep: "#141A4E",
    hemi: ["#9FB0FF", "#22204A", 0.75],
    sun: ["#C9D6FF", 0.9],
    sunPos: [10, 14, -16],
    disc: "#F4F1DD",
    discPos: [30, 22, -70],
    lantern: 7,
    stars: 1,
    aurora: 1,
    clouds: 0,
    cloudTint: "#C9D2F0",
    hill: "#15183E",
    fireflies: 1,
  },
};


export const dreamWater = (pct: number) => 1.25 + 0.75 * clamp(pct / 100, 0, 1);
export const PET_SCALE_DREAM = 1.05;

export function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
