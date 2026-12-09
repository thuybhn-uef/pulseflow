"use client";

/**
 * Retina canvas renderer for the swimming pets (leader + pair mate), Live2D / Spine2D style:
 * each studio WebP sprite is sliced into 28 vertical strips (nose u=0 → tail tip u=1) displaced by a
 * progressive travelling wave, so the head stays steady while the torso curves and the tail whips.
 * `useSwimEngine` mutates a `PetFrame` and calls `drawPets` once per rAF: zero React state per frame.
 * Turns never squash the sprite: the engine flips `face` at the apex and keeps |scaleX| ≥ 0.9.
 */
import { useEffect, type RefObject } from "react";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";

export type PetPose = "swim" | "float" | "shore" | "walk";
export type PetDraw = {
  on: boolean; mate: boolean; x: number; y: number; face: number; sx: number; rot: number; pose: PetPose;
  scale: number; speed: number; under: boolean; wake: boolean; swirl: boolean; phase: number;
};
type Particle = { kind: "bubble" | "spark"; x: number; y: number; vx: number; vy: number; life: number; max: number; r: number };
export type PetFrame = { species: CompanionSpecies; accessory: AccessoryId; surface: number; t: number; pets: PetDraw[]; parts: Particle[] };

const N = 28; // mesh strips
const OVERLAP = 1.5; // px of strip overlap → no subpixel seams
const PET_W = 104; // sprite width at scale 1
const PLUMP = 1.1; // chubby: height is stretched 10% relative to width, never thinner
const PROFILE: Record<CompanionSpecies, { amp: number; freq: number; speed: number }> = {
  sea_otter: { amp: 11, freq: 5.2, speed: 6.2 },
  axolotl: { amp: 13, freq: 6.4, speed: 7.4 },
  seal: { amp: 10, freq: 4.8, speed: 5.8 },
  penguin: { amp: 8.5, freq: 4.2, speed: 7.0 },
  capybara: { amp: 6.5, freq: 4.0, speed: 4.6 },
};
const RATIO: Record<string, number> = { sea_otter: 243 / 400, axolotl: 229 / 400, seal: 281 / 400, penguin: 301 / 400, capybara: 283 / 400, float: 321 / 520, shore: 399 / 340 };
/** Head centre as a fraction of the drawn box, from its centre (pet faces +x). */
const HEAD: Record<string, [number, number]> = { sea_otter: [0.25, -0.2], axolotl: [0.3, -0.12], seal: [0.28, -0.18], penguin: [0.24, -0.24], capybara: [0.27, -0.2], float: [0.27, -0.22], shore: [0.04, -0.27] };

const cache = new Map<string, HTMLImageElement>();
function sprite(src: string): HTMLImageElement | undefined {
  let img = cache.get(src);
  if (!img && typeof Image !== "undefined") {
    img = new Image();
    img.decoding = "async";
    img.src = src;
    cache.set(src, img);
  }
  return img;
}
const isFloatArt = (sp: CompanionSpecies, pose: PetPose) => pose === "float" && sp === "sea_otter";
const isShoreArt = (sp: CompanionSpecies, pose: PetPose) => (pose === "shore" || pose === "walk") && sp === "sea_otter";
const srcOf = (sp: CompanionSpecies, pose: PetPose) =>
  isFloatArt(sp, pose) ? "/pets/sea_otter-float.webp" : isShoreArt(sp, pose) ? "/pets/sea_otter-shore-sheet.webp" : `/pets/${sp}-sheet.webp`;

/** Drawn size of a pet (CSS px). */
export function petBox(species: CompanionSpecies, scale: number, pose: PetPose = "swim") {
  if (isShoreArt(species, pose)) {
    const w = PET_W * 0.72 * scale;
    return { w, h: w * RATIO.shore * 1.04 };
  }
  const w = PET_W * scale;
  return { w, h: w * (RATIO[isFloatArt(species, pose) ? "float" : species] ?? 0.65) * PLUMP };
}

export const newPetDraw = (mate: boolean): PetDraw => ({
  on: !mate, mate, x: 0, y: 0, face: 1, sx: 1, rot: 0, pose: "swim", scale: 1, speed: 0, under: true, wake: false, swirl: false, phase: mate ? 1.2 : 0,
});

