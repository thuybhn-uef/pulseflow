"use client";

/**
 * PulseFlow V10–V11 — fullscreen 3D Dream World / Sanctuary.
 * V11: the pet (and its mate) live the shared autonomous otter routine — gliding, belly-up floating,
 * sitting on the island sand, waddling out on the wooden dock and diving in with a splash.
 * A cozy lofi focus companion: open lagoon to the horizon, 3 times of day, the active pet gliding a
 * figure-8 up front with unlocked buddies in the back, plus a tiny HUD (timer, sound, pour, pet).
 * Reuses the clay rigs, habitat props & glide choreography from aquarium3d.tsx.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Droplet, Eye, EyeOff, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX, Waves, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useLanguage } from "@/lib/i18n";
import { PRESETS, Soundscape } from "@/lib/soundscapes";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import {
  add,
  clay,
  createHabitatProps,
  createPetLife,
  createPetRig,
  disposeObject3D,
  emit,
  fish,
  gloss,
  grp,
  habitatTheme,
  heartGeometry,
  pool,
  swimmer,
  waveAt,
  type Aquarium3DAction,
  type Habitat,
  type PetCommand,
  type PetFx,
  type PetLife,
  type PetWorld,
  type Rig,
  type ShoreSpots,
} from "./aquarium3d";
import { fmtClock, type FocusTimer } from "./desk";
import { BEHAVIOR_ACTIONS, PAIR_INFO, speciesName } from "./otti";

export type DreamTime = "morning" | "sunset" | "night";
type DreamAction = Aquarium3DAction;
const DREAM_CMD: Record<DreamAction, PetCommand> = { pet: "pet", glide: "glide_arc", backstroke: "backstroke_float", shore: "shore_sit", dock: "dock_jump" };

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
const PALETTES: Record<DreamTime, Palette> = {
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

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const dreamWater = (pct: number) => 1.25 + 0.75 * clamp(pct / 100, 0, 1);
const PET_SCALE_DREAM = 1.05;

/* ---------------- scene builders ---------------- */

