"use client";

/**
 * PulseFlow V9 — real WebGL clay-toy aquarium (Three.js).
 * One renderer per mount, client-only (useEffect). Rig / habitat are rebuilt in-place when
 * props change, everything is disposed on unmount, and `onFail` lets the caller fall back to 2D.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";

export type Aquarium3DAction = "pet" | "wave" | "splash";
export type Aquarium3DProps = {
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  mood: string;
  waterPct: number;
  /** New `key` = play `kind` once. */
  action: { kind: Aquarium3DAction; key: number } | null;
  drinking: boolean;
  onPet?: () => void;
  onFail: () => void;
};

export type V3 = [number, number, number];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (x: number) => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const waveAt = (x: number, z: number, t: number) =>
  0.055 * Math.sin(1.4 * x + 1.8 * t) + 0.04 * Math.sin(1.9 * z - 1.3 * t + 0.6 * x) + 0.02 * Math.sin(3.3 * (x + z) + 2.7 * t);

const TANK_W = 7.4;
const TANK_D = 4.2;
const PET_SCALE = 1.4;
const SHORE_Y = 1.02;
const waterFor = (pct: number) => 0.22 + 2.08 * clamp(pct / 75, 0, 1);

/* ---------------- materials & mesh helpers ---------------- */

export const clay = (c: THREE.ColorRepresentation, roughness = 0.68) => new THREE.MeshStandardMaterial({ color: c, roughness, metalness: 0 });
export const gloss = (c: THREE.ColorRepresentation, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, ...extra });

export function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, p: V3 = [0, 0, 0], s: V3 = [1, 1, 1], r: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.scale.set(...s);
  m.rotation.set(...r);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function grp(parent: THREE.Object3D, p: V3 = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...p);
  parent.add(g);
  return g;
}
function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
  });
}

/* ---------------- companion rigs ---------------- */

type Dims = { headR: number; eyeX: number; eyeY: number; eyeZ: number; hatY: number; waistY: number; waistR: number };
export type Rig = {
  species: CompanionSpecies;
  accessory: AccessoryId;
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group;
  ears: THREE.Group;
  leftPaw: THREE.Group;
  rightPaw: THREE.Group;
  tail: THREE.Group;
  acc: THREE.Group;
  float: THREE.Group;
  cup: THREE.Group;
  topper: THREE.Group | null;
  gills: THREE.Group[];
  pearls: THREE.Group | null;
  baseEye: number;
};