export function emit(f: PetFrame, kind: Particle["kind"], x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const R = Math.random;
    f.parts.push(
      kind === "spark"
        ? { kind, x: x + (R() - 0.5) * 40, y: y + (R() - 0.5) * 20, vx: (R() - 0.5) * 90, vy: -40 - R() * 60, life: 0, max: 0.7 + R() * 0.5, r: 3 + R() * 3 }
        : { kind, x, y, vx: (R() - 0.5) * 10, vy: -26 - R() * 26, life: 0, max: 2 + R() * 1.5, r: 1.4 + R() * 2.2 },
    );
  }
  if (f.parts.length > 140) f.parts.splice(0, f.parts.length - 140);
}

const buffers = new WeakMap<PetDraw, HTMLCanvasElement>();

/** Shop accessories as SVG path data in head-local design units: [path, fill?, stroke?, lineWidth?]. */
type Shape = [string, string?, string?, number?];
const RR = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}Z`;
const leaf = (x: number, y: number) => `M${x - 5.5} ${y} Q${x} ${y - 4} ${x + 5.5} ${y} Q${x} ${y + 4} ${x - 5.5} ${y}Z`;
const ACC: Record<string, { dy: number; shapes: Shape[] }> = {
  sunglasses: { dy: 0, shapes: [[RR(-15, -5, 12, 8, 3) + RR(3, -5, 12, 8, 3), "#1F2421", "#EAB308", 1.2], ["M-3 -1H3", undefined, "#EAB308", 1.5]] },
  headphones: { dy: -4, shapes: [["M-19 4 A19 19 0 0 1 19 4", undefined, "#0E8A9D", 3.5], [RR(-23, 1, 7, 12, 3.5) + RR(16, 1, 7, 12, 3.5), "#14B8A6", "#0B5563", 1]] },
  bucket_hat: {
    dy: -18,
    shapes: [["M-22 7a22 5.5 0 1 0 44 0a22 5.5 0 1 0 -44 0Z", "#FDE68A", "#92400E", 1.2], ["M-14 6 Q-12 -10 0 -10 Q12 -10 14 6 Z", "#FCD34D", "#92400E", 1.2], ["M-13 3 Q0 6 13 3", undefined, "#0E8A9D", 2.5]],
  },
  leaf_crown: { dy: -16, shapes: [["M-16 4 Q0 -4 16 4", undefined, "#2E7D5B", 2], [leaf(-12, 0) + leaf(-4, -2) + leaf(4, 0) + leaf(12, -2), "#4ADE80", "#166534", 0.9]] },
  // the pair mate's sakura blossom badge (5 petals + golden centre)
  sakura: { dy: 0, shapes: [[[0, 1, 2, 3, 4].map((i) => leaf(Math.sin(i * 1.2566) * 4.5, -Math.cos(i * 1.2566) * 4.5)).join(""), "#F9A8C4", "#9D174D", 0.6], ["M-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z", "#FDE68A"]] },
};

function overlay(b: CanvasRenderingContext2D, id: string, hx: number, hy: number, s: number) {
  const a = ACC[id];
  if (!a) return;
  b.save();
  b.translate(hx, hy + a.dy * s);
  b.scale(s, s);
  b.lineCap = "round";
  for (const [d, fill, stroke, lw] of a.shapes) {
    const path = new Path2D(d);
    if (fill) (b.fillStyle = fill), b.fill(path);
    if (stroke) (b.strokeStyle = stroke), (b.lineWidth = lw ?? 1), b.stroke(path);
  }
  b.restore();
}

function drawPet(ctx: CanvasRenderingContext2D, d: PetDraw, f: PetFrame, dpr: number, dt: number) {
  const float = d.pose === "float";
  const land = d.pose === "shore" || d.pose === "walk";
  const shoreArt = isShoreArt(f.species, d.pose);
  const img = sprite(srcOf(f.species, d.pose));
  if (!img?.complete || !img.naturalWidth) return;
  const sc = d.scale * (d.mate ? 0.84 : 1);
  const { w: W, h: H } = petBox(f.species, sc, d.pose);
  const prof = PROFILE[f.species] ?? PROFILE.sea_otter;
  const effort = land ? 0.55 : float ? 0.35 : Math.min(1.6, 0.55 + d.speed / 160);
  d.phase += dt * prof.speed * effort;
  const amp = land ? 0 : prof.amp * sc * 0.38 * (float ? 0.25 : 1);
  const s = (shoreArt ? PET_W * sc : W) / 120; // accessory design units
  const isSheet = !isFloatArt(f.species, d.pose);
  const frameIdx = !isSheet
    ? 0
    : shoreArt
      ? d.pose === "walk"
        ? Math.floor(f.t * 4.4 + (d.mate ? 1 : 0)) % 2 === 0 ? 2 : 3
        : (f.t + (d.mate ? 1.8 : 0)) % 4.0 > 2.4 ? 1 : 0
      : d.pose === "walk"
        ? Math.floor(f.t * 5.2 + (d.mate ? 2 : 0)) % 4
        : d.pose === "shore"
          ? (f.t + (d.mate ? 1.5 : 0)) % 4.2 > 3.5 ? 2 : 0
          : Math.floor(d.phase * 0.95) % 4;

  // --- body into an offscreen buffer: mesh strips → accessories → sunlit rim shimmer ---
  const pad = Math.ceil(amp + 30 * s);
  const [bw, bh] = [W + pad * 2, H + pad * 2];
  const buf = buffers.get(d) ?? document.createElement("canvas");
  buffers.set(d, buf);
  const [pw, ph] = [Math.ceil(bw * dpr), Math.ceil(bh * dpr)];
  if (buf.width !== pw || buf.height !== ph) [buf.width, buf.height] = [pw, ph];
  const b = buf.getContext("2d")!;
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  b.clearRect(0, 0, bw, bh);
  b.translate(bw / 2, bh / 2);
  b.imageSmoothingQuality = "high";
  if (f.accessory === "boba_float" && !d.mate && !land) {
    b.beginPath();
    b.ellipse(-2 * s, (float ? 14 : 10) * s, 52 * s, 15 * s, 0, 0, Math.PI * 2);
    b.strokeStyle = "rgba(244,165,174,0.94)";
    b.lineWidth = 7 * s;
    b.stroke();
  }
  const breath = land ? 1 + 0.028 * Math.sin(f.t * 2.4 + (d.mate ? 1.4 : 0)) : 1 + (float ? 0.02 : 0.04) * Math.sin(d.phase);
  b.save();
  b.translate(0, (-H * (breath - 1)) / 2); // breathe from the belly/feet, not the centre
  b.scale(1, breath);
  const [frameW, ih] = [isSheet ? img.naturalWidth / 4 : img.naturalWidth, img.naturalHeight];
  const frameX = frameIdx * frameW;
  if (amp === 0) {
    b.drawImage(img, frameX, 0, frameW, ih, -W / 2, -H / 2, W, H);
  } else {
    const [sw, dw] = [frameW / N, W / N];
    for (let i = 0; i < N; i++) {
      const u = 1 - (i + 0.5) / N; // the art faces +x: rightmost strip = nose
      const dy = amp * Math.pow(u, 1.65) * Math.sin(u * prof.freq - d.phase);
      const sx0 = frameX + i * sw;
      const sW = Math.min(sw + (OVERLAP * sw) / dw, frameX + frameW - sx0);
      b.drawImage(img, sx0, 0, sW, ih, -W / 2 + i * dw, -H / 2 + dy, (sW * dw) / sw, H);
    }
  }
  b.restore();
  const [hx, hy] = HEAD[shoreArt ? "shore" : isFloatArt(f.species, d.pose) ? "float" : f.species] ?? HEAD.sea_otter;
  if (d.mate) overlay(b, "sakura", W * (hx + 0.08), H * (hy - 0.16), s);
  else if (f.accessory !== "none" && f.accessory !== "boba_float") overlay(b, f.accessory, W * hx, H * hy, s);
  b.globalCompositeOperation = "source-atop";
  const g = b.createLinearGradient(0, -H / 2, 0, 0);
  const a = 0.13 + 0.08 * Math.sin(f.t * 1.7 + d.x * 0.012);
  g.addColorStop(0, `rgba(255,246,214,${a.toFixed(3)})`);
  g.addColorStop(1, "rgba(255,246,214,0)");
  b.fillStyle = g;
  b.fillRect(-bw / 2, -bh / 2, bw, bh);
  b.globalCompositeOperation = "source-over";

  // --- soft elliptical contact / depth shadow (on the sand or deck when on land) ---
  const shadowA = land ? 0.24 : d.under ? 0.14 : 0;
  if (shadowA) {
    ctx.save();
    ctx.translate(d.x, d.y + H * (land ? 0.45 : 0.62));
    ctx.scale(1, 0.22);
    const r = W * (shoreArt ? 0.46 : 0.42);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    sg.addColorStop(0, `rgba(10,45,55,${shadowA})`);
    sg.addColorStop(1, "rgba(10,45,55,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // --- place: rotate with heading, mirror by face (|sx| ≥ 0.9 → never paper-thin) ---
  const walkStep = d.pose === "walk" ? Math.sin(f.t * 8.8 + (d.mate ? 1.6 : 0)) : 0;
  const bobY = d.pose === "walk" ? -Math.abs(walkStep) * (shoreArt ? 5 : 6) * sc : d.pose === "swim" ? Math.sin(d.phase * 2) * 2.5 : 0;
  const landTilt = d.pose === "walk" ? walkStep * (shoreArt ? 0.065 : 0.08) : shoreArt && frameIdx === 1 ? Math.sin(f.t * 8.5) * 0.04 : 0;
  ctx.save();
  ctx.translate(d.x, d.y + bobY);
  ctx.rotate(d.rot + landTilt + (float ? Math.sin(f.t * 1.6 + d.phase) * 0.07 - (isFloatArt(f.species, "float") ? 0 : 0.14 * d.face) : 0));
  ctx.scale(d.face * Math.max(0.88, d.sx), 1);
  if (d.wake && d.under && d.speed > 60) {
    const k = Math.min(1, (d.speed - 60) / 120);
    const L = 30 + Math.min(80, d.speed * 0.25);
    const tx = -W * 0.46;
    ctx.lineCap = "round";
    [-1, 1].forEach((side, i) => {
      ctx.beginPath();
      ctx.moveTo(tx, side * 4 * sc);
      ctx.quadraticCurveTo(tx - L * 0.5, side * 6 * sc + Math.sin(f.t * 9 + i) * 7, tx - L, side * 11 * sc);
      ctx.strokeStyle = `rgba(255,255,255,${(0.34 * k).toFixed(3)})`;
      ctx.lineWidth = (i ? 1.6 : 3) * sc;
      ctx.stroke();
    });
  }
  ctx.drawImage(buf, -bw / 2, -bh / 2, bw, bh);
  ctx.restore();

  // --- bubbles from nose & tail (lots during the loop-de-loop) ---
  const rate = d.swirl ? 16 : d.wake ? 5 : 1;
  if (d.under && Math.random() < rate * dt) {
    const nose = Math.random() < 0.5;
    emit(f, "bubble", d.x + d.face * W * (nose ? 0.42 : -0.44), d.y - H * (nose ? 0.12 : 0), 1);
  }
}

/** Draw one frame: mate first, then the leader, then particles. */
export function drawPets(c: HTMLCanvasElement | null, f: PetFrame, dt: number) {
  if (!c || !c.width || !c.clientWidth) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const dpr = c.width / c.clientWidth;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
  for (const d of f.pets) if (d.on) drawPet(ctx, d, f, dpr, dt);
  f.parts = f.parts.filter((q) => (q.life += dt) < q.max && (q.kind === "spark" || q.y > f.surface + 3));
  for (const q of f.parts) {
    q.x += (q.vx + (q.kind === "bubble" ? Math.sin(q.life * 6 + q.r) * 9 : 0)) * dt;
    q.y += q.vy * dt;
    if (q.kind === "spark") q.vy += 70 * dt;
    const fade = 1 - q.life / q.max;
    ctx.beginPath();
    if (q.kind === "spark") {
      const r = q.r * (0.6 + fade * 0.4);
      ctx.moveTo(q.x, q.y - r);
      ctx.quadraticCurveTo(q.x, q.y, q.x + r, q.y);
      ctx.quadraticCurveTo(q.x, q.y, q.x, q.y + r);
      ctx.quadraticCurveTo(q.x, q.y, q.x - r, q.y);
      ctx.quadraticCurveTo(q.x, q.y, q.x, q.y - r);
      ctx.fillStyle = `rgba(253,224,138,${fade.toFixed(3)})`;
      ctx.fill();
    } else {
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.3 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${(0.8 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

/** HiDPI canvas (dpr ≤ 2) sized by ResizeObserver; preloads every sprite into the module cache. */
export function LivePetCanvas({ canvasRef }: { canvasRef: RefObject<HTMLCanvasElement | null> }) {
  useEffect(() => {
    (Object.keys(PROFILE) as CompanionSpecies[]).forEach((sp) => sprite(srcOf(sp, "swim")));
    sprite(srcOf("sea_otter", "float"));
    sprite(srcOf("sea_otter", "shore"));
    const c = canvasRef.current;
    if (!c) return;
    const ro = new ResizeObserver(([e]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(e.contentRect.width * dpr);
      c.height = Math.round(e.contentRect.height * dpr);
    });
    ro.observe(c);
    return () => ro.disconnect();
  }, [canvasRef]);
  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