function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildIsland(habitat: HabitatId, waterTop: number) {
  const g = new THREE.Group();
  g.position.set(-5.2, 0, -4.6);
  const S = new THREE.SphereGeometry(1, 28, 18);
  const th = habitatTheme(habitat);
  // wide gentle sand apron under the two mounds (stays below the sit spots, so waypoints are unchanged)
  add(g, S, clay(th.sand, 0.92), [0.3, waterTop - 0.75, 0.3], [3.4, 0.75, 2.9]);
  add(g, S, clay(th.sand, 0.9), [0, waterTop - 0.55, 0], [2.6, 0.9, 2.1]);
  add(g, S, clay(th.slab, 0.85), [0.9, waterTop - 0.6, 0.7], [1.4, 0.75, 1.1]);
  /** Sand height (island-local) on top of the two mounds. */
  const ground = (x: number, z: number) => {
    const e = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
      const q = 1 - ((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2;
      return q > 0 ? cy + sy * Math.sqrt(q) : -Infinity;
    };
    return Math.max(e(0, waterTop - 0.55, 0, 2.6, 0.9, 2.1), e(0.9, waterTop - 0.6, 0.7, 1.4, 0.75, 1.1));
  };
  // wooden dock reaching toward the lagoon centre
  const wood = clay("#9A6B43", 0.8), woodDark = clay("#734D2E", 0.85);
  const dock = grp(g, [1.6, waterTop + 0.18, 1.3]);
  dock.rotation.y = -0.75;
  for (let i = 0; i < 7; i++) add(dock, new THREE.BoxGeometry(0.95, 0.08, 0.3), i % 2 ? wood : woodDark, [0, 0, i * 0.34]);
  for (const [x, z] of [[-0.42, 0.3], [0.42, 0.3], [-0.42, 2.1], [0.42, 2.1]] as const)
    add(dock, new THREE.CylinderGeometry(0.06, 0.07, 1.6, 10), woodDark, [x, -0.7, z]);

  // lantern: a wooden post everywhere, a stone toro in the koi pond
  const lanternGlass = new THREE.MeshStandardMaterial({ color: "#FFE2A0", emissive: "#FFB347", emissiveIntensity: 0, roughness: 0.4 });
  const lanternPos = new THREE.Vector3();
  if (habitat === "koi_pond") {
    const stone = clay("#9C9A90", 0.95);
    const toro = grp(g, [0.4, waterTop + 0.2, 0.2]);
    add(toro, new THREE.CylinderGeometry(0.32, 0.4, 0.18, 6), stone, [0, 0.09, 0]);
    add(toro, new THREE.CylinderGeometry(0.1, 0.12, 0.7, 8), stone, [0, 0.5, 0]);
    add(toro, new THREE.BoxGeometry(0.42, 0.34, 0.42), lanternGlass, [0, 1.02, 0]);
    add(toro, new THREE.ConeGeometry(0.42, 0.3, 4), stone, [0, 1.34, 0], [1, 1, 1], [0, Math.PI / 4, 0]);
    lanternPos.set(0.4, waterTop + 1.22, 0.2);
  } else {
    const post = grp(g, [0.5, waterTop + 0.15, 0.4]);
    add(post, new THREE.CylinderGeometry(0.06, 0.08, 1.9, 10), woodDark, [0, 0.95, 0]);
    add(post, new THREE.BoxGeometry(0.5, 0.06, 0.06), woodDark, [0.22, 1.85, 0]);
    add(post, new THREE.BoxGeometry(0.24, 0.3, 0.24), lanternGlass, [0.42, 1.6, 0]);
    add(post, new THREE.ConeGeometry(0.2, 0.14, 4), woodDark, [0.42, 1.82, 0], [1, 1, 1], [0, Math.PI / 4, 0]);
    lanternPos.set(0.92, waterTop + 1.75, 0.4);
  }
  const light = new THREE.PointLight("#FFB35C", 0, 10, 1);
  light.position.copy(lanternPos);
  g.add(light);

  if (habitat === "sunlit_cove" || habitat === "coral_reef") {
    // curved palm
    const trunk = clay("#A77B4F", 0.8);
    let parent: THREE.Object3D = grp(g, [-0.8, waterTop + 0.2, -0.3]);
    for (let i = 0; i < 7; i++) {
      const seg = grp(parent, [0, i ? 0.42 : 0, 0]);
      seg.rotation.z = 0.09;
      add(seg, new THREE.CylinderGeometry(0.11 - i * 0.008, 0.13 - i * 0.008, 0.44, 10), trunk, [0, 0.21, 0]);
      parent = seg;
    }
    // 9 lush arched fronds: each rises, then droops at the tip
    const leaf = clay("#3E9B5B", 0.55), leaf2 = clay("#56B26E", 0.55);
    for (let i = 0; i < 9; i++) {
      const fr = grp(parent, [0, 0.42, 0]);
      fr.rotation.set(0, (i / 9) * Math.PI * 2 + 0.2 * Math.sin(i * 2.3), 0.12 * Math.cos(i * 1.7));
      const m = i % 2 ? leaf : leaf2;
      add(fr, S, m, [0.45, 0.02, 0], [0.55, 0.05, 0.17], [0, 0, 0.12]);
      add(fr, S, m, [1.02, -0.2, 0], [0.45, 0.04, 0.14], [0, 0, -0.55]);
      add(fr, S, m, [1.38, -0.5, 0], [0.22, 0.03, 0.08], [0, 0, -1.0]);
    }
    const nut = clay("#7A5230", 0.6);
    for (const [x, z] of [[0.08, 0.06], [-0.07, 0.07], [0.0, -0.09]] as const) add(parent, S, nut, [x, 0.32, z], [0.1, 0.1, 0.1]);
    for (const [x, z, s] of [[1.6, -0.6, 0.35], [-1.7, 0.8, 0.28]] as const) add(g, S, clay("#B8B2A6", 0.6), [x, waterTop - 0.02, z], [s, s * 0.6, s * 0.8]);
  } else if (habitat === "onsen_bamboo") {
    // tiny bamboo pavilion
    const bamboo = clay("#6DAA4F", 0.5), roof = clay("#5A3B2A", 0.8);
    for (const [x, z] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]] as const)
      add(g, new THREE.CylinderGeometry(0.07, 0.08, 1.8, 10), bamboo, [x - 0.6, waterTop + 1.0, z - 0.2]);
    add(g, new THREE.ConeGeometry(1.75, 0.8, 4), roof, [-0.6, waterTop + 2.25, -0.2], [1, 1, 1], [0, Math.PI / 4, 0]);
  } else if (habitat === "aurora_lagoon") {
    const crystal = new THREE.MeshStandardMaterial({ color: "#B9FFF0", emissive: "#5BF5C8", emissiveIntensity: 1.1, roughness: 0.2, metalness: 0.1 });
    const crystal2 = new THREE.MeshStandardMaterial({ color: "#E2CCFF", emissive: "#A87BFF", emissiveIntensity: 1.1, roughness: 0.2 });
    for (const [x, z, s, m] of [[-0.9, -0.2, 0.55, crystal], [-0.4, -0.6, 0.38, crystal2], [-1.3, 0.4, 0.32, crystal2], [1.4, -0.5, 0.3, crystal]] as const)
      add(g, new THREE.OctahedronGeometry(1, 0), m, [x, waterTop + s * 0.9, z], [s * 0.6, s * 1.6, s * 0.6], [0.1, x, 0.15]);
  }
  // coastal grass tufts along the sand edge (clear of the sit spots and the dock path)
  const grass = clay(habitat === "aurora_lagoon" ? "#5BC8A8" : "#6DAA4F", 0.5);
  const blade = new THREE.ConeGeometry(0.035, 0.42, 5);
  for (const [x, z] of [[-1.7, -0.9], [-0.3, -1.6], [1.9, -0.5], [-2.1, 0.5], [-0.6, 1.5], [0.9, -1.3]] as const) {
    const y = ground(x, z);
    if (!Number.isFinite(y)) continue;
    for (const k of [-1, 0, 1]) add(g, blade, grass, [x + k * 0.06, y + 0.16, z + 0.03 * k], [1, 1, 1], [0.1 * k, 0, 0.3 * k]);
  }

  // waypoints in world space: the otter sits on this sand and walks these planks
  g.updateMatrixWorld(true);
  const W = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(new THREE.Vector3(x, y, z));
  const sit = W(g, 1.0, ground(1.0, 0.55), 0.55);
  const shore: ShoreSpots = {
    sit,
    sit2: W(g, 1.35, ground(1.35, 1.05), 1.05),
    face: Math.atan2(-sit.x, 2 - sit.z),
    entry: W(g, 2.3, 0, 1.85),
    dockBase: W(dock, 0, 0.04, 0.15),
    dockTip: W(dock, 0, 0.04, 2.0),
    landing: W(dock, 0, 0, 3.6),
    lantern: g.localToWorld(lanternPos.clone()),
  };
  return { group: g, light, lanternGlass, shore };
}

