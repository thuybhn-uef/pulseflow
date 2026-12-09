/**
 * Apple HIG geometry for the iPhone 18 mockup, in points (= CSS px at scale 1).
 * Island numbers follow the Dynamic Island hardware (126 × 37 sensor housing, 11 pt from the top)
 * and Live Activity guidance: compact content hugs the sensor, expanded keeps a concentric radius.
 */
export const SCREEN = { w: 393, h: 852, radius: 55, band: 10 } as const;

export const ISLAND = {
  top: 11,
  pill: { w: 126, h: 37 },
  /** Leading / trailing compact slots each side of the sensor: 230 pt total leaves room for the clock and battery. */
  slot: 52,
  compact: { w: 126 + 2 * 52, h: 37 },
  /** Detached minimal bubble (two-activity case) sits right of the pill. */
  minimal: { d: 37, gap: 6 },
  /** Screen width minus 2 × 11 pt; radius 44 = display radius 55 − 11 inset (concentric). */
  expanded: { w: 393 - 2 * 11, h: 160, radius: 44 },
  pad: { x: 18, top: 14, bottom: 14 },
} as const;

/** Expanded regions (HIG: leading, trailing, center below the camera, bottom), never under the sensor rect. */
const sensorLeft = (ISLAND.expanded.w - ISLAND.pill.w) / 2; // 122.5
export const REGIONS = {
  leading: { left: ISLAND.pad.x, top: ISLAND.pad.top, width: sensorLeft - ISLAND.pad.x - 6, height: 66 },
  trailing: { right: ISLAND.pad.x, top: ISLAND.pad.top, width: sensorLeft - ISLAND.pad.x - 6, height: 66 },
  center: { left: sensorLeft, top: ISLAND.pill.h + 6, width: ISLAND.pill.w, height: 38 },
  bottom: { left: ISLAND.pad.x, right: ISLAND.pad.x, bottom: ISLAND.pad.bottom, height: 54 },
} as const;

/** Lock Screen Live Activity banner and the small (2×2) home-screen widget. */
export const LOCK = { w: 361, maxH: 160, radius: 24, inset: 16 } as const;
export const WIDGET = { size: 170, radius: 22 } as const;

/** Island morph spring: shape first, content follows ~60 ms later. */
export const SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;
export const CONTENT_DELAY = 0.06;

export type IslandState = "minimal" | "compact" | "expanded";
export type IslandDesign = "A" | "B" | "C";
export type LockStyle = "glass" | "ocean" | "cream";
export type WidgetStyle = "wave" | "ring" | "pour";
export type Surface = "island" | "lock" | "widget";
