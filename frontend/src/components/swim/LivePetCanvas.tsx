"use client";

/**
 * Crisp 60 FPS Retina canvas renderer for swimming, belly-up kicking, and on-shore pets.
 * Zero alpha cross-fade ghosting: always draws one razor-sharp studio sprite per pose,
 * animated smoothly via 24-strip fluid spine/tail/foot wave deformation, volume-preserving
 * swim propulsion, natural eye blinks / happy `^ ^` expressions, and canvas-native emotes & splashes.
 */
import { useEffect, type RefObject } from "react";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";

export type PetPose = "swim" | "float" | "shore" | "walk" | "climb";
export type PetEmote = "calm" | "happy" | "play" | "sleepy" | "love" | "curious" | "sad";
export type PetDraw = {
  on: boolean; mate: boolean; x: number; y: number; face: number; sx: number; rot: number; pose: PetPose; emote: PetEmote;
  scale: number; speed: number; under: boolean; wake: boolean; swirl: boolean; phase: number;
};
type Particle = {
  kind: "bubble" | "spark" | "drop" | "ring" | "note" | "heart" | "zzz";
  x: number; y: number; vx: number; vy: number; life: number; max: number; r: number;
};
export type PetFrame = { species: CompanionSpecies; accessory: AccessoryId; surface: number; t: number; pets: PetDraw[]; parts: Particle[] };

const N = 24; // silky wave mesh strips
const OVERLAP = 1.6;
const PET_W = 108;
const PLUMP = 1.06;
const PROFILE: Record<CompanionSpecies, { amp: number; freq: number; speed: number }> = {
  // Subtle crisp tail-tip wag only (u > 0.76) — solid hand-drawn body, zero rubbery jelly warping!
  sea_otter: { amp: 3.4, freq: 2.2, speed: 5.2 },
  axolotl: { amp: 5.2, freq: 2.6, speed: 6.0 },
  seal: { amp: 3.0, freq: 2.0, speed: 4.8 },
  penguin: { amp: 0, freq: 1.8, speed: 6.2 },
  capybara: { amp: 0, freq: 1.8, speed: 4.2 },
};
// Exact measured ratios of the 520px studio sprites + 340×399 upright shore frames
const RATIO: Record<string, number> = {
  sea_otter: 337 / 520,
  axolotl: 272 / 520,
  seal: 385 / 520,
  penguin: 432 / 520,
  capybara: 417 / 520,
  float: 321 / 520,
  shore: 399 / 340,
};
const HEAD: Record<string, [number, number]> = {
  sea_otter: [0.27, -0.22],
  axolotl: [0.3, -0.14],
  seal: [0.28, -0.2],
  penguin: [0.24, -0.24],
  capybara: [0.27, -0.22],
  float: [0.27, -0.22],
  shore: [0.04, -0.27],
};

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
  isFloatArt(sp, pose) ? "/pets/sea_otter-float.webp" : isShoreArt(sp, pose) ? "/pets/sea_otter-shore-sheet.webp" : `/pets/${sp}-swim.webp`;

