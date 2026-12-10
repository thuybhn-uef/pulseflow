/** Pure swim / wave math for the OttiSip lagoon. No React, no `@/` imports (node --test can load it). */
export type Vec = { x: number; y: number };

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
/** Step-wise progress 0→1 in `n` eased pulls (pause, pull, pause…): a deliberate crawl instead of a slide. */
export const stairs = (u: number, n: number) => {
  const k = clamp(u, 0, 1) * n;
  const i = Math.min(n - 1, Math.floor(k));
  return (i + easeInOut(k - i)) / n;
};

/** Lissajous figure-8 around (cx, cy): x = A·sin t, y = B·sin 2t. */
export function figure8(t: number, cx: number, cy: number, A: number, B: number): Vec {
  return { x: cx + A * Math.sin(t), y: cy + B * Math.sin(2 * t) };
}

/** Quadratic Bézier: used for arc glides, surface darts and dives. */
export function bezier(p0: Vec, p1: Vec, p2: Vec, u: number): Vec {
  const v = 1 - u;
  return { x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x, y: v * v * p0.y + 2 * v * u * p1.y + u * u * p2.y };
}

/** Arc from `a` to `b` that bulges `lift` px upwards (negative y) at its middle. */
export function arcControl(a: Vec, b: Vec, lift: number): Vec {
  return { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
}

/** One semi-implicit Euler step of a damped spring; returns [position, velocity]. */
export function springStep(x: number, v: number, target: number, dt: number, k = 120, c = 18): [number, number] {
  const nv = v + (k * (target - x) - c * v) * dt;
  return [x + nv * dt, nv];
}

/**
 * Water surface y (px from the top) for a fill percentage.
 * 0% leaves a shallow 5% tidal edge at the seabed so pets start on the dry sandy beach;
 * pouring water visibly fills the lagoon up to 88% at 100% (caps at the brim).
 */
export function levelY(height: number, pct: number): number {
  return height * (1 - (0.05 + 0.83 * (clamp(pct, 0, 100) / 100)));
}

export type WaveLayer = 0 | 1 | 2;
const LAYERS: Array<{ a1: number; a2: number; k: number; w1: number; w2: number }> = [
  { a1: 6, a2: 2.5, k: 0.012, w1: 0.6, w2: 0.45 }, // back
  { a1: 4, a2: 2, k: 0.018, w1: 0.9, w2: 0.7 }, // mid
  { a1: 3, a2: 1.5, k: 0.026, w1: 1.3, w2: 1 }, // front
];

/** Two summed sines per layer, travelling in opposite directions so the surface never looks like a conveyor belt. */
export function waveY(x: number, t: number, layer: WaveLayer, energy = 1): number {
  const L = LAYERS[layer];
  return energy * (L.a1 * Math.sin(L.k * x + L.w1 * t + layer) + L.a2 * Math.sin(1.7 * L.k * x - L.w2 * t));
}

/** Closed SVG path for one wave band: surface at `base`, filled down to `bottom`. */
export function wavePath(width: number, base: number, bottom: number, t: number, layer: WaveLayer, energy = 1, points = 24): string {
  let d = `M0 ${bottom} `;
  for (let i = 0; i <= points; i++) {
    const x = (width * i) / points;
    d += `L${x.toFixed(1)} ${(base + waveY(x, t, layer, energy)).toFixed(1)} `;
  }
  return `${d}L${width} ${bottom}Z`;
}

/** Tiny deterministic PRNG so pets pick varied but reproducible routes. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