export function createPetRig(species: CompanionSpecies, accessory: AccessoryId): Rig {
  const S = new THREE.SphereGeometry(1, 32, 22);
  const root = new THREE.Group();
  root.rotation.order = "YXZ";
  const body = grp(root);
  const head = grp(root);
  const eyes = grp(head);
  const ears = grp(head);
  const acc = grp(head);
  const float = grp(root);
  const leftPaw = grp(root);
  const rightPaw = grp(root);
  const tail = grp(root);
  const gills: THREE.Group[] = [];
  let topper: THREE.Group | null = null;

  const eyeMat = gloss("#1B1410");
  const shine = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const blushMat = new THREE.MeshStandardMaterial({ color: "#F59AB0", roughness: 0.8, transparent: true, opacity: 0.75 });
  const eye = (x: number, r: number) => {
    const e = grp(eyes, [x, 0, 0]);
    add(e, S, eyeMat, [0, 0, 0], [r, r * 1.12, r * 0.7]);
    add(e, S, shine, [r * 0.35, r * 0.42, r * 0.55], [r * 0.32, r * 0.32, r * 0.32]).castShadow = false;
    add(e, S, shine, [-r * 0.3, -r * 0.35, r * 0.6], [r * 0.13, r * 0.13, r * 0.13]).castShadow = false;
  };
  const whiskers = (mat: THREE.Material, y: number, z: number, x: number) => {
    const C = new THREE.CylinderGeometry(0.007, 0.007, 0.3, 6);
    for (const side of [-1, 1]) for (const k of [-0.18, 0.05]) add(head, C, mat, [side * x, y, z], [1, 1, 1], [0, 0, side * (Math.PI / 2 + k)]).castShadow = false;
  };
  const paw = (g: THREE.Group, mat: THREE.Material, p: V3, s: V3, side: number, tilt = 0) => {
    g.position.set(...p);
    add(g, S, mat, [0, -s[1] * 0.9, 0], s, [0, 0, side * tilt]);
  };

  let d: Dims;
  let baseEye = 1;
  switch (species) {
    case "capybara": {
      const fur = clay("#B9824F"), dark = clay("#8E5E35"), snout = clay("#A06C40", 0.72);
      add(body, S, fur, [0, 0, 0], [0.7, 0.62, 0.62]);
      add(body, S, fur, [0, 0.12, -0.25], [0.6, 0.55, 0.52]);
      add(body, S, clay("#CFA06E"), [0, -0.06, 0.26], [0.48, 0.45, 0.4]);
      head.position.set(0, 0.84, 0.12);
      add(head, new RoundedBoxGeometry(0.78, 0.64, 0.84, 4, 0.24), fur);
      add(head, new RoundedBoxGeometry(0.6, 0.42, 0.32, 4, 0.14), snout, [0, -0.1, 0.36]);
      for (const s of [-1, 1]) add(head, S, gloss("#2A1A10"), [s * 0.1, -0.02, 0.52], [0.035, 0.022, 0.02]);
      eyes.position.set(0, 0.1, 0.36);
      eye(-0.27, 0.055);
      eye(0.27, 0.055);
      baseEye = 0.55; // calm zen squint
      for (const s of [-1, 1]) add(ears, S, dark, [s * 0.3, 0.3, -0.22], [0.08, 0.09, 0.05]);
      topper = grp(head, [0, 0.3, -0.02]);
      add(topper, S, gloss("#FF8A1F", { roughness: 0.28 }), [0, 0.16, 0], [0.2, 0.17, 0.2]);
      add(topper, new THREE.CylinderGeometry(0.015, 0.02, 0.07, 6), clay("#5B3A1E"), [0, 0.35, 0]);
      add(topper, S, clay("#3FAE5A", 0.45), [0.09, 0.36, 0], [0.1, 0.022, 0.05], [0, 0.3, 0.5]);
      paw(leftPaw, dark, [-0.42, -0.3, 0.36], [0.13, 0.12, 0.15], -1);
      paw(rightPaw, dark, [0.42, -0.3, 0.36], [0.13, 0.12, 0.15], 1);
      tail.position.set(0, -0.2, -0.62);
      add(tail, S, dark, [0, 0, -0.04], [0.08, 0.07, 0.07]);
      d = { headR: 0.42, eyeX: 0.27, eyeY: 0.1, eyeZ: 0.36, hatY: 0.31, waistY: -0.08, waistR: 0.72 };
      break;
    }
    case "axolotl": {
      const pink = clay("#F7B8C8", 0.6), belly = clay("#FCD9E2", 0.7), gillMat = clay("#EC6F8E", 0.55);
      add(body, S, pink, [0, 0, 0], [0.52, 0.6, 0.5]);
      add(body, S, belly, [0, -0.05, 0.2], [0.38, 0.45, 0.33]);
      head.position.set(0, 0.8, 0.05);
      add(head, S, pink, [0, 0, 0], [0.62, 0.44, 0.48]);
      const frond = new THREE.CylinderGeometry(0.03, 0.045, 0.34, 8);
      for (const side of [-1, 1]) {
        const base = grp(head, [side * 0.5, 0.08, -0.06]);
        [-1, 0, 1].forEach((k) => {
          const g = grp(base);
          g.rotation.z = -side * (1.05 + k * 0.45);
          add(g, frond, gillMat, [0, 0.17, 0]);
          for (const y of [0.1, 0.2, 0.3]) for (const sx of [-1, 1]) add(g, S, gillMat, [sx * 0.045, y, 0], [0.04, 0.025, 0.03]);
          gills.push(g);
        });
      }
      eyes.position.set(0, 0.08, 0.4);
      eye(-0.3, 0.065);
      eye(0.3, 0.065);
      add(head, new THREE.TorusGeometry(0.11, 0.016, 8, 24, Math.PI), clay("#7A2E44", 0.5), [0, -0.08, 0.45], [1, 1, 1], [0, 0, Math.PI]);
      for (const s of [-1, 1]) add(head, S, blushMat, [s * 0.4, -0.1, 0.3], [0.08, 0.05, 0.04]);
      paw(leftPaw, pink, [-0.42, -0.05, 0.28], [0.1, 0.13, 0.1], -1);
      paw(rightPaw, pink, [0.42, -0.05, 0.28], [0.1, 0.13, 0.1], 1);
      tail.position.set(0, -0.25, -0.4);
      add(tail, S, new THREE.MeshPhysicalMaterial({ color: "#F59AB4", roughness: 0.35, transparent: true, opacity: 0.72 }), [0, 0, -0.35], [0.05, 0.3, 0.45]);
      d = { headR: 0.55, eyeX: 0.3, eyeY: 0.08, eyeZ: 0.4, hatY: 0.36, waistY: -0.05, waistR: 0.55 };
      break;
    }
    case "seal": {
      const white = clay("#F4F1EA", 0.72), grey = clay("#C3C8CF", 0.62);
      add(body, S, white, [0, -0.08, 0], [0.66, 0.66, 0.6]);
      add(body, S, white, [0, 0.36, 0], [0.5, 0.45, 0.48]);
      head.position.set(0, 0.88, 0.06);
      add(head, S, white, [0, 0, 0], [0.5, 0.47, 0.47]);
      add(head, S, white, [0, -0.13, 0.36], [0.18, 0.12, 0.12]);
      add(head, S, gloss("#2B2626"), [0, -0.05, 0.47], [0.06, 0.045, 0.04]);
      for (const s of [-1, 1]) add(head, S, blushMat, [s * 0.28, -0.1, 0.33], [0.09, 0.06, 0.04]);
      whiskers(clay("#9AA1AA"), -0.13, 0.38, 0.24);
      eyes.position.set(0, 0.08, 0.38);
      eye(-0.18, 0.08);
      eye(0.18, 0.08);
      paw(leftPaw, grey, [-0.5, 0.05, 0.18], [0.12, 0.25, 0.07], -1, 0.3);
      paw(rightPaw, grey, [0.5, 0.05, 0.18], [0.12, 0.25, 0.07], 1, 0.3);
      tail.position.set(0, -0.62, -0.42);
      for (const s of [-1, 1]) add(tail, S, grey, [s * 0.13, 0, -0.14], [0.14, 0.04, 0.22], [0, s * 0.4, 0]);
      d = { headR: 0.5, eyeX: 0.18, eyeY: 0.08, eyeZ: 0.38, hatY: 0.42, waistY: -0.05, waistR: 0.66 };
      break;
    }
    case "penguin": {
      const navy = clay("#2F3A52", 0.42), white = clay("#FBFBF8", 0.65), orange = gloss("#FF9A2E", { roughness: 0.3 });
      add(body, S, navy, [0, 0, 0], [0.6, 0.72, 0.55]);
      add(body, S, white, [0, -0.06, 0.2], [0.46, 0.6, 0.4]);
      for (const s of [-1, 1]) add(body, S, orange, [s * 0.2, -0.72, 0.24], [0.14, 0.05, 0.2]);
      head.position.set(0, 0.92, 0.04);
      add(head, S, navy, [0, 0, 0], [0.46, 0.44, 0.44]);
      add(head, S, white, [0, -0.04, 0.16], [0.36, 0.32, 0.32]);
      add(head, new THREE.ConeGeometry(0.08, 0.2, 18), orange, [0, -0.07, 0.55], [1, 1, 0.8], [Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) add(head, S, blushMat, [s * 0.22, -0.13, 0.4], [0.07, 0.045, 0.03]);
      eyes.position.set(0, 0.06, 0.43);
      eye(-0.14, 0.06);
      eye(0.14, 0.06);
      paw(leftPaw, navy, [-0.54, 0.2, 0], [0.1, 0.32, 0.2], -1, 0.2);
      paw(rightPaw, navy, [0.54, 0.2, 0], [0.1, 0.32, 0.2], 1, 0.2);
      tail.position.set(0, -0.55, -0.45);
      add(tail, S, navy, [0, 0, -0.05], [0.12, 0.06, 0.14]);
      d = { headR: 0.46, eyeX: 0.14, eyeY: 0.06, eyeZ: 0.42, hatY: 0.38, waistY: -0.05, waistR: 0.6 };
      break;
    }
    default: {
      // sea_otter
      const fur = clay("#8A5A3B"), dark = clay("#6B4329"), cream = clay("#F4E2C6", 0.75);
      // V10: a touch sleeker & longer so the glide reads as a real sea otter
      add(body, S, fur, [0, 0, 0], [0.56, 0.72, 0.5]);
      add(body, S, cream, [0, -0.02, 0.22], [0.42, 0.56, 0.33]);
      head.position.set(0, 0.88, 0.05);
      add(head, S, fur, [0, 0, 0], [0.5, 0.45, 0.46]);
      for (const s of [-1, 1]) add(head, S, cream, [s * 0.13, -0.12, 0.35], [0.17, 0.13, 0.14]);
      add(head, S, cream, [0, -0.21, 0.3], [0.12, 0.08, 0.1]);
      add(head, S, gloss("#24150D"), [0, -0.04, 0.48], [0.085, 0.06, 0.06]);
      whiskers(new THREE.MeshBasicMaterial({ color: "#FFF7ED" }), -0.1, 0.42, 0.27);
      eyes.position.set(0, 0.08, 0.38);
      eye(-0.19, 0.075);
      eye(0.19, 0.075);
      for (const s of [-1, 1]) add(ears, S, dark, [s * 0.36, 0.26, -0.02], [0.1, 0.1, 0.06]);
      paw(leftPaw, dark, [-0.44, 0.2, 0.3], [0.13, 0.15, 0.13], -1);
      paw(rightPaw, dark, [0.44, 0.2, 0.3], [0.13, 0.15, 0.13], 1);
      tail.position.set(0, -0.48, -0.36);
      add(tail, S, dark, [0, 0, -0.3], [0.13, 0.06, 0.42]);
      d = { headR: 0.5, eyeX: 0.19, eyeY: 0.08, eyeZ: 0.38, hatY: 0.4, waistY: -0.05, waistR: 0.62 };
    }
  }

  // shell cup for the drinking celebration
  const cup = grp(root, [0, 0.55, 0.66]);
  add(cup, new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gloss("#FFD3C2", { side: THREE.DoubleSide, roughness: 0.25 }));
  add(cup, new THREE.CircleGeometry(0.16, 24), gloss("#7FD3DE", { transparent: true, opacity: 0.85 }), [0, -0.02, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  cup.visible = false;

  const pearls = buildAccessory(accessory, d, acc, float, S, topper);
  return { species, accessory, root, body, head, eyes, ears, leftPaw, rightPaw, tail, acc, float, cup, topper, gills, pearls, baseEye };
}

function buildAccessory(a: AccessoryId, d: Dims, acc: THREE.Group, float: THREE.Group, S: THREE.SphereGeometry, topper: THREE.Group | null) {
  if (topper && (a === "bucket_hat" || a === "leaf_crown")) topper.position.y += a === "bucket_hat" ? 0.26 : 0.1;
  switch (a) {
    case "sunglasses": {
      const lens = gloss("#141821", { metalness: 0.2, roughness: 0.06 });
      const rim = new THREE.MeshStandardMaterial({ color: "#3FD4E6", metalness: 0.6, roughness: 0.25, emissive: "#0D5F6A" });
      const metal = new THREE.MeshStandardMaterial({ color: "#C9D2DA", metalness: 0.9, roughness: 0.2 });
      const r = Math.min(0.13, d.eyeX * 0.95);
      const z = d.eyeZ + 0.08;
      for (const s of [-1, 1]) {
        add(acc, new THREE.CylinderGeometry(r, r, 0.03, 28), lens, [s * d.eyeX, d.eyeY, z], [1, 1, 1], [Math.PI / 2, 0, 0]);
        add(acc, new THREE.TorusGeometry(r, 0.018, 8, 28), rim, [s * d.eyeX, d.eyeY, z + 0.005]);
        add(acc, new THREE.BoxGeometry(0.02, 0.02, z), metal, [s * (d.eyeX + r), d.eyeY + 0.02, z / 2], [1, 1, 1], [0, s * 0.35, 0]);
      }
      const gap = Math.max(0.04, 2 * (d.eyeX - r) + 0.02);
      add(acc, new THREE.CylinderGeometry(0.012, 0.012, gap, 8), metal, [0, d.eyeY + 0.03, z], [1, 1, 1], [0, 0, Math.PI / 2]);
      return null;
    }
    case "headphones": {
      const band = new THREE.MeshStandardMaterial({ color: "#8B6CF0", roughness: 0.4, metalness: 0.2 });
      const cupMat = clay("#2EC4B6", 0.45);
      const pad = clay("#F3EEFF", 0.85);
      add(acc, new THREE.TorusGeometry(d.headR + 0.07, 0.045, 12, 40, Math.PI), band, [0, 0.02, -0.02]);
      for (const s of [-1, 1]) {
        add(acc, new THREE.CylinderGeometry(0.15, 0.15, 0.11, 24), cupMat, [s * (d.headR + 0.06), 0, -0.02], [1, 1, 1], [0, 0, Math.PI / 2]);
        add(acc, new THREE.TorusGeometry(0.11, 0.045, 10, 24), pad, [s * (d.headR + 0.0), 0, -0.02], [1, 1, 1], [0, Math.PI / 2, 0]);
      }
      return null;
    }
    case "bucket_hat": {
      const hat = grp(acc, [0, d.hatY, -0.02]);
      hat.rotation.set(-0.1, 0, 0.14);
      hat.scale.setScalar(d.headR / 0.46);
      const yellow = clay("#F6C64A", 0.7);
      add(hat, new THREE.CylinderGeometry(0.27, 0.33, 0.26, 28), yellow, [0, 0.13, 0]);
      add(hat, S, yellow, [0, 0.26, 0], [0.27, 0.05, 0.27]);
      add(hat, new THREE.CylinderGeometry(0.335, 0.34, 0.07, 28), clay("#1FA6A0", 0.55), [0, 0.04, 0]);
      add(hat, new THREE.CylinderGeometry(0.4, 0.55, 0.06, 32), yellow, [0, -0.01, 0]);
      return null;
    }
    case "leaf_crown": {
      const ring = grp(acc, [0, d.hatY - 0.04, 0]);
      const R = d.headR * 0.62;
      const leafA = clay("#2FA866", 0.45), leafB = clay("#58C47E", 0.45);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const l = add(ring, S, i % 2 ? leafA : leafB, [Math.cos(a) * R, 0.04, Math.sin(a) * R], [0.075, 0.14, 0.025]);
        l.rotation.set(0, -a + Math.PI / 2, 0);
        l.rotateX(-0.35);
      }
      const flower = grp(ring, [0, 0.14, R * 0.85]);
      const petal = clay("#FF8FB8", 0.5);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(flower, S, petal, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [0.05, 0.05, 0.025]);
      }
      add(flower, S, clay("#FFD23F", 0.5), [0, 0, 0.02], [0.035, 0.035, 0.03]);
      return null;
    }
    case "boba_float": {
      const ring = grp(float, [0, d.waistY, 0]);
      const R = d.waistR + 0.1;
      add(ring, new THREE.TorusGeometry(R, 0.15, 16, 48), gloss("#F49AC1", { roughness: 0.18 }), [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      const cream = gloss("#FFF3DC", { roughness: 0.2 });
      const stripe = new THREE.TorusGeometry(R, 0.156, 12, 8, 0.28);
      for (let i = 0; i < 6; i++) {
        const g = grp(ring);
        g.rotation.y = (i * Math.PI) / 3;
        add(g, stripe, cream, [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
      }
      const pearls = grp(float, [0, d.waistY, 0]);
      const pearl = gloss("#3A2418", { roughness: 0.15 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(pearls, S, pearl, [Math.cos(a) * (R + 0.3), 0.05 * Math.sin(i * 2.3), Math.sin(a) * (R + 0.3)], [0.055, 0.055, 0.055]);
      }
      return pearls;
    }
    default:
      return null;
  }
}

/* ---------------- habitats ---------------- */

export type HabitatTheme = { sand: string; slab: string; water: string; deep: string; sky: string; hemi: [string, string, number]; key: [string, number]; glow: boolean };
const THEMES: Record<HabitatId, HabitatTheme> = {
  sunlit_cove: { sand: "#EFD3A0", slab: "#D9B57E", water: "#56C3CF", deep: "#2E9FB0", sky: "linear-gradient(180deg,#CDEFF2 0%,#EAF7F4 55%,#FFF4E2 100%)", hemi: ["#FFF4E0", "#9CC8C4", 1.15], key: ["#FFF1DA", 2.4], glow: false },
  onsen_bamboo: { sand: "#CFC3AA", slab: "#B3A588", water: "#7CCBB2", deep: "#3F9E86", sky: "linear-gradient(180deg,#DDEBD9 0%,#EEF3E6 55%,#FAF3E3 100%)", hemi: ["#FFF6E6", "#A9C9B4", 1.1], key: ["#FFEBD0", 2.3], glow: false },
  coral_reef: { sand: "#F6DFB4", slab: "#E2C08C", water: "#2EC4D8", deep: "#1386A8", sky: "linear-gradient(180deg,#BFEAF4 0%,#E3F6F7 55%,#FFF1DD 100%)", hemi: ["#FFF4E0", "#8CCFD8", 1.15], key: ["#FFF1DA", 2.4], glow: false },
  koi_pond: { sand: "#B7A878", slab: "#94865A", water: "#56B58F", deep: "#2B7F66", sky: "linear-gradient(180deg,#DCEFD8 0%,#EEF5E4 55%,#FAF4E4 100%)", hemi: ["#FFF6E2", "#A3C89A", 1.1], key: ["#FFF0D6", 2.3], glow: false },
  aurora_lagoon: { sand: "#8A86B4", slab: "#6B6798", water: "#5866D6", deep: "#2A2D7A", sky: "linear-gradient(180deg,#141838 0%,#2A2558 55%,#463A78 100%)", hemi: ["#AEB8FF", "#4A3F7A", 1.45], key: ["#E4ECFF", 2.1], glow: true },
};
export const habitatSky = (h: HabitatId) => (THEMES[h] ?? THEMES.sunlit_cove).sky;
export const habitatTheme = (h: HabitatId) => THEMES[h] ?? THEMES.sunlit_cove;

export type Habitat = { id: HabitatId; group: THREE.Group; update: (t: number, waterY: number) => void };

export function fish(parent: THREE.Object3D, S: THREE.SphereGeometry, bodyC: string, tailC: string, stripeC?: string, len = 1) {
  const f = grp(parent);
  const body = gloss(bodyC, { roughness: 0.35 });
  add(f, S, body, [0, 0, 0], [0.32 * len, 0.2, 0.12]);
  if (stripeC) {
    const st = clay(stripeC, 0.5);
    for (const [x, k] of [[0.12, 0.88], [-0.1, 0.9]] as const) add(f, S, st, [x * len, 0, 0], [0.035, 0.2 * k * 1.06, 0.12 * k * 1.08]);
  }
  const tail = grp(f, [-0.3 * len, 0, 0]);
  add(tail, new THREE.ConeGeometry(0.15, 0.24, 4), gloss(tailC, { roughness: 0.35 }), [-0.08, 0, 0], [1, 1, 0.35], [0, 0, Math.PI / 2]);
  add(f, S, clay(tailC, 0.5), [0, 0.18, 0], [0.12 * len, 0.06, 0.02]);
  for (const s of [-1, 1]) add(f, S, gloss("#111111"), [0.2 * len, 0.04, s * 0.085], [0.035, 0.035, 0.02]);
  return { f, tail };
}

export function swimmer(f: { f: THREE.Group; tail: THREE.Group }, rx: number, rz: number, speed: number, phase: number, yOff: number) {
  return (t: number, waterY: number) => {
    const a = t * speed + phase;
    const x = rx * Math.cos(a), z = rz * Math.sin(a) * 0.9 - 0.2;
    const tx = -rx * Math.sin(a) * Math.sign(speed), tz = rz * Math.cos(a) * Math.sign(speed);
    f.f.position.set(x, clamp(waterY * 0.5 + yOff + 0.08 * Math.sin(a * 2), 0.35, Math.max(0.35, waterY - 0.3)), z);
    f.f.rotation.y = Math.atan2(-tz, tx);
    f.f.visible = waterY > 0.75;
    f.tail.rotation.y = 0.45 * Math.sin(t * 11 + phase);
  };
}

/** Habitat props. `open` skips the tank slab & dunes so the props sit on an open-world seabed (Dream World). */
export function createHabitatProps(id: HabitatId, open = false): Habitat {
  const th = THEMES[id] ?? THEMES.sunlit_cove;
  const S = new THREE.SphereGeometry(1, 24, 16);
  const group = new THREE.Group();
  const ups: Array<(t: number, w: number) => void> = [];

  // sculpted clay diorama slab + dunes
  if (!open) add(group, new RoundedBoxGeometry(TANK_W + 0.3, 0.9, TANK_D + 0.3, 4, 0.18), clay(th.slab, 0.8), [0, -0.45, 0]);
  const dunes = new THREE.PlaneGeometry(TANK_W, TANK_D, 48, 26);
  dunes.rotateX(-Math.PI / 2);
  const dp = dunes.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i), z = dp.getZ(i);
    const edge = Math.min(TANK_W / 2 - Math.abs(x), TANK_D / 2 - Math.abs(z));
    dp.setY(i, Math.min(1, edge * 3) * (0.07 * Math.sin(x * 1.3 + z * 0.7) + 0.05 * Math.cos(z * 2.1 - x * 0.4) + 0.06) + (z < -1 ? (-1 - z) * 0.12 : 0));
  }
  dunes.computeVertexNormals();
  if (open) dunes.dispose();
  else add(group, dunes, clay(th.sand, 0.88), [0, 0, 0]).castShadow = false;

  const pebble = (x: number, z: number, s: number, c: string, r = 0.55) => add(group, S, clay(c, r), [x, 0.06, z], [s, s * 0.55, s * 0.8], [0, x * 3, 0]);
  const kelp = (x: number, z: number, n: number, c: string, phase: number) => {
    const mat = clay(c, 0.5);
    const seg = new THREE.CapsuleGeometry(0.07, 0.26, 4, 8);
    let parent: THREE.Object3D = grp(group, [x, 0.05, z]);
    const segs: THREE.Group[] = [];
    for (let i = 0; i < n; i++) {
      const g = grp(parent, [0, i ? 0.3 : 0, 0]);
      add(g, seg, mat, [0, 0.15, 0], [1, 1, 0.4], [0, 0, 0]);
      add(g, S, mat, [0.08, 0.18, 0], [0.09, 0.05, 0.02], [0, 0, 0.6]);
      segs.push(g);
      parent = g;
    }
    ups.push((t) => segs.forEach((g, i) => ((g.rotation.z = 0.13 * Math.sin(t * 1.2 + i * 0.55 + phase)), (g.rotation.x = 0.06 * Math.sin(t * 0.9 + i + phase)))));
  };
  const floater = (obj: THREE.Object3D, x: number, z: number, lift = 0) =>
    ups.push((t, w) => {
      obj.position.set(x + 0.05 * Math.sin(t * 0.4 + z), w + waveAt(x, z, t) + lift, z);
      obj.rotation.x = 0.15 * Math.sin(t * 1.3 + x);
      obj.rotation.z = 0.15 * Math.cos(t * 1.1 + z);
    });

  if (id === "sunlit_cove") {
    kelp(-2.9, -1.5, 6, "#3E9B6B", 0);
    kelp(-2.5, -1.7, 5, "#5DB37E", 1.3);
    kelp(2.8, -1.5, 7, "#3E9B6B", 2.1);
    for (const [x, z, s, c] of [[-1.7, 1.2, 0.18, "#B8B2A6"], [1.9, 1.4, 0.14, "#9E9A92"], [2.3, 0.9, 0.22, "#C9C2B4"], [-2.6, 0.6, 0.15, "#A49E94"]] as const) pebble(x, z, s, c);
    const star = new THREE.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.09 : 0.24;
      if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    add(group, new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 }), clay("#FF8A5B", 0.55), [1.3, 0.1, 1.5], [1, 1, 1], [-Math.PI / 2, 0, 0.4]);
    ups.push(swimmer(fish(group, S, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 2.7, 1.3, 0.55, 0, 0));
    ups.push(swimmer(fish(group, S, "#FFD23F", "#FFC21A"), 2.3, 1.1, -0.42, 2, 0.25));
  } else if (id === "onsen_bamboo") {
    const green = clay("#6DAA4F", 0.45), node = clay("#4E8A36", 0.5);
    for (let i = 0; i < 11; i++) {
      const x = -TANK_W / 2 + 0.35 + i * ((TANK_W - 0.7) / 10);
      const h = 3.1 + ((i * 37) % 7) * 0.12;
      const g = grp(group, [x, 0, -TANK_D / 2 + 0.2]);
      add(g, new THREE.CylinderGeometry(0.13, 0.14, h, 14), green, [0, h / 2, 0]);
      for (let y = 0.7; y < h; y += 0.8) add(g, new THREE.TorusGeometry(0.135, 0.025, 6, 16), node, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    }
    for (const [x, z, s] of [[-2.8, 1.3, 0.32], [-2.2, 1.6, 0.2], [2.7, 1.2, 0.3], [3.1, 0.6, 0.22], [-3.1, 0.2, 0.26]] as const) pebble(x, z, s, "#4A4F55", 0.3);
    const yuzu = gloss("#FF9A1F", { roughness: 0.3 });
    for (const [x, z] of [[-1.6, 0.9], [1.5, 1.2], [2.3, -0.5], [-2.3, -0.4]] as const) {
      const g = grp(group);
      add(g, S, yuzu, [0, 0, 0], [0.17, 0.15, 0.17]);
      add(g, S, clay("#3FAE5A", 0.45), [0.07, 0.15, 0], [0.08, 0.02, 0.04], [0, 0, 0.4]);
      floater(g, x, z, 0.04);
    }
    const puffs = [0, 1, 2, 3, 4, 5].map((i) => {
      const m = new THREE.MeshStandardMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.3, roughness: 1, depthWrite: false });
      const p = add(group, S, m, [0, 0, 0]);
      p.castShadow = false;
      return { p, m, x: -2.4 + i * 0.95, z: -1 + (i % 3) * 0.7, off: i / 6 };
    });
    ups.push((t, w) =>
      puffs.forEach((q) => {
        const f = (t * 0.22 + q.off) % 1;
        q.p.position.set(q.x + 0.25 * Math.sin(t + q.off * 9), w + 0.1 + f * 1.8, q.z);
        q.p.scale.setScalar(0.18 + f * 0.4);
        q.m.opacity = 0.32 * Math.sin(Math.PI * f);
      }),
    );
  } else if (id === "coral_reef") {
    const coral = (x: number, z: number, c: string, s: number) => {
      const mat = clay(c, 0.55);
      const g = grp(group, [x, 0, z]);
      g.scale.setScalar(s);
      const br = new THREE.CylinderGeometry(0.06, 0.09, 0.6, 10);
      add(g, br, mat, [0, 0.3, 0]);
      [[-0.5, 0.2], [0.55, -0.3], [0.1, 0.6], [-0.3, -0.6]].forEach(([rz, rx], i) => {
        const b = grp(g, [0, 0.45, 0]);
        b.rotation.set(rx, i, rz);
        add(b, br, mat, [0, 0.3, 0], [0.85, 1, 0.85]);
        add(b, S, mat, [0, 0.62, 0], [0.1, 0.1, 0.1]);
      });
      add(g, S, mat, [0, 0.62, 0], [0.11, 0.11, 0.11]);
    };
    coral(-2.7, -1.2, "#FF7FA0", 1.3);
    coral(-1.9, -1.6, "#FF9A4D", 1);
    coral(2.6, -1.3, "#9C7CF0", 1.4);
    coral(1.8, -1.6, "#FF7FA0", 0.9);
    coral(3.0, 0.8, "#FF9A4D", 0.8);
    add(group, S, clay("#F2A65A", 0.75), [-2.9, 0.15, 1.1], [0.35, 0.28, 0.32]);
    add(group, S, clay("#C58BF2", 0.6), [2.3, 0.1, 1.5], [0.25, 0.18, 0.22]);
    ups.push(swimmer(fish(group, S, "#2F6BFF", "#FFD23F"), 2.6, 1.3, 0.6, 0, 0));
    ups.push(swimmer(fish(group, S, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 2.2, 1.0, -0.5, 1.5, 0.3));
    ups.push(swimmer(fish(group, S, "#2F6BFF", "#FFD23F"), 1.8, 0.8, 0.75, 3, -0.15));
  } else if (id === "koi_pond") {
    const pad = clay("#4CAF50", 0.55);
    const padGeo = new THREE.CircleGeometry(0.42, 28, 0.35, Math.PI * 2 - 0.35);
    padGeo.rotateX(-Math.PI / 2);
    for (const [x, z, s] of [[-2.2, 0.8, 1], [2.4, 0.3, 0.8], [1.3, 1.4, 0.7], [-2.7, -0.8, 0.75]] as const) {
      const g = grp(group);
      add(g, padGeo, pad, [0, 0.02, 0], [s, 1, s], [0, x, 0]).castShadow = false;
      floater(g, x, z);
      if (x === -2.2) {
        const lotus = grp(g, [0, 0.05, 0]);
        const petal = clay("#FF9EC4", 0.5), inner = clay("#FFC2DA", 0.5);
        for (let ring = 0; ring < 2; ring++)
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + ring * 0.4;
            const pg = grp(lotus);
            pg.rotation.y = a;
            add(pg, S, ring ? inner : petal, [0, 0.1, 0.12 - ring * 0.05], [0.06, 0.15 - ring * 0.03, 0.035], [0.5 + ring * 0.3, 0, 0]);
          }
        add(lotus, S, clay("#FFD23F", 0.5), [0, 0.1, 0], [0.06, 0.04, 0.06]);
      }
    }
    for (const [x, z] of [[-3, -1.5], [-2.7, -1.7], [2.9, -1.6]] as const) {
      const g = grp(group, [x, 0, z]);
      add(g, new THREE.CylinderGeometry(0.03, 0.04, 2.2, 8), clay("#5E8F45", 0.5), [0, 1.1, 0], [1, 1, 1], [0.08 * x, 0, 0.05]);
    }
    ups.push(swimmer(fish(group, S, "#FFF8F0", "#FF6B2C", "#FF6B2C", 1.35), 2.4, 1.2, 0.35, 0, 0));
    ups.push(swimmer(fish(group, S, "#FF6B2C", "#FFF8F0", "#FFF8F0", 1.25), 2.0, 1.0, -0.3, 2.5, 0.2));
  } else {
    // aurora_lagoon
    const N = 140;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pts[i * 3] = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 16 - 8;
      pts[i * 3 + 1] = 2.4 + Math.abs(Math.sin(i * 78.233) * 2.7) * 2;
      pts[i * 3 + 2] = -6 - Math.abs(Math.cos(i * 3.7)) * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    const starMat = new THREE.PointsMaterial({ color: "#FFFFFF", size: 0.07, transparent: true, opacity: 0.9, depthWrite: false });
    group.add(new THREE.Points(starGeo, starMat));
    ups.push((t) => (starMat.size = 0.06 + 0.025 * Math.sin(t * 2.3)));
    for (const [c, y, z, ph] of [["#5BF5C8", 4.2, -4.4, 0], ["#A87BFF", 4.8, -5, 2]] as const) {
      const geo = new THREE.PlaneGeometry(16, 1.3, 64, 1);
      const base = Float32Array.from(geo.attributes.position.array as Float32Array);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.32, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(0, y, z);
      group.add(m);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      ups.push((t) => {
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3];
          pos.setY(i, base[i * 3 + 1] + 0.4 * Math.sin(x * 0.45 + t * 0.6 + ph));
          pos.setZ(i, 0.6 * Math.sin(x * 0.3 - t * 0.4 + ph));
        }
        pos.needsUpdate = true;
      });
    }
    for (const [x, z, s] of [[-2.8, 1.2, 0.25], [2.6, 1.3, 0.2], [-2.1, -1.5, 0.3]] as const) pebble(x, z, s, "#5D5A8A", 0.4);
    const glowM = new THREE.MeshStandardMaterial({ color: "#B9FFF0", emissive: "#5BF5C8", emissiveIntensity: 1.4, roughness: 0.3 });
    for (const [x, z] of [[-2.4, -1], [2.2, -1.2], [1, 1.5]] as const) add(group, S, glowM, [x, 0.12, z], [0.08, 0.08, 0.08]);
  }

  return { id, group, update: (t, w) => ups.forEach((u) => u(t, w)) };
}