function buildSky() {
  const sky = new THREE.Group();
  const rand = seededRand(7);
  // stars on a dome (no fog so they stay crisp)
  const N = 420;
  const pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, e = 0.08 + rand() * 1.3, r = 46;
    pts.set([Math.cos(a) * Math.cos(e) * r, 4 + Math.sin(e) * r * 0.75, Math.sin(a) * Math.cos(e) * r], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
  const starMat = new THREE.PointsMaterial({ color: "#FFFFFF", size: 0.35, transparent: true, opacity: 0, depthWrite: false, fog: false });
  sky.add(new THREE.Points(starGeo, starMat));

  // aurora ribbons: a soft feathered texture so they read as glowing curtains, not flat sheets
  const tex = document.createElement("canvas");
  tex.width = tex.height = 64;
  const g2 = tex.getContext("2d");
  if (g2) {
    const v = g2.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0, "rgba(255,255,255,0)");
    v.addColorStop(0.6, "rgba(255,255,255,1)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = v;
    g2.fillRect(0, 0, 64, 64);
    g2.globalCompositeOperation = "destination-in";
    const h = g2.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, "rgba(255,255,255,0)");
    h.addColorStop(0.25, "rgba(255,255,255,1)");
    h.addColorStop(0.75, "rgba(255,255,255,1)");
    h.addColorStop(1, "rgba(255,255,255,0)");
    g2.fillStyle = h;
    g2.fillRect(0, 0, 64, 64);
  }
  const auroraMap = new THREE.CanvasTexture(tex);
  const auroras = (
    [
      ["#5BF5C8", 15, -34, 0],
      ["#A87BFF", 18, -38, 2],
      ["#7FE3FF", 13, -30, 4],
    ] as const
  ).map(([c, y, z, ph]) => {
    const geo = new THREE.PlaneGeometry(70, 5, 90, 1);
    const base = Float32Array.from(geo.attributes.position.array as Float32Array);
    const mat = new THREE.MeshBasicMaterial({ color: c, map: auroraMap, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, y, z);
    sky.add(m);
    return { geo, base, mat, ph };
  });

  // sun / moon disc
  const discMat = new THREE.MeshBasicMaterial({ color: "#FFF7DD", fog: false, transparent: true, opacity: 0.95 });
  const disc = new THREE.Mesh(new THREE.SphereGeometry(4, 32, 20), discMat);
  sky.add(disc);

  // soft radial glow halo behind the sun / moon disc
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const gg = glowCanvas.getContext("2d");
  if (gg) {
    const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,0.9)");
    r.addColorStop(0.25, "rgba(255,255,255,0.45)");
    r.addColorStop(0.6, "rgba(255,255,255,0.12)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = r;
    gg.fillRect(0, 0, 128, 128);
  }
  const glowMap = new THREE.CanvasTexture(glowCanvas);
  const haloMat = new THREE.SpriteMaterial({ map: glowMap, color: "#FFF7DD", transparent: true, opacity: 0.75, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(30);
  sky.add(halo);

  // painterly Ghibli cumulus: 3 baked textures on billboards spread evenly around the whole sky ring
  const cloudMaps = [11, 23, 37].map(cloudTexture);
  const cloudMat = cloudMaps.map((map) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.95, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const N_CLOUDS = 12;
  const clouds = Array.from({ length: N_CLOUDS }, (_, i) => {
    const w = 15 + rand() * 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), cloudMat[i % 3]);
    m.renderOrder = -1;
    sky.add(m);
    return { m, a: (i / N_CLOUDS) * Math.PI * 2 + (rand() - 0.5) * 0.3, r: 56 + rand() * 18, y: 11 + rand() * 7, v: 0.007 + rand() * 0.004 };
  });

  // misty coastal hill ring near the horizon: a far pale layer + a nearer deeper one
  const hills = [96, 86].map((R0, layer) => {
    const segs = 180;
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const idx: number[] = [];
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const R = R0 + 3 * Math.sin(a * 3 + layer * 1.3);
      const h = 3.6 + layer * 0.6 + 1.6 * Math.max(0, Math.sin(a * 5 + layer * 2.1)) ** 1.5 + 0.9 * Math.sin(a * 11 + layer) + 0.5 * Math.sin(a * 23 + 0.7 * layer);
      pos.set([Math.cos(a) * R, 0, Math.sin(a) * R, Math.cos(a) * R, Math.max(1.6, h), Math.sin(a) * R], k * 6);
      if (k < segs) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: "#9FC7B0", fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -1;
    sky.add(mesh);
    return { mat, mix: layer ? 0.42 : 0.24 };
  });
  return { sky, starMat, auroras, disc, discMat, halo, haloMat, cloudMat, clouds, hills, textures: [auroraMap, glowMap, ...cloudMaps] };
}

/** A soft flat-bottomed cumulus dome (512x256): layered radial puffs, feathered edges, no grey shading. */
function cloudTexture(seed: number) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  if (g) {
    const rand = seededRand(seed);
    const base = 206;
    const n = 7 + (seed % 3);
    const puffs = Array.from({ length: n }, (_, i) => {
      const x = 92 + (i / (n - 1)) * 328 + (rand() - 0.5) * 30;
      const mid = 1 - Math.abs(x - 256) / 210;
      const r = 42 + Math.max(0, mid) * 62 + rand() * 18;
      return { x, y: base - r * 0.5 - Math.max(0, mid) * 34 - rand() * 12, r };
    });
    // airy pastel blue-white body
    for (const q of puffs) {
      const gr = g.createRadialGradient(q.x, q.y, q.r * 0.15, q.x, q.y, q.r);
      gr.addColorStop(0, "rgba(246,251,254,0.95)");
      gr.addColorStop(0.6, "rgba(230,243,250,0.8)");
      gr.addColorStop(1, "rgba(230,243,250,0)");
      g.fillStyle = gr;
      g.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2);
    }
    // luminous white sun-kissed tops
    for (const q of puffs) {
      const hx = q.x - q.r * 0.12, hy = q.y - q.r * 0.32, hr = q.r * 0.72;
      const gr = g.createRadialGradient(hx, hy, 0, hx, hy, hr);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.55, "rgba(255,255,255,0.55)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    // flat, softly feathered base
    g.globalCompositeOperation = "destination-out";
    const cut = g.createLinearGradient(0, base - 26, 0, base + 8);
    cut.addColorStop(0, "rgba(0,0,0,0)");
    cut.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = cut;
    g.fillRect(0, base - 26, 512, 256 - base + 26);
    // feather the far left/right ends
    for (const [x0, x1] of [[0, 70], [512, 442]] as const) {
      const side = g.createLinearGradient(x0, 0, x1, 0);
      side.addColorStop(0, "rgba(0,0,0,1)");
      side.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = side;
      g.fillRect(Math.min(x0, x1), 0, 70, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFireflies(parent: THREE.Object3D) {
  const rand = seededRand(31);
  const geo = new THREE.SphereGeometry(1, 10, 8);
  return Array.from({ length: 25 }, (_, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: "#FFD86B", transparent: true, opacity: 0, depthWrite: false, fog: false });
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return { m, mat, x: (rand() - 0.5) * 16, z: -7 + rand() * 9, y: 2.4 + rand() * 2.4, ph: i * 1.37 };
  });
}

/* ---------------- 3D canvas ---------------- */

type SceneProps = {
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  buddies: CompanionSpecies[];
  mood: string;
  waterPct: number;
  time: DreamTime;
  action: { kind: DreamAction; key: number } | null;
  drinkKey: number;
  paired: boolean;
  onPet: () => void;
  onFail: () => void;
};

function DreamScene(props: SceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  useEffect(() => {
    live.current = props;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      live.current.onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab;";
    host.appendChild(canvas);
    const onLost = (e: Event) => {
      e.preventDefault();
      live.current.onFail();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(PALETTES[live.current.time].fog, PALETTES[live.current.time].fogDensity);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 140);
    const target = new THREE.Vector3(0, 1.7, 0);

    const pal0 = PALETTES[live.current.time];
    const hemi = new THREE.HemisphereLight(pal0.hemi[0], pal0.hemi[1], pal0.hemi[2]);
    const sun = new THREE.DirectionalLight(pal0.sun[0], pal0.sun[1]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    const fill = new THREE.DirectionalLight("#BFE3FF", 0.4);
    fill.position.set(-6, 4, 6);
    scene.add(hemi, sun, sun.target, fill);

    // seabed + open lagoon (50×36 animated wave mesh)
    const seabedMat = clay(habitatTheme(live.current.habitat).sand, 0.92);
    const seabed = new THREE.Mesh(new THREE.PlaneGeometry(260, 190), seabedMat);
    seabed.rotation.x = -Math.PI / 2;
    seabed.receiveShadow = true;
    scene.add(seabed);
    const waterGeo = new THREE.PlaneGeometry(240, 170, 50, 36);
    waterGeo.rotateX(-Math.PI / 2);
    const waterPos = waterGeo.attributes.position as THREE.BufferAttribute;
    const waterMat = new THREE.MeshPhysicalMaterial({ color: pal0.water, transparent: true, opacity: 0.72, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, depthWrite: false, side: THREE.DoubleSide });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.renderOrder = 2;
    scene.add(water);

    const skyParts = buildSky();
    scene.add(skyParts.sky);
    skyParts.disc.position.set(...pal0.discPos);
    const flies = buildFireflies(scene);

    // particles
    const unit = new THREE.SphereGeometry(1, 14, 10);
    const bubbles = pool(scene, 30, unit, () => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1, depthWrite: false }), 3);
    const drops = pool(scene, 36, unit, () => new THREE.MeshPhysicalMaterial({ color: "#BFE8EF", transparent: true, opacity: 0.85, roughness: 0.08, clearcoat: 1 }), 3);
    const hearts = pool(scene, 8, heartGeometry(), () => gloss("#FF5C8A", { transparent: true, roughness: 0.2 }), 4);

    // companion fish always share the lagoon
    const fishGroup = new THREE.Group();
    scene.add(fishGroup);
    const fS = new THREE.SphereGeometry(1, 18, 12);
    const fishUps = [
      swimmer(fish(fishGroup, fS, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 5.5, 3.2, 0.32, 0, 0.1),
      swimmer(fish(fishGroup, fS, "#2F6BFF", "#FFD23F"), 4.4, 2.6, -0.4, 2, 0.3),
      swimmer(fish(fishGroup, fS, "#FFD23F", "#FFC21A"), 6.2, 2.2, 0.26, 4, -0.1),
    ];

    // habitat props + island (rebuilt when the habitat changes)
    let habitat: Habitat | null = null;
    let island: ReturnType<typeof buildIsland> | null = null;
    let habitatId: HabitatId | null = null;
    const setHabitat = (id: HabitatId) => {
      for (const o of [habitat?.group, island?.group]) {
        if (!o) continue;
        scene.remove(o);
        disposeObject3D(o);
      }
      habitat = createHabitatProps(id, true);
      island = buildIsland(id, dreamWater(100));
      scene.add(habitat.group, island.group);
      seabedMat.color.set(habitatTheme(id).sand);
      habitatId = id;
    };
    setHabitat(live.current.habitat);

    // pets: hero + (paired) mate share one brain; unlocked buddies glide lazily in the back
    let rigs: Rig[] = [];
    let born: number[] = [];
    const life = createPetLife();
    type Buddy = { rig: Rig; life: PetLife; world: PetWorld };
    let buddies: Buddy[] = [];
    let buddyKey = "";
    const syncRigs = (p: SceneProps, t: number) => {
      const n = p.paired ? 2 : 1;
      const next: Rig[] = [];
      for (let i = 0; i < Math.max(n, rigs.length); i++) {
        const R = rigs[i];
        const acc: AccessoryId = i ? "none" : p.accessory;
        if (i >= n) {
          if (R) {
            scene.remove(R.root);
            disposeObject3D(R.root);
          }
          continue;
        }
        if (R && R.species === p.species && R.accessory === acc) {
          next.push(R);
          continue;
        }
        const nr = createPetRig(p.species, acc, i > 0);
        if (R) {
          nr.root.position.copy(R.root.position);
          nr.root.rotation.copy(R.root.rotation);
          Object.assign(nr.pose, R.pose);
          scene.remove(R.root);
          disposeObject3D(R.root);
        }
        scene.add(nr.root);
        born[i] = t;
        next.push(nr);
      }
      rigs = next;
      born = born.slice(0, n);
    };
    const setBuddies = (list: CompanionSpecies[]) => {
      buddies.forEach((b) => (scene.remove(b.rig.root), disposeObject3D(b.rig.root)));
      buddies = list.slice(0, 3).map((s, i) => {
        const rig = createPetRig(s, "none");
        rig.root.position.set(1 + i * 2, 1.8, -3.4 - i * 0.9);
        scene.add(rig.root);
        const world: PetWorld = { ...heroWorld, swim: { cx: 1 + i, cz: -3.4 - i * 0.9, ax: 3 + i * 0.5, bz: 0.8 }, shore: null, night: false, scale: 0.85, pace: 0.8 + i * 0.08 };
        return { rig, life: createPetLife({ waterOnly: true }), world };
      });
      buddyKey = list.join(",");
    };

    // orbit camera: free 360° azimuth, polar kept above the water, zoom 5.5–13
    let az = 0.35, polar = 1.24, dist = 10.0;
    let vAz = 0;
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { x: number; y: number; moved: boolean } | null = null;
    let pinch0 = 0, dist0 = dist;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
        dist0 = dist;
        if (drag) drag.moved = true;
      }
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) dist = clamp((dist0 * pinch0) / Math.max(1, d), 5.5, 13);
        return;
      }
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      az -= dx * 0.006;
      vAz = -dx * 0.006 * 60;
      polar = clamp(polar - dy * 0.004, 0.6, 1.5);
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        if (drag && !drag.moved) live.current.onPet();
        drag = null;
        canvas.style.cursor = "grab";
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = clamp(dist * Math.exp(e.deltaY * 0.0012), 5.5, 13);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < h ? 58 : 45;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // state
    const t0 = performance.now() / 1000;
    let last = t0;
    let waterY = dreamWater(live.current.waterPct);
    let lastActKey = live.current.action?.key ?? -1;
    let lastDrink = live.current.drinkKey;
    let nextAmbient = 0;
    let tNow = 0;
    const tmp = new THREE.Vector3(), tmpV = new THREE.Vector3();
    const cur = {
      fog: new THREE.Color(pal0.fog),
      water: new THREE.Color(pal0.water),
      hemiSky: new THREE.Color(pal0.hemi[0]),
      hemiGround: new THREE.Color(pal0.hemi[1]),
      sun: new THREE.Color(pal0.sun[0]),
      disc: new THREE.Color(pal0.disc),
      cloud: new THREE.Color(pal0.cloudTint),
      hill: new THREE.Color(pal0.hill),
      sunPos: new THREE.Vector3(...pal0.sunPos),
      n: { fogDensity: pal0.fogDensity, hemi: pal0.hemi[2], sun: pal0.sun[1], lantern: pal0.lantern, stars: pal0.stars, aurora: pal0.aurora, clouds: pal0.clouds, fireflies: pal0.fireflies },
    };
    const tgt = { c: new THREE.Color(), v: new THREE.Vector3() };
    const heroWorld: PetWorld = {
      t: 0,
      waterY,
      floorY: 0.5,
      surf: (x, z) => waterY + 0.06 + 2.2 * waveAt(x * 0.3, z * 0.3, tNow * 0.8),
      swim: { cx: 0, cz: 1.0, ax: 2.6, bz: 0.85 },
      shore: null,
      cam: camera.position,
      night: false,
      dry: false,
      dryY: 0,
      scale: PET_SCALE_DREAM,
      pace: 1,
    };

    const splashAt = (x: number, z: number, n: number, power: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        emit(drops, tmp.set(x, waterY + 0.05, z), tmpV.set(Math.cos(a) * (0.8 + Math.random()) * power, (2.4 + Math.random() * 1.6) * power, Math.sin(a) * 0.7 * power), 0.05 + Math.random() * 0.04, 1.3);
      }
      ripples.push({ x, z, t: tNow, a: 0.09 * power });
      if (ripples.length > 3) ripples.shift();
    };
    const ripples: Array<{ x: number; z: number; t: number; a: number }> = [];
    const fx: PetFx = {
      splash: splashAt,
      bubble: (p) => emit(bubbles, p, tmpV.set(0, 0.8, 0), 0.035 + Math.random() * 0.035, 3),
      bubbles: (p, n) => {
        for (let i = 0; i < n; i++) emit(bubbles, tmp.set(p.x + (Math.random() - 0.5) * 0.7, p.y - 0.2 + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.5), tmpV.set(0, 0.9 + Math.random() * 0.5, 0), 0.045 + Math.random() * 0.06, 4);
      },
      hearts: (p, n) => {
        for (let i = 0; i < n; i++) {
          const o = i - (n - 1) / 2;
          emit(hearts, tmp.copy(p).add(tmpV.set(o * 0.2, 0.35, 0.3)), tmpV.set(o * 0.35, 1.4 + (i % 2) * 0.5, 0.3), 0.2 + (i % 3) * 0.05, 1.5);
        }
      },
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = now - t0;
      const p = live.current;
      if (p.habitat !== habitatId) setHabitat(p.habitat);
      tNow = t;
      if (rigs.length !== (p.paired ? 2 : 1) || rigs[0].species !== p.species || rigs[0].accessory !== p.accessory) syncRigs(p, t);
      if (p.buddies.join(",") !== buddyKey) setBuddies(p.buddies);
      if (p.action && p.action.key !== lastActKey) {
        lastActKey = p.action.key;
        life.command(DREAM_CMD[p.action.kind]);
      }
      if (p.drinkKey !== lastDrink) {
        lastDrink = p.drinkKey;
        life.command("drink");
      }

      // ---- atmosphere eases toward the chosen time of day ----
      const pal = PALETTES[p.time];
      const ke = 1 - Math.exp(-dt * 2.2);
      cur.fog.lerp(tgt.c.set(pal.fog), ke);
      cur.water.lerp(tgt.c.set(pal.water), ke);
      cur.hemiSky.lerp(tgt.c.set(pal.hemi[0]), ke);
      cur.hemiGround.lerp(tgt.c.set(pal.hemi[1]), ke);
      cur.sun.lerp(tgt.c.set(pal.sun[0]), ke);
      cur.disc.lerp(tgt.c.set(pal.disc), ke);
      cur.sunPos.lerp(tgt.v.set(...pal.sunPos), ke);
      const n = cur.n;
      n.fogDensity = lerp(n.fogDensity, pal.fogDensity, ke);
      n.hemi = lerp(n.hemi, pal.hemi[2], ke);
      n.sun = lerp(n.sun, pal.sun[1], ke);
      n.lantern = lerp(n.lantern, pal.lantern, ke);
      n.stars = lerp(n.stars, pal.stars, ke);
      n.aurora = lerp(n.aurora, Math.max(pal.aurora, p.habitat === "aurora_lagoon" ? 0.45 : 0), ke);
      n.clouds = lerp(n.clouds, pal.clouds, ke);
      n.fireflies = lerp(n.fireflies, pal.fireflies, ke);
      fog.color.copy(cur.fog);
      fog.density = n.fogDensity;
      waterMat.color.copy(cur.water);
      hemi.color.copy(cur.hemiSky);
      hemi.groundColor.copy(cur.hemiGround);
      hemi.intensity = n.hemi;
      sun.color.copy(cur.sun);
      sun.intensity = n.sun;
      sun.position.copy(cur.sunPos);
      skyParts.disc.position.lerp(tgt.v.set(...pal.discPos), ke);
      skyParts.discMat.color.copy(cur.disc);
      skyParts.starMat.opacity = n.stars * (0.75 + 0.25 * Math.sin(t * 2.1));
      skyParts.starMat.size = 0.3 + 0.08 * Math.sin(t * 1.3);
      cur.cloud.lerp(tgt.c.set(pal.cloudTint), ke);
      cur.hill.lerp(tgt.c.set(pal.hill), ke);
      skyParts.cloudMat.forEach((m) => {
        m.opacity = 0.95 * n.clouds;
        m.color.copy(cur.cloud);
      });
      skyParts.clouds.forEach((c) => {
        c.m.visible = n.clouds > 0.02;
        if (!reduced) c.a += dt * c.v;
        c.m.position.set(Math.cos(c.a) * c.r, c.y, Math.sin(c.a) * c.r);
        c.m.lookAt(0, c.y, 0);
      });
      skyParts.hills.forEach((h) => h.mat.color.copy(cur.fog).lerp(cur.hill, h.mix));
      skyParts.halo.position.copy(skyParts.disc.position);
      skyParts.haloMat.color.copy(cur.disc);
      skyParts.auroras.forEach((a) => {
        a.mat.opacity = 0.55 * n.aurora;
        if (n.aurora < 0.02) return;
        const ap = a.geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < ap.count; i++) {
          const x = a.base[i * 3];
          ap.setY(i, a.base[i * 3 + 1] + 1.6 * Math.sin(x * 0.09 + t * 0.35 + a.ph));
          ap.setZ(i, 3 * Math.sin(x * 0.06 - t * 0.25 + a.ph));
        }
        ap.needsUpdate = true;
      });
      if (island) {
        island.light.intensity = n.lantern * (1 + 0.06 * Math.sin(t * 7) + 0.04 * Math.sin(t * 13));
        island.lanternGlass.emissiveIntensity = 0.2 + n.lantern * 0.22;
      }
      flies.forEach((f) => {
        f.mat.opacity = n.fireflies * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + f.ph), 2));
        f.m.visible = n.fireflies > 0.02;
        f.m.position.set(f.x + 0.6 * Math.sin(t * 0.3 + f.ph), waterY + f.y - 1.6 + 0.35 * Math.sin(t * 0.8 + f.ph * 2), f.z + 0.5 * Math.cos(t * 0.27 + f.ph));
        f.m.scale.setScalar(0.045 + 0.02 * Math.sin(t * 3 + f.ph));
      });

      // ---- water ----
      waterY = lerp(waterY, dreamWater(p.waterPct), 1 - Math.exp(-dt * 1.2));
      for (let i = 0; i < waterPos.count; i++) {
        const x = waterPos.getX(i), z = waterPos.getZ(i);
        let y = 2.2 * waveAt(x * 0.3, z * 0.3, t * 0.8);
        for (const r of ripples) {
          const age = t - r.t, amp = r.a * Math.exp(-age * 1.2);
          if (amp < 0.002) continue;
          const dd = Math.hypot(x - r.x, z - r.z);
          if (dd < age * 2.4) y += amp * Math.sin(dd * 3.2 - age * 7) * Math.exp(-dd * 0.35);
        }
        waterPos.setY(i, y);
      }
      waterPos.needsUpdate = true;
      waterGeo.computeVertexNormals();
      water.position.y = waterY;

      // ---- autonomous otter life: same brain as the tank, on the real island sand & dock ----
      heroWorld.t = t;
      heroWorld.waterY = waterY;
      heroWorld.shore = island?.shore ?? null;
      heroWorld.night = p.time === "night" || p.habitat === "aurora_lagoon";
      heroWorld.pace = p.mood === "zoomies" ? 1.4 : p.mood === "resting" ? 0.55 : 1;
      life.update(rigs, heroWorld, fx, p.mood, dt);
      rigs.forEach((R, i) => {
        const b = clamp((t - (born[i] ?? 0)) / 0.55, 0, 1);
        const pop = b < 1 ? 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2) : 1;
        R.root.scale.setScalar(PET_SCALE_DREAM * Math.max(0.3, pop));
      });
      for (const b of buddies) {
        Object.assign(b.world, { t, waterY, surf: heroWorld.surf, cam: camera.position });
        b.life.update([b.rig], b.world, fx, "chill", dt);
        b.rig.root.scale.setScalar(b.world.scale);
      }

      // ---- particles ----
      if (t > nextAmbient) {
        nextAmbient = t + 0.6 + Math.random() * 0.6;
        emit(bubbles, tmp.set((Math.random() - 0.5) * 9, 0.3, -2 + Math.random() * 4), tmpV.set(0, 0.6, 0), 0.04 + Math.random() * 0.05, 5);
      }
      for (const b of bubbles) {
        if (!b.m.visible) continue;
        b.age += dt;
        b.m.position.y += (b.v.y + b.size * 3) * dt;
        b.m.position.x += Math.sin(t * 3.2 + b.seed) * 0.25 * dt;
        if (b.m.position.y > waterY || b.age > b.life) b.m.visible = false;
      }
      for (const q of drops) {
        if (!q.m.visible) continue;
        q.age += dt;
        q.v.y -= 9 * dt;
        q.m.position.addScaledVector(q.v, dt);
        if ((q.v.y < 0 && q.m.position.y < waterY) || q.age > q.life) q.m.visible = false;
      }
      for (const h of hearts) {
        if (!h.m.visible) continue;
        h.age += dt;
        h.v.multiplyScalar(1 - dt * 1.2);
        h.m.position.addScaledVector(h.v, dt);
        h.m.rotation.y = Math.sin(t * 4 + h.seed) * 0.6;
        const f = h.age / h.life;
        h.m.scale.setScalar(h.size * (0.6 + 0.6 * clamp(f * 4, 0, 1)));
        (h.m.material as THREE.MeshPhysicalMaterial).opacity = 1 - clamp((f - 0.6) / 0.4, 0, 1);
        if (f >= 1) h.m.visible = false;
      }
      habitat?.update(t, waterY);
      fishUps.forEach((u) => u(t, waterY));

      // ---- camera: orbit with gentle inertia + idle drift ----
      if (!drag) {
        vAz *= Math.exp(-dt * 3);
        az += (vAz + (reduced ? 0 : 0.025)) * dt;
      }
      target.y = lerp(target.y, waterY + 0.45, 1 - Math.exp(-dt * 2));
      if (rigs[0]) {
        // softly follow the pet so its trips to the island sand & dock stay in frame
        const kf = 1 - Math.exp(-dt * 0.8);
        target.x = lerp(target.x, rigs[0].root.position.x * 0.55, kf);
        target.z = lerp(target.z, rigs[0].root.position.z * 0.55, kf);
      }
      camera.position.set(target.x + dist * Math.sin(polar) * Math.sin(az), target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar) * Math.cos(az));
      camera.position.y = Math.max(camera.position.y, waterY + 0.9);
      // aim a touch above the orbit target so the horizon, hills and high clouds keep a sky band in frame
      camera.lookAt(target.x, target.y + 1.2, target.z);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      disposeObject3D(scene);
      skyParts.textures.forEach((x) => x.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden />;
}