/** Articulated 60 FPS limb parts for Otti (zero ghosting, zero rubber warp — real paddling arms & kicking feet!). */
type RigPart = { src: string; px: number; py: number; deg: (ph: number, t: number, mate: boolean) => number };
const SWIM_RIG: { behind: RigPart[]; body: string; front: RigPart[] } = {
  behind: [
    { src: "/pets/rig/otti-swim-tail.webp", px: 135 / 520, py: 175 / 337, deg: (ph) => Math.sin(ph - 0.6) * 13 },
    { src: "/pets/rig/otti-swim-foot-b.webp", px: 195 / 520, py: 276 / 337, deg: (ph) => Math.sin(ph + Math.PI) * 19 },
    { src: "/pets/rig/otti-swim-foot-f.webp", px: 114 / 520, py: 244 / 337, deg: (ph) => Math.sin(ph) * 20 },
    { src: "/pets/rig/otti-swim-paw-b.webp", px: 424 / 520, py: 246 / 337, deg: (ph) => Math.sin(ph + Math.PI + 0.35) * 21 },
  ],
  body: "/pets/rig/otti-swim-body.webp",
  front: [{ src: "/pets/rig/otti-swim-paw-f.webp", px: 326 / 520, py: 232 / 337, deg: (ph) => Math.sin(ph + 0.35) * 23 }],
};
type Rig = typeof SWIM_RIG;
const part = (sp: string, name: string, x: number, y: number, w: number, h: number, deg: RigPart["deg"]): RigPart => ({
  src: `/pets/rig/${sp}-swim-${name}.webp`, px: x / w, py: y / h, deg,
});
const PI = Math.PI;
/** Every friend gets Otti's articulated rig (cut from its own art) and its own stroke. */
const SWIM_RIGS: Record<CompanionSpecies, Rig> = {
  sea_otter: SWIM_RIG,
  // front crawl: shoulders rotate the arms in big alternating strokes, back legs flutter-kick
  capybara: {
    behind: [
      part("capybara", "leg-bf", 76, 318, 520, 417, (ph) => Math.sin(ph * 2 + PI / 2) * 16),
      part("capybara", "leg-bn", 140, 335, 520, 417, (ph) => Math.sin(ph * 2 - PI / 2) * 16),
      part("capybara", "arm-f", 412, 325, 520, 417, (ph) => -18 + Math.sin(ph + PI) * 42),
      part("capybara", "arm-n", 362, 345, 520, 417, (ph) => -18 + Math.sin(ph) * 42),
    ],
    body: "/pets/rig/capybara-swim-body.webp",
    front: [],
  },
  // newt walk-swim: diagonal leg pairs paddle while the long tail sweeps
  axolotl: {
    behind: [
      part("axolotl", "tail", 235, 135, 520, 272, (ph) => Math.sin(ph - 0.6) * 19),
      part("axolotl", "leg-bf", 178, 192, 520, 272, (ph) => Math.sin(ph * 1.4) * 24),
      part("axolotl", "leg-bn", 240, 208, 520, 272, (ph) => Math.sin(ph * 1.4 + PI) * 24),
      part("axolotl", "leg-ff", 395, 205, 520, 272, (ph) => Math.sin(ph * 1.4 + PI) * 24),
      part("axolotl", "leg-fn", 325, 205, 520, 272, (ph) => Math.sin(ph * 1.4) * 24),
    ],
    body: "/pets/rig/axolotl-swim-body.webp",
    front: [],
  },
  // seal: powerful hind-flipper sweeps, fore-flippers steer
  seal: {
    behind: [
      part("seal", "tail", 125, 215, 520, 385, (ph) => Math.sin(ph) * 22),
      part("seal", "flip-f", 415, 305, 520, 385, (ph) => Math.sin(ph + 0.8 + PI) * 14),
      part("seal", "flip-n", 282, 300, 520, 385, (ph) => Math.sin(ph + 0.8) * 16),
    ],
    body: "/pets/rig/seal-swim-body.webp",
    front: [],
  },
  // penguin "flies" underwater: both wings flap together, both feet kick
  penguin: {
    behind: [
      part("penguin", "foot-a", 74, 338, 520, 432, (ph) => Math.sin(ph * 2) * 20),
      part("penguin", "foot-b", 140, 388, 520, 432, (ph) => Math.sin(ph * 2 + PI) * 20),
      part("penguin", "wing-f", 418, 238, 520, 432, (ph) => Math.sin(ph * 1.5 + 0.3) * 24),
    ],
    body: "/pets/rig/penguin-swim-body.webp",
    front: [part("penguin", "wing-b", 228, 222, 520, 432, (ph) => Math.sin(ph * 1.5) * 26)],
  },
};
const FLOAT_RIG: { behind: RigPart[]; body: string; front: RigPart[] } = {
  behind: [{ src: "/pets/rig/otti-float-tail.webp", px: 128 / 520, py: 255 / 321, deg: (_ph, t, m) => Math.sin(t * 3.8 + (m ? 1.5 : 0)) * 8 }],
  body: "/pets/rig/otti-float-body.webp",
  front: [
    { src: "/pets/rig/otti-float-foot-t.webp", px: 136 / 520, py: 176 / 321, deg: (_ph, t, m) => Math.sin(t * 7.8 + (m ? 1.6 : 0)) * 18 },
    { src: "/pets/rig/otti-float-foot-b.webp", px: 158 / 520, py: 246 / 321, deg: (_ph, t, m) => Math.sin(t * 7.8 + Math.PI + (m ? 1.6 : 0)) * 20 },
  ],
};