/* ---------------- particles ---------------- */

export type Particle = { m: THREE.Mesh; v: THREE.Vector3; life: number; age: number; size: number; seed: number };
export function pool(scene: THREE.Object3D, n: number, geo: THREE.BufferGeometry, mat: () => THREE.Material, order: number): Particle[] {
  return Array.from({ length: n }, (_, i) => {
    const m = new THREE.Mesh(geo, mat());
    m.visible = false;
    m.renderOrder = order;
    scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0, age: 0, size: 0, seed: i * 1.7 };
  });
}
export function emit(ps: Particle[], p: THREE.Vector3, v: THREE.Vector3, size: number, life: number) {
  const q = ps.find((x) => !x.m.visible) ?? ps[0];
  q.m.visible = true;
  q.m.position.copy(p);
  q.v.copy(v);
  q.size = size;
  q.life = life;
  q.age = 0;
  q.m.scale.setScalar(size);
}

export function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.3, -0.05, 0.42, -0.22, 0.42);
  s.bezierCurveTo(-0.47, 0.42, -0.47, 0.14, -0.47, 0.14);
  s.bezierCurveTo(-0.47, -0.04, -0.3, -0.2, 0, -0.42);
  s.bezierCurveTo(0.3, -0.2, 0.47, -0.04, 0.47, 0.14);
  s.bezierCurveTo(0.47, 0.14, 0.47, 0.42, 0.22, 0.42);
  s.bezierCurveTo(0.05, 0.42, 0, 0.3, 0, 0.25);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4 });
  g.center();
  return g;
}