/* ---------------- HUD + overlay ---------------- */

const TIMES: Array<{ id: DreamTime; icon: string; vi: string; en: string }> = [
  { id: "morning", icon: "☀️", vi: "Sáng", en: "Morning" },
  { id: "sunset", icon: "🌅", vi: "Hoàng hôn", en: "Sunset" },
  { id: "night", icon: "🌙", vi: "Đêm sao", en: "Starry" },
];
const SOUND_ORDER = ["quietOcean", "rainyCafe", "deepCode"] as const;

export type DreamWorldProps = {
  onClose: () => void;
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  unlockedSpecies: CompanionSpecies[];
  mood: string;
  waterPct: number;
  justDrankKey: number;
  busy: boolean;
  onPour: () => void;
  timer: FocusTimer;
  taskTitle: string | null;
  /** V11: the active species has a mate — both live in the Dream World. */
  paired: boolean;
  pairedSpecies: CompanionSpecies[];
};

export default function DreamWorld(p: DreamWorldProps) {
  const { t, lang } = useLanguage();
  const vi = lang === "vi";
  const [time, setTime] = useState<DreamTime>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 17 ? "morning" : h >= 17 && h < 19 ? "sunset" : "night";
  });
  const [hud, setHud] = useState(true);
  const [fs, setFs] = useState(false);
  const [failed, setFailed] = useState(false);
  const [act, setAct] = useState<{ kind: DreamAction; key: number } | null>(null);
  const [cheer, setCheer] = useState(0);
  const engine = useRef<Soundscape | null>(null);
  const [playing, setPlaying] = useState(false);
  const [preset, setPreset] = useState<(typeof SOUND_ORDER)[number]>("quietOcean");
  const { onClose } = p;

  const play = (kind: DreamAction) => setAct((a) => ({ kind, key: (a?.key ?? 0) + 1 }));
  const onPet = useCallback(() => setAct((a) => ({ kind: "pet", key: (a?.key ?? 0) + 1 })), []);

  // celebrate each pour that lands while we're inside
  const firstDrink = useRef(p.justDrankKey);
  useEffect(() => {
    if (p.justDrankKey !== firstDrink.current) setCheer((c) => c + 1);
  }, [p.justDrankKey]);

  // Esc to exit, lock page scroll, leave browser fullscreen on the way out
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.fullscreenElement && onClose();
    const onFs = () => setFs(!!document.fullscreenElement);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      document.body.style.overflow = prevOverflow;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      engine.current?.dispose();
    };
  }, [onClose]);

  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const sound = async (on: boolean, which = preset) => {
    engine.current ??= new Soundscape();
    try {
      await engine.current.setPlaying(on);
      engine.current.setMix(PRESETS[which]);
      setPlaying(on);
    } catch {
      /* audio unavailable */
    }
  };
  const nextPreset = () => {
    const n = SOUND_ORDER[(SOUND_ORDER.indexOf(preset) + 1) % SOUND_ORDER.length];
    setPreset(n);
    sound(true, n);
  };

  const tm = p.timer;
  const clock = fmtClock(tm.active ? tm.remaining : 25 * 60);
  const toggleTimer = () => (!tm.active ? tm.start(25 * 60) : tm.running ? tm.pause() : tm.resume());
  const name = speciesName(p.species);
  const duo = p.paired ? `${name} & ${PAIR_INFO[p.species].mate}` : name;
  const buddies = p.unlockedSpecies.filter((s) => s !== p.species).slice(0, 3);
  const night = time === "night";
  const glass = night || time === "sunset" ? "bg-[#14163A]/55 text-white ring-white/15" : "bg-white/70 text-[#1F2421] ring-white/70";
  const chip = `rounded-full backdrop-blur-xl ring-1 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.35)] ${glass}`;
  const iconBtn = `${chip} grid h-10 w-10 shrink-0 place-items-center transition hover:scale-105 active:scale-95`;

  return (
    <motion.div
      className="fixed inset-0 z-[75] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={vi ? "Thế giới ảo 3D" : "3D Dream World"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* sky layers cross-fade (CSS gradients can't animate, opacity can) */}
      {TIMES.map((x) => (
        <div key={x.id} className="absolute inset-0 transition-opacity duration-[1600ms]" style={{ background: PALETTES[x.id].sky, opacity: time === x.id ? 1 : 0 }} />
      ))}
      {failed ? (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          <p className="max-w-sm rounded-2xl bg-black/40 px-5 py-4 text-sm backdrop-blur">
            {vi ? "Trình duyệt này chưa bật WebGL nên chưa mở được Thế giới ảo 3D." : "This browser can't start WebGL, so the 3D Dream World is unavailable."}
          </p>
        </div>
      ) : (
        <DreamScene
          species={p.species}
          habitat={p.habitat}
          accessory={p.accessory}
          buddies={buddies}
          mood={p.mood}
          waterPct={p.waterPct}
          time={time}
          action={act}
          drinkKey={p.justDrankKey}
          paired={p.paired}
          onPet={onPet}
          onFail={() => setFailed(true)}
        />
      )}

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-5" style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}>
        <AnimatePresence>
          {hud && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className={`pointer-events-auto flex min-w-0 items-center gap-2 py-1.5 pl-1.5 pr-3.5 ${chip}`}>
              <button
                type="button"
                onClick={toggleTimer}
                aria-label={tm.running ? (vi ? "Tạm dừng" : "Pause") : vi ? "Bắt đầu tập trung" : "Start focus"}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0E8A9D] text-white transition hover:bg-[#0B7485]"
              >
                {tm.running ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
              </button>
              <div className="min-w-0 leading-tight">
                <p className="font-display text-lg font-bold tabular-nums">{clock}</p>
                <p className="max-w-[9.5rem] truncate text-[11px] opacity-80 sm:max-w-[16rem]">
                  {p.taskTitle ?? (tm.active ? (vi ? "Đang tập trung" : "Focusing") : vi ? "Phiên tập trung 25 phút" : "25-min focus session")}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hud && (
            <div className={`hidden items-center gap-0.5 p-1 sm:flex ${chip}`}>
              {TIMES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={time === x.id}
                  onClick={() => setTime(x.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${time === x.id ? "bg-white text-[#1F2421] shadow" : "opacity-85 hover:opacity-100"}`}
                >
                  {x.icon} {vi ? x.vi : x.en}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setHud((h) => !h)} className={iconBtn} aria-label={hud ? (vi ? "Ẩn giao diện" : "Hide HUD") : vi ? "Hiện giao diện" : "Show HUD"} title={hud ? (vi ? "Ẩn HUD" : "Hide HUD") : vi ? "Hiện HUD" : "Show HUD"}>
            {hud ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          {hud && (
            <button type="button" onClick={toggleFs} className={`${iconBtn} hidden sm:grid`} aria-label={fs ? (vi ? "Thoát toàn màn hình" : "Exit fullscreen") : vi ? "Toàn màn hình" : "Fullscreen"}>
              {fs ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
          {hud && (
            <button type="button" onClick={onClose} className={`${chip} flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs font-bold transition hover:scale-105`} aria-label={vi ? "Thoát Thế giới ảo" : "Exit Dream World"}>
              <X size={16} /> <span className="hidden sm:inline">{vi ? "Thoát" : "Exit"}</span> <kbd className="hidden rounded bg-black/10 px-1 text-[10px] sm:inline">Esc</kbd>
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {hud && (
          <>
            {/* time-of-day switcher, phones */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`absolute left-1/2 top-[76px] flex -translate-x-1/2 items-center gap-0.5 p-1 sm:hidden ${chip}`}>
              {TIMES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={time === x.id}
                  onClick={() => setTime(x.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${time === x.id ? "bg-white text-[#1F2421] shadow" : "opacity-85"}`}
                >
                  {x.icon} {vi ? x.vi : x.en}
                </button>
              ))}
            </motion.div>

            {/* bottom dock */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-3 sm:pb-6"
              style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
              <div className={`flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-[26px] p-2 sm:gap-2 ${glass} ring-1 backdrop-blur-xl shadow-[0_12px_40px_-14px_rgba(0,0,0,0.45)]`}>
                <span className="flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-2 text-xs font-bold">
                  <Waves size={14} /> {duo} · <Droplet size={13} /> <span className="tabular-nums">{Math.round(p.waterPct)}%</span>
                </span>
                <button
                  type="button"
                  disabled={p.busy}
                  onClick={p.onPour}
                  className="flex items-center gap-1.5 rounded-full bg-[#0E8A9D] px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-[#0B7485] active:scale-95 disabled:opacity-60"
                >
                  <Droplet size={14} /> +250ml <span className="hidden sm:inline">{vi ? "Rót nước" : "Pour"}</span>
                </button>
                <span className="flex items-center rounded-full bg-black/10">
                  <button type="button" onClick={() => sound(!playing)} aria-pressed={playing} aria-label={playing ? t.desk.mute : t.desk.play} className="grid h-9 w-9 place-items-center rounded-full transition hover:bg-black/10">
                    {playing ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  </button>
                  <button type="button" onClick={nextPreset} className="whitespace-nowrap rounded-full py-2 pl-1 pr-3 text-xs font-bold" title={vi ? "Đổi âm thanh" : "Switch soundscape"}>
                    {t.desk.presets[preset]}
                  </button>
                </span>
                {BEHAVIOR_ACTIONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => play(b.id)}
                    className="flex items-center gap-1 whitespace-nowrap rounded-full bg-black/10 px-2.5 py-2 text-xs font-bold transition hover:bg-black/15 active:scale-95"
                  >
                    <span aria-hidden>{b.icon}</span> {vi ? b.vi : b.en}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* drink celebration */}
      <AnimatePresence>
        {cheer > 0 && (
          <motion.div
            key={cheer}
            className="pointer-events-none absolute left-1/2 top-[30%] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-[#0B6D7C] shadow-lg ring-1 ring-[#CFE3E6]"
            initial={{ opacity: 0, y: 14, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: [14, -6, -16, -36], scale: 1 }}
            transition={{ duration: 2.6, times: [0, 0.15, 0.75, 1] }}
          >
            💧 +250ml · {vi ? `${name} uống ngon lành!` : `${name} is sipping happily!`} 🐚
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