function rigReady(rig: Rig): boolean {
  const bImg = sprite(rig.body);
  if (!bImg?.complete || !bImg.naturalWidth) return false;
  for (const p of [...rig.behind, ...rig.front]) {
    const im = sprite(p.src);
    if (!im?.complete || !im.naturalWidth) return false;
  }
  return true;
}

function drawRigPart(ctx: CanvasRenderingContext2D, p: RigPart, W: number, H: number, ph: number, t: number, mate: boolean) {
  const im = sprite(p.src);
  if (!im) return;
  const ax = -W / 2 + p.px * W;
  const ay = -H / 2 + p.py * H;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate((p.deg(ph, t, mate) * Math.PI) / 180);
  ctx.drawImage(im, -ax - W / 2, -ay - H / 2, W, H);
  ctx.restore();
}

/** Drawn size of a pet (CSS px). */
export function petBox(species: CompanionSpecies, scale: number, pose: PetPose = "swim") {
  if (isShoreArt(species, pose)) {
    const w = PET_W * 0.72 * scale;
    return { w, h: w * RATIO.shore * 1.02 };
  }
  const w = PET_W * scale;
  return { w, h: w * (RATIO[isFloatArt(species, pose) ? "float" : species] ?? 0.65) * PLUMP };
}

export const newPetDraw = (mate: boolean): PetDraw => ({
  on: !mate, mate, x: 0, y: 0, face: 1, sx: 1, rot: 0, pose: "swim", emote: "calm", scale: 1, speed: 0, under: true, wake: false, swirl: false, phase: mate ? 1.4 : 0,
});

export function emit(f: PetFrame, kind: "bubble" | "spark" | "note" | "heart" | "zzz", x: number, y: number, n = 1) {
  for (let i = 0; i < n; i++) {
    const R = Math.random;
    if (kind === "spark") {
      f.parts.push({ kind, x: x + (R() - 0.5) * 42, y: y + (R() - 0.5) * 20, vx: (R() - 0.5) * 85, vy: -38 - R() * 58, life: 0, max: 0.7 + R() * 0.45, r: 3 + R() * 3 });
    } else if (kind === "note" || kind === "heart" || kind === "zzz") {
      f.parts.push({ kind, x: x + (R() - 0.5) * 18, y, vx: (R() - 0.5) * 16, vy: -26 - R() * 14, life: 0, max: 1.45 + R() * 0.4, r: 12 + R() * 3 });
    } else {
      f.parts.push({ kind, x, y, vx: (R() - 0.5) * 10, vy: -28 - R() * 24, life: 0, max: 1.8 + R() * 1.4, r: 1.5 + R() * 2.2 });
    }
  }
  if (f.parts.length > 160) f.parts.splice(0, f.parts.length - 160);
}

/** Zero-React-render canvas splash burst (droplets arcing up + expanding surface ripple rings). */
export function emitSplash(f: PetFrame, x: number, surfaceY: number, big = false) {
  const n = big ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const spread = (i / Math.max(1, n - 1) - 0.5) * 2 + (Math.random() - 0.5) * 0.25;
    const speedY = (big ? 165 : 108) + Math.random() * (big ? 95 : 50);
    f.parts.push({
      kind: "drop",
      x: x + spread * (big ? 18 : 11),
      y: surfaceY,
      vx: spread * (big ? 92 : 58),
      vy: -speedY,
      life: 0,
      max: big ? 0.72 : 0.5,
      r: (big ? 3.2 : 2.1) + Math.random() * 2.2,
    });
  }
  f.parts.push({ kind: "ring", x, y: surfaceY + 2, vx: 0, vy: 0, life: 0, max: big ? 0.65 : 0.45, r: big ? 48 : 28 });
  if (big) f.parts.push({ kind: "ring", x, y: surfaceY + 2, vx: 0, vy: 0, life: -0.1, max: 0.72, r: 64 });
  if (f.parts.length > 160) f.parts.splice(0, f.parts.length - 160);
}

const buffers = new WeakMap<PetDraw, HTMLCanvasElement>();
const smoothstep = (u: number) => u * u * (3 - 2 * u);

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