/* ---------------- V10 graceful glide (shared with Dream World) ---------------- */

/** Pitch never leaves ±16° and banking never leaves ±12°: a lazy otter arc, never a butt-up headstand. */
export const PITCH_MAX = 0.28;
export const ROLL_MAX = (12 * Math.PI) / 180;

export type GlidePath = {
  /** Half-width of the figure-8 (x ∈ [-ax, ax]). */
  ax: number;
  /** z centre & half-depth of the figure-8. */
  zc: number;
  bz: number;
  /** y floating at the surface / y at the bottom of a shallow dip. */
  surfY: number;
  underY: number;
  /** 0 = stay at the surface, 1 = full dip to underY (can exceed 1 for a deep sweep, clamped to `minY`). */
  depth: number;
  minY?: number;
  phase?: number;
};
export type GlidePose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };

function pathAt(c: number, o: GlidePath): V3 {
  const a = c + (o.phase ?? 0);
  // dip cycle runs at 1.5× the loop so surfacing points drift around the figure-8
  const dip = Math.pow(0.5 - 0.5 * Math.cos(a * 1.5 + 0.7), 1.3);
  const y = Math.max(o.minY ?? -Infinity, lerp(o.surfY, o.underY, dip * o.depth));
  return [o.ax * Math.sin(a), y, o.zc + o.bz * Math.sin(2 * a)];
}
const velAt = (c: number, o: GlidePath, h: number): V3 => {
  const p0 = pathAt(c - h, o), p1 = pathAt(c + h, o);
  return [(p1[0] - p0[0]) / (2 * h), (p1[1] - p0[1]) / (2 * h), (p1[2] - p0[2]) / (2 * h)];
};

/** Pose on the figure-8 / lazy-S at glide clock `c` (radians of loop). Yaw follows velocity, pitch & roll are clamped. */
export function glidePose(c: number, o: GlidePath): GlidePose {
  const h = 0.03;
  const [x, y, z] = pathAt(c, o);
  const [vx, vy, vz] = velAt(c, o, h);
  const yaw = Math.atan2(vx, vz);
  const [ax, , az] = velAt(c - h, o, h), [bx, , bz] = velAt(c + h, o, h);
  const yawRate = wrapAngle(Math.atan2(bx, bz) - Math.atan2(ax, az)) / (2 * h);
  return {
    x,
    y,
    z,
    yaw,
    pitch: clamp(Math.atan2(-vy, Math.hypot(vx, vz)), -PITCH_MAX, PITCH_MAX),
    roll: clamp(-yawRate * 0.12, -ROLL_MAX, ROLL_MAX),
  };
}

export type PartsPose = {
  kick: number;
  eyeOpen: number;
  mood: string;
  head?: V3;
  lp?: { x: number; z: number };
  rp?: { x: number; z: number };
};
/** Tail undulation, alternating paddles, blinking, ears, gills — the "alive" layer on top of any root pose. */
export function animateRigParts(R: Rig, t: number, dt: number, o: PartsPose) {
  const { kick, mood } = o;
  const [hPitch, hYaw, hRoll] = o.head ?? [0, 0, 0];
  const lp = o.lp ?? { x: 0, z: 0 }, rp = o.rp ?? { x: 0, z: 0 };
  R.body.scale.set(1, 1 + 0.025 * Math.sin(t * 2.2), 1);
  const ka = 1 - Math.exp(-dt * 10);
  R.head.rotation.x = lerp(R.head.rotation.x, hPitch, ka);
  R.head.rotation.y = lerp(R.head.rotation.y, hYaw, ka);
  R.head.rotation.z = lerp(R.head.rotation.z, hRoll, ka);
  const blink = (t % 3.7) < 0.13 || (t % 11.3) < 0.1;
  R.eyes.scale.y = lerp(R.eyes.scale.y, blink ? 0.08 : mood === "resting" ? 0.3 : mood === "thirsty" ? Math.min(o.eyeOpen, 0.65) : o.eyeOpen, 1 - Math.exp(-dt * 24));
  R.ears.rotation.z = 0.18 * Math.pow(Math.max(0, Math.sin(t * 2.7)), 12);
  // rhythmic tail undulation: faster & wider while gliding hard
  const tf = 2.6 + kick * 5.5;
  R.tail.rotation.y = (0.18 + 0.22 * kick) * Math.sin(t * tf);
  R.tail.rotation.x = 0.16 * kick * Math.sin(t * tf - 1.1);
  // alternating paddling paws
  const paddle = kick * 0.75 * Math.sin(t * (3 + kick * 6));
  const kp = 1 - Math.exp(-dt * 14);
  R.leftPaw.rotation.x = lerp(R.leftPaw.rotation.x, lp.x || paddle, kp);
  R.rightPaw.rotation.x = lerp(R.rightPaw.rotation.x, rp.x || -paddle, kp);
  R.leftPaw.rotation.z = lerp(R.leftPaw.rotation.z, lp.z, kp);
  R.rightPaw.rotation.z = lerp(R.rightPaw.rotation.z, rp.z, kp);
  R.gills.forEach((g, i) => (g.rotation.x = 0.25 * Math.sin(t * 2.2 + i * 0.7)));
  if (R.pearls) R.pearls.rotation.y = t * 0.6;
  if (R.topper) R.topper.rotation.z = 0.06 * Math.sin(t * 1.7);
}