/** Crisp eye blink / happy `^ ^` expression directly on Otti's swimming sprite (exact measured eye coordinates). */
function drawOttiSwimExpression(b: CanvasRenderingContext2D, W: number, H: number, t: number, emote: PetEmote, mate: boolean) {
  const blinkCycle = (t + (mate ? 1.9 : 0)) % 3.8;
  const blinking = blinkCycle > 3.62;
  const joyful = emote === "happy" || emote === "love";
  if (!blinking && !joyful) return;

  const eyes: Array<[number, number]> = [
    [W * 0.247, H * -0.192],
    [W * 0.395, H * -0.168],
  ];
  const rx = W * 0.044;
  const ry = H * 0.068;
  b.save();
  for (const [ex, ey] of eyes) {
    // Soft caramel eyelid matching Otti's face fur
    b.fillStyle = "#E8C39E";
    b.beginPath();
    b.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    b.fill();
    // Crisp dark brown smile / blink curve
    b.strokeStyle = "#3E2415";
    b.lineWidth = Math.max(1.8, W * 0.017);
    b.lineCap = "round";
    b.beginPath();
    if (joyful) {
      b.arc(ex, ey + ry * 0.35, rx * 0.72, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      b.moveTo(ex - rx * 0.65, ey + ry * 0.15);
      b.quadraticCurveTo(ex, ey + ry * 0.55, ex + rx * 0.65, ey + ry * 0.15);
    }
    b.stroke();
  }
  if (joyful) {
    // Extra warm rosy cheeks when happy/petted
    b.fillStyle = "rgba(244,132,148,0.34)";
    b.beginPath();
    b.ellipse(W * 0.21, H * -0.1, W * 0.048, H * 0.04, 0, 0, Math.PI * 2);
    b.ellipse(W * 0.425, H * -0.085, W * 0.042, H * 0.036, 0, 0, Math.PI * 2);
    b.fill();
  }
  b.restore();
}

/**
 * Per-art face map (source px of the drawn frame). ONE shared painter below draws every expression from these,
 * so any change to Otti's face applies to every species & mate — only the measured coordinates differ.
 * eyes: [cx, cy, rx, ry, side(-1 left / 1 right), lid colour override?]; `closed` = art already has ^ ^ eyes.
 */
type FaceMap = {
  w: number; h: number; ink: string; lid?: string; closed?: boolean;
  eyes: Array<[number, number, number, number, -1 | 1, string?]>;
  mouth?: { cx: number; cy: number; rx: number; ry: number; fill: string; fw: number };
  brows: Array<[number, number, number, number]>;
  tear: [number, number];
};
const FACES: Record<string, FaceMap> = {
  shore: {
    w: 340, h: 399, ink: "#4A2A18", lid: "rgb(188,132,92)",
    eyes: [[160, 111, 18, 18, -1], [250, 107, 16, 16, 1]],
    mouth: { cx: 212, cy: 145, rx: 36, ry: 10.5, fill: "rgb(244,225,193)", fw: 13 },
    brows: [[144, 97, 172, 87], [238, 85, 264, 94]], tear: [146, 134],
  },
  capybara: {
    w: 520, h: 417, ink: "#3E2415", closed: true,
    eyes: [[370, 163, 22, 9, -1, "rgb(220,167,111)"], [458, 189, 8, 6, 1, "rgb(173,127,92)"]],
    mouth: { cx: 442, cy: 246, rx: 32, ry: 10, fill: "rgb(203,154,105)", fw: 13 },
    brows: [[350, 146, 378, 139], [449, 172, 466, 178]], tear: [352, 182],
  },
  axolotl: {
    w: 520, h: 272, ink: "#5A2E35", lid: "rgb(251,224,217)",
    eyes: [[360, 112, 13, 15, -1], [451, 109, 11, 13, 1]],
    mouth: { cx: 409, cy: 145, rx: 42, ry: 17, fill: "rgb(252,230,223)", fw: 14 },
    brows: [[344, 93, 370, 86], [443, 85, 465, 92]], tear: [352, 132],
  },
  seal: {
    w: 520, h: 385, ink: "#3E2A20", lid: "rgb(252,245,227)",
    eyes: [[396, 160, 17, 19, -1], [474, 152, 12, 15, 1]],
    mouth: { cx: 443, cy: 195, rx: 29, ry: 8, fill: "rgb(241,233,215)", fw: 12 },
    brows: [[378, 136, 404, 128], [466, 128, 488, 135]], tear: [384, 184],
  },
  penguin: {
    w: 520, h: 432, ink: "#26303F", lid: "rgb(254,249,235)",
    eyes: [[322, 165, 15, 18, -1], [416, 166, 11, 16, 1]],
    brows: [[304, 142, 332, 134], [408, 136, 430, 143]], tear: [310, 190],
  },
};

/** Shared sad face for any pet art: worried brows, droopy lids, frown (art smile softly covered), sliding tear. */
function drawSadFace(b: CanvasRenderingContext2D, F: FaceMap, W: number, H: number, t: number) {
  const P = (x: number, y: number): [number, number] => [-W / 2 + (x / F.w) * W, -H / 2 + (y / F.h) * H];
  const k = W / F.w;
  const curve = (a: [number, number], c: [number, number], z: [number, number]) => {
    b.beginPath();
    b.moveTo(...P(...a));
    b.quadraticCurveTo(...P(...c), ...P(...z));
    b.stroke();
  };
  b.save();
  // 1) soft-edged patches that hide the painted smile / happy eyes
  b.filter = `blur(${Math.max(0.5, 1.0 * k).toFixed(2)}px)`;
  if (F.mouth) {
    b.fillStyle = F.mouth.fill;
    b.beginPath();
    b.ellipse(...P(F.mouth.cx, F.mouth.cy), F.mouth.rx * k, F.mouth.ry * k, 0, 0, Math.PI * 2);
    b.fill();
  }
  for (const [cx, cy, rx, ry, o, lid] of F.eyes) {
    b.fillStyle = lid ?? F.lid ?? "#000";
    b.beginPath();
    if (F.closed) {
      b.ellipse(...P(cx, cy), (rx + 2) * k, (ry + 2) * k, 0, 0, Math.PI * 2);
    } else {
      // droopy upper lid: outer corner sags lower than the inner one
      const yi = cy - ry * 0.55;
      const yo = cy - ry * 0.05;
      b.moveTo(...P(cx - rx - 2, cy - ry - 4));
      b.lineTo(...P(cx + rx + 2, cy - ry - 4));
      b.lineTo(...P(cx + rx + 2, o > 0 ? yo : yi));
      b.lineTo(...P(cx - rx - 2, o < 0 ? yo : yi));
      b.closePath();
    }
    b.fill();
  }
  b.filter = "none";
  // 2) crisp ink: frown, sad closed eyes, worried brows (inner ends raised)
  b.strokeStyle = F.ink;
  b.lineCap = "round";
  b.lineWidth = Math.max(1.3, 3.4 * k);
  if (F.mouth) {
    const m = F.mouth;
    const y = m.cy + m.ry * 0.55;
    curve([m.cx - m.fw, y], [m.cx, m.cy - m.ry * 0.75], [m.cx + m.fw, y]);
  }
  if (F.closed) for (const [cx, cy, rx, ry, o] of F.eyes) curve([cx - o * rx, cy - ry * 0.4], [cx + o * rx * 0.2, cy - ry * 0.9], [cx + o * rx, cy + ry * 0.6]);
  b.lineWidth = Math.max(1.2, 3.2 * k);
  b.beginPath();
  for (const [x1, y1, x2, y2] of F.brows) {
    b.moveTo(...P(x1, y1));
    b.lineTo(...P(x2, y2));
  }
  b.stroke();
  // 3) slowly sliding tear
  const u = (t % 2.6) / 2.6;
  const [tx, ty] = P(F.tear[0], F.tear[1] - 6 + u * F.h * 0.055);
  const r = Math.max(1.6, 5 * k);
  b.globalAlpha = Math.min(1, u * 5) * (1 - u * 0.6);
  b.fillStyle = "#7CC8F0";
  b.beginPath();
  b.moveTo(tx, ty - r * 1.4);
  b.quadraticCurveTo(tx + r, ty + r * 0.2, tx, ty + r * 0.8);
  b.quadraticCurveTo(tx - r, ty + r * 0.2, tx, ty - r * 1.4);
  b.fill();
  b.restore();
}

function drawPet(ctx: CanvasRenderingContext2D, d: PetDraw, f: PetFrame, dpr: number, dt: number) {
  const float = d.pose === "float";
  const land = d.pose === "shore" || d.pose === "walk" || d.pose === "climb";
  const shoreArt = isShoreArt(f.species, d.pose);
  // Four-legged crawl (climbing out, or a non-otter walking the sand): limbs step, body barely bobs
  const crawl = d.pose === "climb" || (d.pose === "walk" && !shoreArt);
  const floatArt = isFloatArt(f.species, d.pose);
  const img = sprite(srcOf(f.species, d.pose));
  if (!img?.complete || !img.naturalWidth) return;

  const sc = d.scale * (d.mate ? 0.84 : 1);
  const { w: W, h: H } = petBox(f.species, sc, d.pose);
  const prof = PROFILE[f.species] ?? PROFILE.sea_otter;
  const effort = land ? 0.55 : float ? 0.85 : Math.min(1.55, 0.7 + d.speed / 160);
  d.phase += dt * prof.speed * effort;
  const amp = land ? 0 : float ? 3.8 * sc : prof.amp * sc;
  const s = (shoreArt ? PET_W * sc : W) / 120;

  // Single crisp frame index for Otti's 4-frame shore sheet (ZERO alpha cross-fade ghosting!)
  let frameX = 0;
  let srcFrameW = img.naturalWidth;
  let waving = false;
  if (shoreArt) {
    srcFrameW = img.naturalWidth / 4;
    let idx = 0;
    if (d.emote === "sad") {
      idx = 0; // sits still, no waving — the sad overlay is measured on frame 0
    } else if (d.pose === "walk") {
      idx = Math.floor(f.t * 4.4 + (d.mate ? 1 : 0)) % 2 === 0 ? 2 : 3;
    } else {
      const cyc = (f.t + (d.mate ? 1.8 : 0)) % 3.8;
      idx = cyc > 2.0 ? 1 : 0;
      waving = idx === 1;
    }
    frameX = idx * srcFrameW;
  }

  // Reusable offscreen buffer for clean strip wave + accessories + rim light
  const pad = Math.ceil(amp + 28 * s);
  const [bw, bh] = [W + pad * 2, H + pad * 2];
  let buf = buffers.get(d);
  if (!buf) {
    buf = document.createElement("canvas");
    buffers.set(d, buf);
  }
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

  // Gentle natural breathing (zero rubbery stretching!)
  const surge = d.pose === "swim" ? 1 + 0.012 * Math.sin(d.phase) : 1;
  const breath = land
    ? 1 + 0.018 * Math.sin(f.t * 2.4 + (d.mate ? 1.4 : 0))
    : float
      ? 1 + 0.016 * Math.sin(f.t * 2.2)
      : 1 / surge;

  b.save();
  b.translate(0, (-H * (breath - 1)) / 2);
  b.scale(surge, breath);
  const ih = img.naturalHeight;
  const wantRig = land && !crawl ? null : float ? (f.species === "sea_otter" ? FLOAT_RIG : null) : SWIM_RIGS[f.species];
  const useRig = wantRig && rigReady(wantRig) ? wantRig : null;
  if (useRig) {
    // True 60 FPS articulated bone rig: back limbs → crisp solid body → front limbs!
    const bodyImg = sprite(useRig.body)!;
    for (const part of useRig.behind) drawRigPart(b, part, W, H, d.phase, f.t, d.mate);
    b.drawImage(bodyImg, -W / 2, -H / 2, W, H);
    for (const part of useRig.front) drawRigPart(b, part, W, H, d.phase, f.t, d.mate);
  } else if (amp <= 0.1) {
    b.drawImage(img, frameX, 0, srcFrameW, ih, -W / 2, -H / 2, W, H);
  } else {
    const sw = srcFrameW / N;
    const dw = W / N;
    for (let i = 0; i < N; i++) {
      const u = 1 - (i + 0.5) / N;
      let dy = 0;
      if (float) {
        const footZone = Math.max(0, (u - 0.72) / 0.28);
        dy = amp * footZone * footZone * Math.sin(f.t * 8.5 + (d.mate ? 1.6 : 0));
      } else {
        const tailZone = Math.max(0, (u - 0.74) / 0.26);
        dy = amp * tailZone * tailZone * Math.sin(u * prof.freq - d.phase);
      }
      const sx0 = frameX + i * sw;
      const sW = Math.min(sw + (OVERLAP * sw) / dw, frameX + srcFrameW - sx0);
      b.drawImage(img, sx0, 0, sW, ih, -W / 2 + i * dw, -H / 2 + dy, (sW * dw) / sw, H);
    }
  }

  // Live facial expression overlay on swimming Otti
  if (f.species === "sea_otter" && d.pose === "swim") {
    drawOttiSwimExpression(b, W, H, f.t, d.emote, d.mate);
  }
  // Sad face on the dry beach: every species & mate shares one painter (Otti uses its upright shore frame)
  const face = d.emote === "sad" && !floatArt ? FACES[shoreArt ? "shore" : f.species] : undefined;
  if (face && (shoreArt || f.species !== "sea_otter")) drawSadFace(b, face, W, H, f.t + (d.mate ? 1.3 : 0));
  b.restore();

  const [hx, hy] = HEAD[shoreArt ? "shore" : floatArt ? "float" : f.species] ?? HEAD.sea_otter;
  if (d.mate) overlay(b, "sakura", W * (hx + 0.08), H * (hy - 0.16), s);
  else if (f.accessory !== "none" && f.accessory !== "boba_float") overlay(b, f.accessory, W * hx, H * hy, s);

  // Sunlit caustic rim highlight
  b.globalCompositeOperation = "source-atop";
  const g = b.createLinearGradient(0, -H / 2, 0, 0);
  const a = 0.12 + 0.06 * Math.sin(f.t * 1.7 + d.x * 0.012);
  g.addColorStop(0, `rgba(255,246,214,${a.toFixed(3)})`);
  g.addColorStop(1, "rgba(255,246,214,0)");
  b.fillStyle = g;
  b.fillRect(-bw / 2, -bh / 2, bw, bh);
  b.globalCompositeOperation = "source-over";

  // Soft contact / underwater shadow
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

  // Place & orient smoothly
  const walkStep = d.pose === "walk" && shoreArt ? Math.sin(f.t * 8.6 + (d.mate ? 1.6 : 0)) : 0;
  const bobY = crawl
    ? -Math.abs(Math.sin(d.phase)) * 1.4 * sc
    : walkStep
      ? -Math.abs(walkStep) * 4.8 * sc
      : float
        ? Math.sin(f.t * 2.2 + (d.mate ? 1 : 0)) * 2.5
        : 0;
  const landTilt = crawl ? Math.sin(d.phase) * 0.03 : walkStep ? walkStep * 0.065 : waving ? Math.sin(f.t * 9.0) * 0.05 : 0;
  const floatTilt = float ? Math.sin(f.t * 2.0 + (d.mate ? 1.3 : 0)) * 0.075 - (floatArt ? 0 : 0.14 * d.face) : 0;
  ctx.save();
  ctx.translate(d.x, d.y + bobY);
  ctx.rotate(d.rot + landTilt + floatTilt);
  ctx.scale(d.face * Math.max(0.86, d.sx), 1);

  if (d.wake && d.under && d.speed > 55) {
    const k = Math.min(1, (d.speed - 55) / 110);
    const L = 28 + Math.min(76, d.speed * 0.25);
    const tx = -W * 0.46;
    ctx.lineCap = "round";
    [-1, 1].forEach((side, i) => {
      ctx.beginPath();
      ctx.moveTo(tx, side * 4 * sc);
      ctx.quadraticCurveTo(tx - L * 0.5, side * 6 * sc + Math.sin(f.t * 8 + i) * 6, tx - L, side * 11 * sc);
      ctx.strokeStyle = `rgba(255,255,255,${(0.32 * k).toFixed(3)})`;
      ctx.lineWidth = (i ? 1.5 : 2.8) * sc;
      ctx.stroke();
    });
  }
  ctx.drawImage(buf, -bw / 2, -bh / 2, bw, bh);
  ctx.restore();

  // Playful kicking foot splashes & cheerful music notes during belly-up backstroke!
  if (float) {
    if (Math.random() < 4.5 * dt) {
      const fx = d.x - d.face * W * 0.36;
      f.parts.push({
        kind: "drop",
        x: fx + (Math.random() - 0.5) * 14,
        y: f.surface + 2,
        vx: -d.face * (24 + Math.random() * 34),
        vy: -(52 + Math.random() * 44),
        life: 0,
        max: 0.46,
        r: 1.8 + Math.random() * 1.8,
      });
    }
    if (!d.mate && Math.random() < 0.75 * dt) {
      emit(f, "note", d.x + d.face * W * 0.28, d.y - H * 0.42, 1);
    }
  }

  // Subtle ambient emotes so Otti always feels expressive & alive
  if (!d.mate) {
    if (d.emote === "love" && Math.random() < 2.2 * dt) emit(f, "heart", d.x + d.face * W * 0.2, d.y - H * 0.48, 1);
    else if (d.emote === "sleepy" && Math.random() < 0.55 * dt) emit(f, "zzz", d.x + d.face * W * 0.18, d.y - H * 0.45, 1);
    else if (d.pose === "walk" && Math.random() < 0.6 * dt) emit(f, "note", d.x, d.y - H * 0.48, 1);
  }

  const rate = d.swirl ? 14 : d.wake ? 4.5 : 0.9;
  if (d.under && Math.random() < rate * dt) {
    const nose = Math.random() < 0.5;
    emit(f, "bubble", d.x + d.face * W * (nose ? 0.42 : -0.44), d.y - H * (nose ? 0.12 : 0), 1);
  }
}

/** Draw one 60 FPS frame: mate, leader, and all canvas particles & emotes. */
export function drawPets(c: HTMLCanvasElement | null, f: PetFrame, dt: number) {
  if (!c || !c.width || !c.clientWidth) return;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  const dpr = c.width / c.clientWidth;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
  for (const d of f.pets) if (d.on) drawPet(ctx, d, f, dpr, dt);

  f.parts = f.parts.filter((q) => (q.life += dt) < q.max && (q.kind !== "bubble" || q.y > f.surface + 3));
  for (const q of f.parts) {
    if (q.life < 0) continue;
    const u = q.life / q.max;
    const fade = 1 - u;
    if (q.kind === "ring") {
      const rx = q.r * (0.25 + 0.75 * smoothstep(u));
      ctx.beginPath();
      ctx.ellipse(q.x, q.y, rx, rx * 0.22, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${(0.75 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.8 * fade + 0.6;
      ctx.stroke();
      continue;
    }
    q.x += (q.vx + (q.kind === "bubble" || q.kind === "note" || q.kind === "zzz" ? Math.sin(q.life * 5 + q.r) * 9 : 0)) * dt;
    q.y += q.vy * dt;
    if (q.kind === "spark") q.vy += 70 * dt;
    if (q.kind === "drop") q.vy += 420 * dt;

    if (q.kind === "note" || q.kind === "heart" || q.kind === "zzz") {
      ctx.save();
      ctx.globalAlpha = Math.min(1, u * 4) * fade;
      ctx.font = `700 ${Math.round(q.r)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = q.kind === "heart" ? "#F43F5E" : q.kind === "note" ? "#0E8A9D" : "#5B7280";
      ctx.fillText(q.kind === "heart" ? "♥" : q.kind === "note" ? "♪" : "zZ", q.x, q.y);
      ctx.restore();
      continue;
    }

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
    } else if (q.kind === "drop") {
      ctx.arc(q.x, q.y, q.r * (0.5 + 0.5 * fade), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.88 * fade).toFixed(3)})`;
      ctx.fill();
    } else {
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${(0.32 * fade).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${(0.8 * fade).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

export function LivePetCanvas({ canvasRef }: { canvasRef: RefObject<HTMLCanvasElement | null> }) {
  useEffect(() => {
    (Object.keys(PROFILE) as CompanionSpecies[]).forEach((sp) => sprite(srcOf(sp, "swim")));
    sprite(srcOf("sea_otter", "float"));
    sprite(srcOf("sea_otter", "shore"));
    for (const rig of [...Object.values(SWIM_RIGS), FLOAT_RIG]) {
      sprite(rig.body);
      for (const p of [...rig.behind, ...rig.front]) sprite(p.src);
    }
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