/** Damped root follow of a glide pose + parts animation: one call per frame for background buddies. */
export function animatePetGlide(R: Rig, c: number, t: number, dt: number, path: GlidePath, mood = "chill") {
  const g = glidePose(c, path);
  const k = 1 - Math.exp(-dt * 5);
  R.root.position.lerp(tmpGlide.set(g.x, g.y, g.z), k);
  R.root.rotation.y += wrapAngle(g.yaw - R.root.rotation.y) * (1 - Math.exp(-dt * 4));
  R.root.rotation.x = lerp(R.root.rotation.x, g.pitch, k);
  R.root.rotation.z = lerp(R.root.rotation.z, g.roll, k);
  animateRigParts(R, t, dt, { kick: 0.5 + 0.5 * Math.abs(g.pitch / PITCH_MAX), eyeOpen: R.baseEye, mood });
  return g;
}
const tmpGlide = new THREE.Vector3();

export { disposeTree as disposeObject3D, waveAt };

/* ---------------- component ---------------- */

export default function Aquarium3D(props: Aquarium3DProps) {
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;";
    host.appendChild(canvas);
    const onLost = (e: Event) => {
      e.preventDefault();
      live.current.onFail();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
    const target = new THREE.Vector3(0, 1.85, 0);

    const hemi = new THREE.HemisphereLight("#FFF4E0", "#9CC8C4", 1.15);
    const key = new THREE.DirectionalLight("#FFF1DA", 2.4);
    key.position.set(3.5, 8, 5.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    const fillL = new THREE.DirectionalLight("#BFE3FF", 0.55);
    fillL.position.set(-5, 3, 4);
    const rim = new THREE.DirectionalLight("#FFFFFF", 0.9);
    rim.position.set(-1, 4, -6);
    scene.add(hemi, key, fillL, rim);

    // water: animated translucent surface + tinted volume
    const surfGeo = new THREE.PlaneGeometry(TANK_W, TANK_D, 28, 20);
    surfGeo.rotateX(-Math.PI / 2);
    const surfPos = surfGeo.attributes.position as THREE.BufferAttribute;
    const surfMat = new THREE.MeshPhysicalMaterial({ color: "#56C3CF", transparent: true, opacity: 0.58, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide });
    const surface = new THREE.Mesh(surfGeo, surfMat);
    surface.renderOrder = 2;
    const volGeo = new THREE.BoxGeometry(TANK_W, 1, TANK_D);
    volGeo.translate(0, 0.5, 0);
    const volMat = new THREE.MeshStandardMaterial({ color: "#2E9FB0", transparent: true, opacity: 0.22, roughness: 0.3, depthWrite: false });
    const volume = new THREE.Mesh(volGeo, volMat);
    volume.renderOrder = 1;
    scene.add(surface, volume);

    // particle pools
    const unit = new THREE.SphereGeometry(1, 14, 10);
    const bubbles = pool(scene, 36, unit, () => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1, emissive: "#000000", depthWrite: false }), 3);
    const drops = pool(scene, 30, unit, () => new THREE.MeshPhysicalMaterial({ color: "#9EDBE4", transparent: true, opacity: 0.85, roughness: 0.08, clearcoat: 1 }), 3);
    const heartGeo = heartGeometry();
    const hearts = pool(scene, 8, heartGeo, () => gloss("#FF5C8A", { transparent: true, roughness: 0.2 }), 4);

    let habitat: Habitat | null = null;
    const setHabitat = (id: HabitatId) => {
      if (habitat) {
        scene.remove(habitat.group);
        disposeTree(habitat.group);
      }
      habitat = createHabitatProps(id);
      scene.add(habitat.group);
      const th = THEMES[id] ?? THEMES.sunlit_cove;
      surfMat.color.set(th.water);
      volMat.color.set(th.deep);
      hemi.color.set(th.hemi[0]);
      hemi.groundColor.set(th.hemi[1]);
      hemi.intensity = th.hemi[2];
      key.color.set(th.key[0]);
      key.intensity = th.key[1];
      bubbles.forEach((b) => {
        const m = b.m.material as THREE.MeshPhysicalMaterial;
        m.emissive.set(th.glow ? "#5BF5C8" : "#000000");
        m.emissiveIntensity = th.glow ? 0.9 : 0;
      });
    };

    let rig: Rig | null = null;
    let rigBorn = 0;
    const setRig = (s: CompanionSpecies, a: AccessoryId, t: number) => {
      const prev = rig;
      rig = createPetRig(s, a);
      if (prev) {
        rig.root.position.copy(prev.root.position);
        rig.root.rotation.copy(prev.root.rotation);
        scene.remove(prev.root);
        disposeTree(prev.root);
      }
      scene.add(rig.root);
      rigBorn = t;
    };

    // camera orbit state
    const BASE_EL = 0.22;
    const MAX_AZ = (28 * Math.PI) / 180, MAX_EL = (12 * Math.PI) / 180;
    let az = 0, el = 0, vAz = 0, vEl = 0;
    let drag: { id: number; x: number; y: number; az0: number; el0: number; moved: boolean } | null = null;
    let radius = 9;
    const onDown = (e: PointerEvent) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, az0: az, el0: el, moved: false };
      canvas.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 6) {
        drag.moved = true;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {}
      }
      if (!drag.moved) return;
      const nAz = clamp(drag.az0 - dx * 0.0065, -MAX_AZ, MAX_AZ);
      const nEl = clamp(drag.el0 + dy * 0.004, -MAX_EL, MAX_EL);
      vAz = (nAz - az) * 60;
      vEl = (nEl - el) * 60;
      az = nAz;
      el = nEl;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) live.current.onPet?.();
      drag = null;
      canvas.style.cursor = "grab";
    };
    const onCancel = () => {
      drag = null;
      canvas.style.cursor = "grab";
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);

    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole tank width in frame on narrow phones, never closer than a cozy diorama
      radius = clamp(3.6 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), 7.6, 12);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(host);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // pet state
    const t0 = performance.now() / 1000;
    let last = t0;
    let waterY = waterFor(live.current.waterPct);
    let lastActKey = live.current.action?.key ?? -1;
    let lastDrinking = live.current.drinking;
    let reaction: { kind: Aquarium3DAction | "drink"; t0: number; fx: number } | null = null;
    let glideC = 0;
    let wasUnder = false, lastBreach = -10;
    let nextTrail = 0, nextAmbient = 0;
    let ripple = { x: 0, z: 0, t: -10, a: 0 };
    const pos = new THREE.Vector3(0, SHORE_Y, 0.5);
    let yaw = 0, pitch = 0, roll = 0;
    const tmp = new THREE.Vector3();
    const tmpV = new THREE.Vector3();

    setHabitat(live.current.habitat);
    setRig(live.current.species, live.current.accessory, 0);

    const splashAt = (x: number, z: number, n: number, power: number, t: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        emit(drops, tmp.set(x, waterY + 0.05, z), tmpV.set(Math.cos(a) * (0.8 + Math.random()) * power, (2.4 + Math.random() * 1.6) * power, Math.sin(a) * 0.6 * power), 0.045 + Math.random() * 0.035, 1.2);
      }
      ripple = { x, z, t, a: 0.12 * power };
    };
    const bubbleBurst = (p: THREE.Vector3, n: number) => {
      for (let i = 0; i < n; i++) emit(bubbles, tmp.set(p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.4), tmpV.set(0, 0.9 + Math.random() * 0.5, 0), 0.04 + Math.random() * 0.06, 4);
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = now - t0;
      const p = live.current;
      if (!habitat || p.habitat !== habitat.id) setHabitat(p.habitat);
      if (!rig || p.species !== rig.species || p.accessory !== rig.accessory) setRig(p.species, p.accessory, t);
      const R = rig!;
      if (p.action && p.action.key !== lastActKey) {
        lastActKey = p.action.key;
        reaction = { kind: p.action.kind, t0: t, fx: 0 };
      }
      if (p.drinking && !lastDrinking) reaction = { kind: "drink", t0: t, fx: 0 };
      lastDrinking = p.drinking;
      if (!visible) return;

      // water level eases toward hydration
      waterY = lerp(waterY, waterFor(p.waterPct), 1 - Math.exp(-dt * 1.6));
      const shore = p.waterPct < 20;
      const surfY = Math.max(SHORE_Y - 0.05, waterY + 0.04 + waveAt(pos.x, pos.z, t) * 0.8);
      // shallow underwater glide: head slips just under the surface, feet never touch the sand
      const underY = Math.max(SHORE_Y - 0.02, Math.min(surfY, waterY - 1.3));

      // wavy surface (+ splash ripple)
      const rAge = t - ripple.t;
      const rAmp = ripple.a * Math.exp(-rAge * 1.4);
      for (let i = 0; i < surfPos.count; i++) {
        const x = surfPos.getX(i), z = surfPos.getZ(i);
        let y = waveAt(x, z, t);
        if (rAmp > 0.002) {
          const dd = Math.hypot(x - ripple.x, z - ripple.z);
          y += rAmp * Math.sin(dd * 6 - rAge * 9) * Math.exp(-dd * 0.7) * (dd < rAge * 2.2 ? 1 : 0);
        }
        surfPos.setY(i, y);
      }
      surfPos.needsUpdate = true;
      surfGeo.computeVertexNormals();
      surface.position.y = waterY;
      volume.scale.y = Math.max(0.01, waterY - 0.02);

      // ---- companion motion targets: graceful figure-8 glide ----
      const pace = p.mood === "zoomies" ? 1.6 : p.mood === "resting" ? 0.45 : 1;
      const path: GlidePath = { ax: 1.35, zc: 0.05, bz: 0.5, surfY, underY, depth: p.mood === "resting" ? 0 : 1, minY: SHORE_Y - 0.02 };
      let tx = 0, ty = SHORE_Y, tz = 0.55, tYaw = 0, tPitch = 0, tRoll = 0;
      let hYaw = 0, hPitch = 0, hRoll = 0, kick = 0, eyeOpen = R.baseEye;
      let lp = { x: 0, z: 0 }, rp = { x: 0, z: 0 };
      let speed = 5;
      const still = reaction && reaction.kind !== "splash";

      if (shore) {
        ty = SHORE_Y + 0.02 * Math.sin(t * 2);
        tz = 0.9;
        hPitch = -0.28;
        hYaw = 0.25 * Math.sin(t * 0.45);
        tRoll = 0.04 * Math.sin(t * 1.1);
      } else {
        if (!still) glideC += dt * 0.34 * pace;
        if (reaction?.kind === "splash") {
          // "Lượn sâu": a sweeping, faster, deeper loop-glide — still level, still graceful
          const e = t - reaction.t0;
          const s = Math.sin(Math.PI * clamp(e / 2.6, 0, 1));
          glideC += dt * 0.34 * 1.6 * s;
          path.depth = 1 + 0.8 * s;
          path.ax = 1.35 + 0.35 * s;
          path.bz = 0.5 + 0.15 * s;
        }
        const g = glidePose(glideC, path);
        tx = g.x;
        ty = g.y;
        tz = g.z;
        tYaw = g.yaw;
        tPitch = g.pitch;
        tRoll = g.roll;
        kick = 0.45 + 0.55 * Math.abs(g.pitch / PITCH_MAX);
        hYaw = 0.15 * Math.sin(t * 0.7);
        // trailing bubbles off the tail while under
        if (pos.y < waterY - 0.6 && t > nextTrail) {
          nextTrail = t + 0.14;
          R.tail.getWorldPosition(tmp);
          emit(bubbles, tmp, tmpV.set(0, 0.8, 0), 0.03 + Math.random() * 0.035, 3);
        }
        // a soft splash ring each time she breaks the surface
        const under = pos.y < surfY - 0.35;
        if (wasUnder && !under && t - lastBreach > 2) {
          lastBreach = t;
          splashAt(pos.x, pos.z, 6, 0.45, t);
        }
        wasUnder = under;
      }

      // ---- direct reactions ----
      if (reaction) {
        const e = t - reaction.t0;
        const base = shore ? SHORE_Y : surfY;
        if (still) {
          // stop where she is, turn to the camera, then play
          tx = pos.x;
          tz = pos.z;
          tYaw = 0;
          tRoll = 0;
          tPitch = 0;
          speed = 9;
        }
        const dur = { pet: 1.5, wave: 1.4, splash: 2.6, drink: 2.5 }[reaction.kind];
        if (reaction.kind === "pet") {
          ty = base + Math.sin(Math.PI * clamp(e / 0.8, 0, 1)) * 0.9 + Math.sin(Math.PI * clamp((e - 0.8) / 0.45, 0, 1)) * 0.25;
          const w = 2.2 + 0.45 * Math.sin(e * 22);
          lp = { x: 0, z: -w };
          rp = { x: 0, z: w };
          eyeOpen = 0.25;
          hRoll = 0.12 * Math.sin(e * 8);
          if (!reaction.fx) {
            reaction.fx = 1;
            R.head.getWorldPosition(tmp);
            for (let i = 0; i < 6; i++) emit(hearts, tmpV.copy(tmp).add(new THREE.Vector3((i - 2.5) * 0.18, 0.4, 0.3)), new THREE.Vector3((i - 2.5) * 0.35, 1.4 + (i % 2) * 0.5, 0.3), 0.2 + (i % 3) * 0.05, 1.4);
            if (!shore) splashAt(pos.x, pos.z, 8, 0.6, t);
          }
        } else if (reaction.kind === "wave") {
          ty = base;
          hRoll = 0.28 * Math.sin(Math.PI * clamp(e / 0.4, 0, 1) * 0.5);
          hPitch = -0.12;
          rp = { x: 0, z: 2.5 + 0.4 * Math.sin(e * 16) };
          eyeOpen = 0.8;
        } else if (reaction.kind === "splash") {
          kick = 1;
          speed = 7;
          if (shore) ty = SHORE_Y + 0.5 * Math.sin(Math.PI * clamp(e / 0.8, 0, 1));
          if (e > 0.3 && reaction.fx < 1) {
            reaction.fx = 1;
            splashAt(pos.x, pos.z, 16, 1.1, t);
            bubbleBurst(pos, 10);
          }
          if (e > 2.1 && reaction.fx < 2) {
            reaction.fx = 2;
            splashAt(pos.x, pos.z, 10, 0.8, t);
          }
        } else {
          ty = base;
          hPitch = -0.42 * Math.sin(Math.PI * clamp(e / 2.3, 0, 1));
          lp = { x: -0.9, z: -0.9 };
          rp = { x: -0.9, z: 0.9 };
          eyeOpen = 0.35;
          if (!reaction.fx) {
            reaction.fx = 1;
            splashAt(pos.x + 0.6, pos.z, 10, 0.7, t);
          }
        }
        R.cup.visible = reaction.kind === "drink";
        R.cup.rotation.x = reaction.kind === "drink" ? -0.9 * Math.sin(Math.PI * clamp(e / 2.3, 0, 1)) : 0;
        if (e > dur) {
          reaction = null;
          R.cup.visible = false;
        }
      }

      // ---- apply with silky damping (pitch hard-clamped: never a headstand) ----
      const k = 1 - Math.exp(-dt * speed);
      pos.x = lerp(pos.x, tx, k);
      pos.y = lerp(pos.y, ty, k);
      pos.z = lerp(pos.z, tz, k);
      yaw += wrapAngle(tYaw - yaw) * (1 - Math.exp(-dt * 4));
      pitch = clamp(pitch + (tPitch - pitch) * (1 - Math.exp(-dt * 5)), -PITCH_MAX, PITCH_MAX);
      roll = clamp(lerp(roll, tRoll, k), -ROLL_MAX, ROLL_MAX);
      if (p.mood === "overcaffeinated") pos.x += 0.012 * Math.sin(t * 47);
      R.root.position.copy(pos);
      R.root.rotation.set(pitch, yaw, roll);
      const born = clamp((t - rigBorn) / 0.55, 0, 1);
      const pop = born < 1 ? 1 + 2.2 * Math.pow(born - 1, 3) + 1.2 * Math.pow(born - 1, 2) : 1;
      R.root.scale.setScalar(PET_SCALE * Math.max(0.3, pop));
      animateRigParts(R, t, dt, { kick, eyeOpen, mood: p.mood, head: [hPitch, hYaw, hRoll], lp, rp });
      // ---- particles ----
      if (waterY > 0.5 && t > nextAmbient) {
        nextAmbient = t + 0.45 + Math.random() * 0.5;
        emit(bubbles, tmp.set((Math.random() - 0.5) * (TANK_W - 1), 0.1, (Math.random() - 0.5) * (TANK_D - 1)), tmpV.set(0, 0.6, 0), 0.035 + Math.random() * 0.05, 6);
      }
      for (const b of bubbles) {
        if (!b.m.visible) continue;
        b.age += dt;
        b.m.position.y += (b.v.y + b.size * 3) * dt;
        b.m.position.x += Math.sin(t * 3.2 + b.seed) * 0.25 * dt;
        if (b.m.position.y > waterY + waveAt(b.m.position.x, b.m.position.z, t) || b.age > b.life) b.m.visible = false;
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
        h.m.scale.setScalar(h.size * (0.6 + 0.6 * smooth(f * 4)));
        (h.m.material as THREE.MeshPhysicalMaterial).opacity = 1 - smooth((f - 0.6) / 0.4);
        if (f >= 1) h.m.visible = false;
      }

      habitat!.update(t, waterY);

      // ---- camera: drag orbit + spring-back inertia + gentle idle sway ----
      if (!drag) {
        vAz += (-30 * az - 6.5 * vAz) * dt;
        vEl += (-30 * el - 6.5 * vEl) * dt;
        az = clamp(az + vAz * dt, -MAX_AZ, MAX_AZ);
        el = clamp(el + vEl * dt, -MAX_EL, MAX_EL);
      }
      const sway = reduced ? 0 : 0.07 * Math.sin(t * 0.28);
      const A = az + sway, E = BASE_EL + el;
      camera.position.set(target.x + radius * Math.cos(E) * Math.sin(A), target.y + radius * Math.sin(E), target.z + radius * Math.cos(E) * Math.cos(A));
      camera.lookAt(target);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" style={{ background: habitatSky(props.habitat) }} aria-hidden />;
}
