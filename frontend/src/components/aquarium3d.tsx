"use client";

/**
 * PulseFlow V9–V11 — real WebGL clay-toy aquarium (Three.js).
 * V11: articulated pets (horizontal swim, belly-up float, upright sit) driven by a shared autonomous
 * behaviour state machine, plus a sand bank + wooden jumping dock in the tank and a companion mate.
 * One renderer per mount, client-only (useEffect). Rig / habitat are rebuilt in-place when
 * props change, everything is disposed on unmount, and `onFail` lets the caller fall back to 2D.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";

export type Aquarium3DAction = "pet" | "glide" | "backstroke" | "shore" | "dock";
export type Aquarium3DProps = {
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  mood: string;
  waterPct: number;
  /** New `key` = play `kind` once. */
  action: { kind: Aquarium3DAction; key: number } | null;
  drinking: boolean;
  /** V11: a same-species mate swims alongside. */
  paired?: boolean;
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
const PET_SCALE = 0.9;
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

/* ---------------- companion rigs (V11: articulated posture skeleton) ---------------- */

type Dims = { headR: number; eyeX: number; eyeY: number; eyeZ: number; hatY: number; waistY: number; waistR: number };
const HALF_PI = Math.PI / 2;

/**
 * Blendable posture channels (radians). Rigs are modelled upright (spine along +Y, face +Z) and the
 * postureGroup pitches the whole spine: P = π/2 lies the body HORIZONTAL (head along +Z, belly down),
 * P ≈ 0 sits upright. `flip` rolls the body about its long axis (π = belly-up backstroke).
 */
export type PoseVec = { P: number; flip: number; neck: number; look: number; tailX: number; tailY: number; feet: number; paws: number; pawsIn: number; shell: number };
export type PoseName = "swim" | "back" | "tread" | "walk" | "crouch" | "sit";
export const POSES: Record<PoseName, PoseVec> = {
  swim: { P: HALF_PI, flip: 0, neck: -0.22, look: 0, tailX: 0, tailY: 0, feet: 0.1, paws: -0.4, pawsIn: 0.15, shell: 0 },
  back: { P: HALF_PI, flip: Math.PI, neck: 0.5, look: 0.3, tailX: -0.1, tailY: 0, feet: 0.25, paws: -1.5, pawsIn: 0.6, shell: 1 },
  tread: { P: 0.4, flip: 0, neck: -0.1, look: -0.05, tailX: 0.6, tailY: 0, feet: -0.5, paws: -0.6, pawsIn: 0.2, shell: 0 },
  walk: { P: HALF_PI - 0.08, flip: 0, neck: -0.42, look: 0, tailX: 0.15, tailY: 0, feet: -1.45, paws: -1.5, pawsIn: 0, shell: 0 },
  crouch: { P: HALF_PI + 0.12, flip: 0, neck: -0.05, look: -0.15, tailX: 0.3, tailY: 0, feet: -1.1, paws: -1.15, pawsIn: 0, shell: 0 },
  sit: { P: 0.1, flip: 0, neck: 0.02, look: -0.05, tailX: 1.35, tailY: 0.75, feet: -1.45, paws: -0.5, pawsIn: 0.3, shell: 0 },
};

export type Rig = {
  species: CompanionSpecies;
  accessory: AccessoryId;
  isMate: boolean;
  /** World position + yaw (Y), travel pitch (X, + = nose down) and banking (Z); order YXZ. */
  root: THREE.Group;
  /** Long-axis roll: belly-up flip + barrel rolls. */
  roll: THREE.Group;
  /** postureGroup: spine pitch (horizontal swim ↔ upright sit). */
  posture: THREE.Group;
  hips: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group;
  ears: THREE.Group;
  frontLeftPaw: THREE.Group;
  frontRightPaw: THREE.Group;
  backLeftFoot: THREE.Group;
  backRightFoot: THREE.Group;
  tailBase: THREE.Group;
  tailTip: THREE.Group;
  /** Tiny pink clam held on the belly while backstroke-floating. */
  shellProp: THREE.Group;
  acc: THREE.Group;
  float: THREE.Group;
  cup: THREE.Group;
  /** Species' built-in signature headwear; hidden while a shop headwear is equipped. */
  signatureHat: THREE.Group;
  gills: THREE.Group[];
  pearls: THREE.Group | null;
  baseEye: number;
  /** Root height above the ground when sitting / standing on all fours (unscaled). */
  sitH: number;
  walkH: number;
  pose: PoseVec;
  sm: Record<SmoothKey, number>;
};

export function createPetRig(species: CompanionSpecies, accessory: AccessoryId, isMate = false): Rig {
  const S = new THREE.SphereGeometry(1, 32, 22);
  const root = new THREE.Group();
  root.rotation.order = "YXZ";
  const roll = grp(root);
  const posture = grp(roll);
  const hips = grp(posture);
  const chest = grp(posture);
  const neck = grp(chest, [0, 0.52, 0]);
  const head = grp(neck);
  const eyes = grp(head);
  const ears = grp(head);
  const acc = grp(head);
  const float = grp(posture);
  const frontLeftPaw = grp(chest);
  const frontRightPaw = grp(chest);
  const backLeftFoot = grp(hips);
  const backRightFoot = grp(hips);
  const tailBase = grp(hips);
  const tailTip = grp(tailBase);
  const gills: THREE.Group[] = [];

  // the mate wears a warmer honey-cream coat so the pair is easy to tell apart
  const honey = new THREE.Color("#F3C98B");
  const tint = (c: string) => (isMate ? `#${new THREE.Color(c).lerp(honey, 0.3).getHexString()}` : c);
  const fur = (c: string, r = 0.68) => clay(tint(c), r);
  const eyeMat = gloss("#1B1410");
  const shine = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
  const blushMat = new THREE.MeshStandardMaterial({ color: "#F59AB0", roughness: 0.8, transparent: true, opacity: 0.75 });
  const setHead = (y: number, z: number) => head.position.set(0, y - 0.52, z);
  const eye = (x: number, r: number) => {
    const e = grp(eyes, [x, 0, 0]);
    add(e, S, eyeMat, [0, 0, 0], [r, r * 1.12, r * 0.7]);
    add(e, S, shine, [r * 0.35, r * 0.42, r * 0.55], [r * 0.32, r * 0.32, r * 0.32]).castShadow = false;
    add(e, S, shine, [-r * 0.3, -r * 0.35, r * 0.6], [r * 0.13, r * 0.13, r * 0.13]).castShadow = false;
  };
  const whiskers = (mat: THREE.Material, y: number, z: number, x: number) => {
    const C = new THREE.CylinderGeometry(0.007, 0.007, 0.26, 6);
    for (const side of [-1, 1]) for (const k of [-0.18, 0.05]) add(head, C, mat, [side * x, y, z], [1, 1, 1], [0, 0, side * (HALF_PI + k)]).castShadow = false;
  };
  /** Front limb hanging along -Y from its shoulder pivot. */
  const paw = (g: THREE.Group, mat: THREE.Material, p: V3, s: V3, side: number, tilt = 0) => {
    g.position.set(...p);
    add(g, S, mat, [0, -s[1] * 0.9, 0], s, [0, 0, side * tilt]);
  };
  /** Webbed hind flipper: flat paddle hanging along -Y (trails behind when swimming, lies forward when sitting). */
  const foot = (g: THREE.Group, mat: THREE.Material, p: V3, s: V3, toes = true) => {
    g.position.set(...p);
    add(g, S, mat, [0, -s[1] * 0.85, 0], s);
    if (toes) for (const k of [-1, 0, 1]) add(g, S, mat, [k * s[0] * 0.6, -s[1] * 1.7, 0], [s[0] * 0.32, s[1] * 0.3, s[2] * 0.9]);
  };
  /** Two-segment tail along -Y: base + flexible tip. */
  const tail = (mat: THREE.Material, p: V3, len: number, w: number, th: number, tipLen: number, tipW: number) => {
    tailBase.position.set(...p);
    add(tailBase, S, mat, [0, -len / 2, 0], [w, len / 2 + 0.02, th]);
    tailTip.position.set(0, -len * 0.92, 0);
    add(tailTip, S, mat, [0, -tipLen / 2, 0], [tipW, tipLen / 2 + 0.02, th * 0.85]);
  };

  /** Built-in signature headwear (+ the mate's blossom): hidden when a shop headwear is equipped, so nothing clips. */
  const signatureHat = grp(head);
  /** Snug neck piece (scarf / collar / necklace) hugging the top of the chest; `stripe` adds knitted bands. */
  const collar = (y: number, rx: number, rz: number, tube: number, mat: THREE.Material, stripe?: THREE.Material, n = 8) => {
    const g = grp(chest, [0, y, 0]);
    g.scale.set(1, 1, rz / rx);
    add(g, new THREE.TorusGeometry(rx, tube, 14, 44), mat, [0, 0, 0], [1, 1, 1], [HALF_PI, 0, 0]);
    if (stripe) {
      const arc = new THREE.TorusGeometry(rx, tube * 1.05, 14, 6, Math.PI / n);
      for (let k = 0; k < n; k++) add(g, arc, stripe, [0, 0, 0], [1, 1, 1], [HALF_PI, 0, (k / n) * Math.PI * 2]);
    }
    return g;
  };
  const blush = (x: number, y: number, z: number, s: V3, mat: THREE.Material = blushMat) => {
    for (const k of [-1, 1]) add(head, S, mat, [k * x, y, z], s).castShadow = false;
  };

  let d: Dims;
  let baseEye = 1;
  let sitH = 0.63, walkH = 0.5, front = 0.37;
  switch (species) {
    case "capybara": {
      // two-tone caramel coat, wide cinnamon muzzle, zen half-closed eyes, chunky padded feet
      const coat = fur("#B47C4A"), dark = fur("#73492A", 0.75), snout = fur("#8C5A35", 0.72), belly = fur("#D8AD7C", 0.75);
      add(hips, S, coat, [0, -0.2, 0], [0.53, 0.52, 0.5]);
      add(chest, S, coat, [0, 0.2, 0], [0.5, 0.5, 0.48]);
      add(chest, S, belly, [0, 0, 0.22], [0.4, 0.46, 0.3]);
      add(hips, S, belly, [0, -0.2, 0.22], [0.4, 0.4, 0.3]);
      setHead(0.86, 0.1);
      add(head, new RoundedBoxGeometry(0.72, 0.6, 0.8, 5, 0.25), coat);
      add(head, new RoundedBoxGeometry(0.6, 0.4, 0.34, 5, 0.16), snout, [0, -0.1, 0.33]);
      for (const s of [-1, 1]) add(head, S, coat, [s * 0.28, -0.12, 0.2], [0.15, 0.14, 0.13]);
      add(head, new RoundedBoxGeometry(0.24, 0.08, 0.07, 3, 0.03), gloss("#2A1A10"), [0, 0.02, 0.5]);
      for (const s of [-1, 1]) add(head, S, clay("#1A0F08", 0.6), [s * 0.07, 0.0, 0.535], [0.028, 0.016, 0.012]).castShadow = false;
      add(head, new THREE.TorusGeometry(0.06, 0.009, 6, 16, Math.PI), clay("#3A2414", 0.6), [0, -0.1, 0.5], [1, 0.7, 1], [0, 0, Math.PI]);
      eyes.position.set(0, 0.1, 0.36);
      eye(-0.25, 0.05);
      eye(0.25, 0.05);
      baseEye = 0.5; // serene zen squint
      for (const s of [-1, 1]) {
        add(ears, S, dark, [s * 0.27, 0.29, -0.18], [0.075, 0.085, 0.05]);
        add(ears, S, clay("#E5A58A", 0.8), [s * 0.27, 0.29, -0.15], [0.04, 0.05, 0.02]).castShadow = false;
      }
      blush(0.3, -0.06, 0.34, [0.07, 0.04, 0.03]);
      const pad = clay("#F0C9A8", 0.85);
      for (const [g, x, y, z] of [[frontLeftPaw, -0.32, 0.1, 0.27], [frontRightPaw, 0.32, 0.1, 0.27]] as const) {
        paw(g, dark, [x, y, z], [0.12, 0.13, 0.13], 0);
        add(g, S, pad, [0, -0.24, 0.05], [0.08, 0.03, 0.07]).castShadow = false;
      }
      foot(backLeftFoot, dark, [-0.28, -0.6, 0.12], [0.12, 0.12, 0.07]);
      foot(backRightFoot, dark, [0.28, -0.6, 0.12], [0.12, 0.12, 0.07]);
      tail(dark, [0, -0.62, -0.22], 0.12, 0.07, 0.06, 0.08, 0.05);
      // signature: folded cream onsen towel + glossy yuzu, and a sage-green onsen neck wrap
      const towel = clay("#FFF6E6", 0.85), towelBand = clay("#E9D5B5", 0.85);
      add(signatureHat, new RoundedBoxGeometry(0.44, 0.09, 0.36, 3, 0.04), towel, [0, 0.33, -0.02], [1, 1, 1], [0, 0.12, 0]);
      add(signatureHat, new RoundedBoxGeometry(0.4, 0.075, 0.32, 3, 0.035), towel, [0.01, 0.405, -0.02], [1, 1, 1], [0, 0.18, 0]);
      add(signatureHat, new RoundedBoxGeometry(0.405, 0.022, 0.08, 2, 0.01), towelBand, [0.01, 0.405, 0.08], [1, 1, 1], [0, 0.18, 0]);
      const yuzu = grp(signatureHat, [0.02, 0.44, -0.02]);
      add(yuzu, S, gloss("#FF8A1F", { roughness: 0.28 }), [0, 0.13, 0], [0.15, 0.13, 0.15]);
      add(yuzu, new THREE.CylinderGeometry(0.012, 0.016, 0.05, 6), clay("#5B3A1E"), [0, 0.28, 0]);
      add(yuzu, S, clay("#3FAE5A", 0.45), [0.07, 0.28, 0], [0.08, 0.018, 0.04], [0, 0.3, 0.5]);
      const sage = clay("#9CBF8E", 0.85);
      collar(0.5, 0.39, 0.38, 0.07, sage);
      add(chest, S, sage, [0.2, 0.47, 0.38], [0.07, 0.06, 0.06]);
      for (const k of [0, 1]) add(chest, new RoundedBoxGeometry(0.08, 0.2, 0.035, 2, 0.015), sage, [0.2 + k * 0.06, 0.36, 0.44 - k * 0.02], [1, 1, 1], [-0.2, 0, 0.15 + k * 0.2]);
      d = { headR: 0.38, eyeX: 0.25, eyeY: 0.1, eyeZ: 0.36, hatY: 0.28, waistY: -0.12, waistR: 0.55 };
      sitH = 0.7;
      walkH = 0.6;
      front = 0.5;
      break;
    }
    case "axolotl": {
      // pearlescent pink body, creamy tummy, translucent ruffled crest into a ribbon fin tail, 6 feathery gills
      const pink = new THREE.MeshPhysicalMaterial({ color: tint("#F8B4C8"), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 1, sheenColor: new THREE.Color("#FFFFFF") });
      const belly = fur("#FFE3EA", 0.7), gillMat = fur("#F0607F", 0.5);
      const fin = new THREE.MeshPhysicalMaterial({ color: tint("#F9A9C0"), roughness: 0.3, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
      add(hips, S, pink, [0, -0.17, 0], [0.42, 0.5, 0.4]);
      add(chest, S, pink, [0, 0.2, 0], [0.44, 0.47, 0.42]);
      add(chest, S, belly, [0, 0, 0.18], [0.34, 0.5, 0.3]);
      add(hips, S, belly, [0, -0.15, 0.17], [0.32, 0.42, 0.28]);
      // ruffled dorsal crest running down the spine
      for (const [g, y, z, h] of [[chest, 0.36, -0.36, 0.14], [chest, 0.1, -0.42, 0.18], [hips, -0.15, -0.4, 0.18], [hips, -0.45, -0.3, 0.16]] as const)
        add(g, S, fin, [0, y, z], [0.02, h, 0.1]).castShadow = false;
      setHead(0.8, 0.05);
      add(head, S, pink, [0, 0, 0], [0.64, 0.44, 0.5]);
      add(head, S, belly, [0, -0.16, 0.12], [0.48, 0.22, 0.36]);
      const frond = new THREE.CylinderGeometry(0.026, 0.042, 0.38, 8);
      for (const side of [-1, 1]) {
        const base = grp(head, [side * 0.5, 0.08, -0.06]);
        [-1, 0, 1].forEach((k) => {
          const g = grp(base);
          g.rotation.z = -side * (1.05 + k * 0.45);
          add(g, frond, gillMat, [0, 0.19, 0]);
          add(g, S, gillMat, [0, 0.39, 0], [0.035, 0.035, 0.035]);
          for (const y of [0.1, 0.18, 0.26, 0.34]) for (const sx of [-1, 1]) add(g, S, gillMat, [sx * 0.05, y, 0], [0.05, 0.02, 0.028], [0, 0, sx * -0.5]).castShadow = false;
          gills.push(g);
        });
      }
      eyes.position.set(0, 0.08, 0.42);
      eye(-0.3, 0.07);
      eye(0.3, 0.07);
      add(head, new THREE.TorusGeometry(0.12, 0.016, 8, 24, Math.PI), clay("#7A2E44", 0.5), [0, -0.08, 0.46], [1, 1, 1], [0, 0, Math.PI]);
      blush(0.4, -0.1, 0.3, [0.08, 0.05, 0.04]);
      paw(frontLeftPaw, pink, [-0.36, 0.15, 0.2], [0.09, 0.12, 0.09], -1);
      paw(frontRightPaw, pink, [0.36, 0.15, 0.2], [0.09, 0.12, 0.09], 1);
      foot(backLeftFoot, pink, [-0.3, -0.5, 0.08], [0.09, 0.12, 0.045]);
      foot(backRightFoot, pink, [0.3, -0.5, 0.08], [0.09, 0.12, 0.045]);
      tail(fin, [0, -0.58, -0.08], 0.55, 0.05, 0.28, 0.5, 0.035);
      // signature: golden-coral starfish & pearl tiara + an iridescent pearl necklace
      const gold = new THREE.MeshStandardMaterial({ color: "#F2C14E", metalness: 0.75, roughness: 0.25 });
      const pearl = new THREE.MeshPhysicalMaterial({ color: "#FFF8F2", roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.3 });
      const tiara = grp(signatureHat, [0, 0.3, 0.12]);
      tiara.rotation.x = -0.35;
      add(tiara, new THREE.TorusGeometry(0.26, 0.014, 8, 32, Math.PI), gold);
      for (let k = 1; k < 6; k++) if (k !== 3) add(tiara, S, pearl, [Math.cos((k / 6) * Math.PI) * 0.26, Math.sin((k / 6) * Math.PI) * 0.26 + 0.03, 0], [0.032, 0.032, 0.032]);
      add(tiara, starGeometry(0.11, 0.05, 0.02), gloss("#FFA36B", { roughness: 0.3 }), [0, 0.3, 0.01], [1, 1, 1]);
      add(tiara, S, pearl, [0, 0.3, 0.045], [0.025, 0.025, 0.025]);
      const lace = grp(chest, [0, 0.38, 0]);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        add(lace, S, pearl, [Math.sin(a) * 0.42, -0.04 * Math.cos(a), Math.cos(a) * 0.41], [0.035, 0.035, 0.035]);
      }
      d = { headR: 0.55, eyeX: 0.3, eyeY: 0.08, eyeZ: 0.42, hatY: 0.36, waistY: -0.1, waistR: 0.48 };
      sitH = 0.64;
      walkH = 0.52;
      front = 0.45;
      break;
    }
    case "seal": {
      // plump snowy harbor seal: velvety cheeks, heart nose, grey-tipped flippers, twin webbed rear flippers
      const white = fur("#F6F2EA", 0.72), snow = fur("#FFFFFF", 0.78), grey = fur("#B8C0CA", 0.62);
      add(hips, S, white, [0, -0.22, 0], [0.56, 0.6, 0.52]);
      add(hips, S, white, [0, -0.62, -0.06], [0.34, 0.32, 0.3]);
      add(chest, S, white, [0, 0.22, 0], [0.52, 0.52, 0.49]);
      add(chest, S, snow, [0, 0, 0.2], [0.42, 0.55, 0.34]);
      setHead(0.88, 0.06);
      add(head, S, white, [0, 0, 0], [0.5, 0.47, 0.47]);
      for (const s of [-1, 1]) add(head, S, snow, [s * 0.09, -0.13, 0.36], [0.12, 0.09, 0.1]);
      add(head, heartGeometry(), gloss("#2B2626"), [0, -0.05, 0.47], [0.14, 0.12, 0.12]);
      blush(0.28, -0.1, 0.33, [0.09, 0.06, 0.04], new THREE.MeshStandardMaterial({ color: "#FFB8A0", roughness: 0.8, transparent: true, opacity: 0.8 }));
      whiskers(clay("#9AA1AA"), -0.13, 0.4, 0.24);
      eyes.position.set(0, 0.08, 0.38);
      eye(-0.18, 0.09);
      eye(0.18, 0.09);
      for (const [g, x] of [[frontLeftPaw, -0.46], [frontRightPaw, 0.46]] as const) {
        paw(g, white, [x, 0.14, 0.14], [0.11, 0.22, 0.06], Math.sign(x), 0.3);
        add(g, S, grey, [Math.sign(x) * 0.05, -0.36, 0], [0.085, 0.08, 0.05]);
      }
      foot(backLeftFoot, grey, [-0.13, -0.84, -0.1], [0.14, 0.2, 0.035]);
      foot(backRightFoot, grey, [0.13, -0.84, -0.1], [0.14, 0.2, 0.035]);
      tail(white, [0, -0.78, -0.18], 0.1, 0.08, 0.06, 0.06, 0.05);
      // signature: sky-blue knitted beanie with ribbed cuff & pom-pom, plus a striped winter scarf
      const knit = clay("#7EC8F0", 0.9), creamKnit = clay("#FFF6E6", 0.9);
      add(signatureHat, new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, HALF_PI), knit, [0, 0.22, -0.01], [0.49, 0.3, 0.47]);
      for (const y of [0.22, 0.27]) add(signatureHat, new THREE.TorusGeometry(0.44, 0.03, 10, 40), creamKnit, [0, y, -0.01], [1, 1, 1], [HALF_PI, 0, 0]);
      add(signatureHat, S, creamKnit, [0, 0.55, -0.02], [0.1, 0.1, 0.1]);
      for (let k = 0; k < 6; k++) add(signatureHat, S, creamKnit, [0.06 * Math.cos(k), 0.56 + 0.03 * Math.sin(k * 2), 0.06 * Math.sin(k)], [0.05, 0.05, 0.05]);
      collar(0.46, 0.5, 0.47, 0.075, knit, creamKnit, 8);
      for (const k of [0, 1]) {
        const end = grp(chest, [0.22 + k * 0.08, 0.42, 0.44 - k * 0.03]);
        end.rotation.set(-0.25, 0, 0.12 + k * 0.18);
        add(end, new RoundedBoxGeometry(0.13, 0.3, 0.04, 2, 0.018), knit, [0, -0.15, 0]);
        for (const y of [-0.08, -0.2]) add(end, new RoundedBoxGeometry(0.135, 0.04, 0.045, 2, 0.015), creamKnit, [0, y, 0]);
      }
      d = { headR: 0.5, eyeX: 0.18, eyeY: 0.08, eyeZ: 0.38, hatY: 0.42, waistY: -0.1, waistR: 0.58 };
      sitH = 0.74;
      walkH = 0.54;
      front = 0.5;
      break;
    }
    case "penguin": {
      // sleek baby emperor: navy-slate plumage, teardrop belly, golden neck blush, coral beak, orange webbed feet
      const navy = fur("#2E3B55", 0.42), white = fur("#FBFBF8", 0.65), orange = gloss("#FF9A2E", { roughness: 0.3 }), butter = fur("#FFD27A", 0.6);
      add(hips, S, navy, [0, -0.2, 0], [0.52, 0.56, 0.48]);
      add(chest, S, navy, [0, 0.24, 0], [0.48, 0.52, 0.46]);
      add(chest, S, white, [0, 0.02, 0.16], [0.4, 0.62, 0.36]);
      add(hips, S, white, [0, -0.22, 0.17], [0.38, 0.42, 0.33]);
      for (const s of [-1, 1]) add(chest, S, butter, [s * 0.3, 0.5, 0.24], [0.12, 0.15, 0.09]);
      setHead(0.92, 0.04);
      add(head, S, navy, [0, 0, 0], [0.46, 0.44, 0.44]);
      add(head, S, white, [0, -0.04, 0.16], [0.36, 0.32, 0.32]);
      const beak = gloss("#FF8A4C", { roughness: 0.3 });
      add(head, new THREE.ConeGeometry(0.08, 0.2, 18), beak, [0, -0.06, 0.55], [1, 1, 0.75], [HALF_PI, 0, 0]);
      add(head, new THREE.ConeGeometry(0.06, 0.15, 18), beak, [0, -0.1, 0.52], [1, 1, 0.6], [HALF_PI + 0.25, 0, 0]);
      blush(0.22, -0.13, 0.4, [0.07, 0.045, 0.03]);
      eyes.position.set(0, 0.06, 0.43);
      eye(-0.14, 0.06);
      eye(0.14, 0.06);
      paw(frontLeftPaw, navy, [-0.5, 0.32, 0], [0.08, 0.32, 0.17], -1, 0.2);
      paw(frontRightPaw, navy, [0.5, 0.32, 0], [0.08, 0.32, 0.17], 1, 0.2);
      foot(backLeftFoot, orange, [-0.18, -0.68, 0.12], [0.12, 0.14, 0.045]);
      foot(backRightFoot, orange, [0.18, -0.68, 0.12], [0.12, 0.14, 0.045]);
      tail(navy, [0, -0.62, -0.32], 0.14, 0.1, 0.05, 0.08, 0.07);
      // signature: crimson satin bow tie + mini navy sailor beret with a gold anchor button
      const satin = gloss("#D7263D", { roughness: 0.22 });
      for (const s of [-1, 1]) add(chest, new THREE.ConeGeometry(0.075, 0.14, 4), satin, [s * 0.075, 0.52, 0.42], [1, 1, 0.45], [0, 0, s * HALF_PI]);
      add(chest, S, satin, [0, 0.52, 0.43], [0.035, 0.035, 0.03]);
      const beret = grp(signatureHat, [0.04, 0.42, -0.02]);
      beret.rotation.z = -0.2;
      add(beret, S, clay("#1F2A44", 0.7), [0, 0, 0], [0.38, 0.1, 0.36]);
      add(beret, new THREE.TorusGeometry(0.29, 0.03, 8, 36), clay("#2E3B55", 0.6), [0, -0.07, 0], [1, 1, 1], [HALF_PI, 0, 0]);
      add(beret, S, clay("#1F2A44", 0.7), [0, 0.1, 0], [0.04, 0.03, 0.04]);
      const goldBtn = new THREE.MeshStandardMaterial({ color: "#F2C14E", metalness: 0.8, roughness: 0.25 });
      add(beret, new THREE.CylinderGeometry(0.04, 0.04, 0.015, 18), goldBtn, [0, -0.02, 0.36], [1, 1, 1], [HALF_PI, 0, 0]);
      add(beret, new THREE.BoxGeometry(0.008, 0.045, 0.01), clay("#1F2A44"), [0, -0.02, 0.372]);
      add(beret, new THREE.BoxGeometry(0.035, 0.008, 0.01), clay("#1F2A44"), [0, -0.005, 0.372]);
      d = { headR: 0.46, eyeX: 0.14, eyeY: 0.06, eyeZ: 0.42, hatY: 0.38, waistY: -0.1, waistR: 0.56 };
      sitH = 0.78;
      walkH = 0.56;
      front = 0.5;
      break;
    }
    default: {
      // sea_otter: sleek elongated body, flat 2-segment rudder tail, webbed hind flippers
      const coat = fur("#8A5A3B"), dark = fur("#6B4329"), cream = fur("#F4E2C6", 0.75);
      add(hips, S, coat, [0, -0.22, -0.02], [0.4, 0.44, 0.36]);
      add(hips, S, cream, [0, -0.2, 0.15], [0.3, 0.34, 0.24]);
      add(chest, S, coat, [0, 0.2, 0], [0.37, 0.45, 0.34]);
      add(chest, S, cream, [0, 0.24, 0.15], [0.28, 0.36, 0.23]);
      add(neck, S, coat, [0, 0.06, 0.01], [0.27, 0.24, 0.27]);
      setHead(0.8, 0.04);
      add(head, S, coat, [0, 0, 0], [0.36, 0.32, 0.34]);
      for (const s of [-1, 1]) add(head, S, cream, [s * 0.1, -0.1, 0.25], [0.13, 0.1, 0.11]);
      add(head, S, cream, [0, -0.17, 0.21], [0.09, 0.06, 0.08]);
      add(head, S, gloss("#24150D"), [0, -0.04, 0.35], [0.065, 0.045, 0.045]);
      whiskers(new THREE.MeshBasicMaterial({ color: "#FFF7ED" }), -0.09, 0.3, 0.2);
      eyes.position.set(0, 0.06, 0.27);
      eye(-0.14, 0.058);
      eye(0.14, 0.058);
      for (const s of [-1, 1]) add(ears, S, dark, [s * 0.26, 0.19, -0.02], [0.07, 0.07, 0.045]);
      paw(frontLeftPaw, dark, [-0.25, 0.2, 0.22], [0.085, 0.11, 0.085], -1);
      paw(frontRightPaw, dark, [0.25, 0.2, 0.22], [0.085, 0.11, 0.085], 1);
      foot(backLeftFoot, dark, [-0.2, -0.55, 0.05], [0.11, 0.17, 0.045]);
      foot(backRightFoot, dark, [0.2, -0.55, 0.05], [0.11, 0.17, 0.045]);
      tail(dark, [0, -0.5, -0.14], 0.34, 0.13, 0.06, 0.32, 0.1);
      // signature: nautical sailor neckerchief with a tiny golden scallop charm (the mate: coral-pink)
      const scarf = clay(isMate ? "#FF8A7A" : "#1FA6A0", 0.6), creamBand = clay("#FFF3DC", 0.7);
      collar(0.5, 0.29, 0.3, 0.05, scarf, creamBand, 6);
      add(chest, new THREE.ConeGeometry(0.12, 0.17, 3), scarf, [0, 0.43, 0.36], [1, 1, 0.35], [-0.3, 0, Math.PI]);
      add(chest, S, scarf, [0, 0.51, 0.35], [0.05, 0.045, 0.04]);
      const scallop = new THREE.MeshStandardMaterial({ color: "#F2C14E", metalness: 0.8, roughness: 0.25 });
      add(chest, S, scallop, [0, 0.37, 0.385], [0.04, 0.036, 0.014], [-0.2, 0, 0]);
      for (const k of [-1, 0, 1]) add(chest, new THREE.BoxGeometry(0.006, 0.05, 0.006), scallop, [k * 0.018, 0.37, 0.398], [1, 1, 1], [-0.2, 0, -k * 0.35]);
      d = { headR: 0.36, eyeX: 0.14, eyeY: 0.06, eyeZ: 0.27, hatY: 0.29, waistY: -0.12, waistR: 0.42 };
    }
  }

  // cute tiny pink clam, held on the belly while backstroke-floating
  const shellProp = grp(chest, [0, 0.02, front]);
  const clam = gloss("#FFB3C7", { roughness: 0.3, side: THREE.DoubleSide });
  const half = new THREE.SphereGeometry(0.12, 20, 10, 0, Math.PI * 2, 0, HALF_PI);
  add(shellProp, half, clam, [0, 0, 0], [1, 0.45, 1], [HALF_PI, 0, 0]);
  add(shellProp, half, clam, [0, 0.015, 0.01], [1, 0.45, 1], [HALF_PI - 0.5, 0, 0]);
  for (const k of [-0.06, 0, 0.06]) add(shellProp, S, clay("#FF8FB0", 0.4), [k, 0.015, 0.055], [0.008, 0.07, 0.008], [0, 0, k * 4]);
  shellProp.visible = false;

  // shell cup for the drinking celebration
  const cup = grp(chest, [0, 0.36, front + 0.12]);
  add(cup, new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, HALF_PI, HALF_PI), gloss("#FFD3C2", { side: THREE.DoubleSide, roughness: 0.25 }));
  add(cup, new THREE.CircleGeometry(0.14, 24), gloss("#7FD3DE", { transparent: true, opacity: 0.85 }), [0, -0.02, 0], [1, 1, 1], [-HALF_PI, 0, 0]);
  cup.visible = false;

  // the mate's coral blossom by the ear (part of the signature headwear so it never clips a shop hat)
  if (isMate) {
    const bow = grp(signatureHat, [d.headR * 0.68, d.headR * 0.62, 0.04]);
    bow.rotation.set(0.2, 0.5, -0.4);
    const petal = clay("#FF7F6E", 0.45);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(bow, S, petal, [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0], [0.048, 0.048, 0.022]);
    }
    add(bow, S, clay("#FFE07A", 0.4), [0, 0, 0.02], [0.03, 0.03, 0.025]);
  }

  const pearls = buildAccessory(accessory, d, acc, float, S, signatureHat);
  return {
    species,
    accessory,
    isMate,
    root,
    roll,
    posture,
    hips,
    chest,
    neck,
    head,
    eyes,
    ears,
    frontLeftPaw,
    frontRightPaw,
    backLeftFoot,
    backRightFoot,
    tailBase,
    tailTip,
    shellProp,
    acc,
    float,
    cup,
    signatureHat,
    gills,
    pearls,
    baseEye,
    sitH,
    walkH,
    pose: { ...POSES.swim },
    sm: Object.fromEntries(SMOOTH_KEYS.map((k) => [k, 0])) as Record<SmoothKey, number>,
  };
}

function buildAccessory(a: AccessoryId, d: Dims, acc: THREE.Group, float: THREE.Group, S: THREE.SphereGeometry, signatureHat: THREE.Group) {
  signatureHat.visible = a !== "bucket_hat" && a !== "leaf_crown" && a !== "headphones";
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

export type Habitat = { id: HabitatId; group: THREE.Group; update: (t: number, waterY: number) => void; shore: ShoreSpots | null };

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

export function swimmer(f: { f: THREE.Group; tail: THREE.Group }, rx: number, rz: number, speed: number, phase: number, yOff: number, cx = 0) {
  return (t: number, waterY: number) => {
    const a = t * speed + phase;
    const x = cx + rx * Math.cos(a), z = rz * Math.sin(a) * 0.9 - 0.2;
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
  // in the tank, fish orbit right of centre so they never swim through the sand bank
  const swim = (f: { f: THREE.Group; tail: THREE.Group }, rx: number, rz: number, speed: number, phase: number, yOff: number) =>
    swimmer(f, open ? rx : rx * 0.82, rz, speed, phase, yOff, open ? 0 : 0.5);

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
    kelp(-1.2, -1.75, 6, "#3E9B6B", 0);
    kelp(0.1, -1.85, 5, "#5DB37E", 1.3);
    kelp(2.8, -1.5, 7, "#3E9B6B", 2.1);
    for (const [x, z, s, c] of [[-1.7, 1.2, 0.18, "#B8B2A6"], [1.9, 1.4, 0.14, "#9E9A92"], [2.3, 0.9, 0.22, "#C9C2B4"], [-2.6, 0.6, 0.15, "#A49E94"]] as const) pebble(x, z, s, c);
    add(group, starGeometry(0.24, 0.09, 0.04), clay("#FF8A5B", 0.55), [1.3, 0.1, 1.5], [1, 1, 1], [-Math.PI / 2, 0, 0.4]);
    ups.push(swim(fish(group, S, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 2.7, 1.3, 0.55, 0, 0));
    ups.push(swim(fish(group, S, "#FFD23F", "#FFC21A"), 2.3, 1.1, -0.42, 2, 0.25));
  } else if (id === "onsen_bamboo") {
    const green = clay("#6DAA4F", 0.45), node = clay("#4E8A36", 0.5);
    for (let i = 0; i < 11; i++) {
      const x = -TANK_W / 2 + 0.35 + i * ((TANK_W - 0.7) / 10);
      if (!open && x < -1.7) continue;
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
    coral(-1.0, -1.65, "#FF7FA0", 1.3);
    coral(0.3, -1.8, "#FF9A4D", 1);
    coral(2.6, -1.3, "#9C7CF0", 1.4);
    coral(1.8, -1.6, "#FF7FA0", 0.9);
    coral(3.0, 0.8, "#FF9A4D", 0.8);
    add(group, S, clay("#F2A65A", 0.75), [-2.9, 0.15, 1.1], [0.35, 0.28, 0.32]);
    add(group, S, clay("#C58BF2", 0.6), [2.3, 0.1, 1.5], [0.25, 0.18, 0.22]);
    ups.push(swim(fish(group, S, "#2F6BFF", "#FFD23F"), 2.6, 1.3, 0.6, 0, 0));
    ups.push(swim(fish(group, S, "#FF7A2F", "#FF7A2F", "#FFFFFF"), 2.2, 1.0, -0.5, 1.5, 0.3));
    ups.push(swim(fish(group, S, "#2F6BFF", "#FFD23F"), 1.8, 0.8, 0.75, 3, -0.15));
  } else if (id === "koi_pond") {
    const pad = clay("#4CAF50", 0.55);
    const padGeo = new THREE.CircleGeometry(0.42, 28, 0.35, Math.PI * 2 - 0.35);
    padGeo.rotateX(-Math.PI / 2);
    for (const [x, z, s] of [[-2.2, 0.8, 1], [2.4, 0.3, 0.8], [1.3, 1.4, 0.7], [-0.9, -1.2, 0.75]] as const) {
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
    for (const [x, z] of [[-3.2, 0.3], [-3.0, 0.55], [2.9, -1.6]] as const) {
      const g = grp(group, [x, 0, z]);
      add(g, new THREE.CylinderGeometry(0.03, 0.04, 2.2, 8), clay("#5E8F45", 0.5), [0, 1.1, 0], [1, 1, 1], [0.08 * x, 0, 0.05]);
    }
    ups.push(swim(fish(group, S, "#FFF8F0", "#FF6B2C", "#FF6B2C", 1.35), 2.4, 1.2, 0.35, 0, 0));
    ups.push(swim(fish(group, S, "#FF6B2C", "#FFF8F0", "#FFF8F0", 1.25), 2.0, 1.0, -0.3, 2.5, 0.2));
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
    for (const [x, z, s] of [[-2.8, 1.2, 0.25], [2.6, 1.3, 0.2], [-0.7, -1.6, 0.3]] as const) pebble(x, z, s, "#5D5A8A", 0.4);
    const glowM = new THREE.MeshStandardMaterial({ color: "#B9FFF0", emissive: "#5BF5C8", emissiveIntensity: 1.4, roughness: 0.3 });
    for (const [x, z] of [[-1.2, -1.3], [2.2, -1.2], [1, 1.5]] as const) add(group, S, glowM, [x, 0.12, z], [0.08, 0.08, 0.08]);
  }

  // V11 tank: sculpted dry sand bank in the back-left corner + mini wooden jumping dock + tiny lantern
  let shore: ShoreSpots | null = null;
  if (!open) {
    const sandM = clay(th.sand, 0.9), slabM = clay(th.slab, 0.85);
    add(group, S, slabM, [-2.75, 1.2, -1.3], [0.98, 1.2, 0.84]);
    add(group, S, sandM, [-2.8, 2.28, -1.3], [0.94, 0.26, 0.74]);
    add(group, S, sandM, [-2.15, 1.0, -0.85], [0.74, 1.28, 0.55]);
    for (const [x, y, z, s] of [[-1.55, 0.12, -0.35, 0.16], [-3.3, 2.5, -0.85, 0.09], [-2.1, 2.42, -1.05, 0.07]] as const) add(group, S, clay("#B8B2A6", 0.6), [x, y, z], [s, s * 0.6, s * 0.8]);
    const grass = clay(id === "aurora_lagoon" ? "#5BC8A8" : "#6DAA4F", 0.5);
    for (const [x, z, r] of [[-3.45, -1.0, 0.2], [-3.0, -1.85, -0.25], [-2.35, -0.75, 0.1]] as const)
      for (const k of [-1, 0, 1]) add(group, new THREE.ConeGeometry(0.025, 0.28, 5), grass, [x + k * 0.04, 2.55, z], [1, 1, 1], [0, 0, r + k * 0.25]);
    const wood = clay("#9A6B43", 0.8), woodDark = clay("#734D2E", 0.85);
    const plank = new RoundedBoxGeometry(0.26, 0.07, 0.62, 2, 0.02);
    for (let i = 0; i < 7; i++) add(group, plank, i % 2 ? wood : woodDark, [-2.35 + i * 0.29, 2.54, -1.7]);
    for (const z of [-1.92, -1.48]) add(group, new THREE.BoxGeometry(2.0, 0.06, 0.06), woodDark, [-1.45, 2.48, z]);
    for (const x of [-1.5, -0.6]) for (const z of [-1.92, -1.48]) add(group, new THREE.CylinderGeometry(0.05, 0.06, 2.5, 10), woodDark, [x, 1.24, z]);
    const lamp = grp(group, [-3.35, 2.4, -1.72]);
    add(lamp, new THREE.CylinderGeometry(0.03, 0.04, 0.75, 8), woodDark, [0, 0.37, 0]);
    add(lamp, new THREE.BoxGeometry(0.16, 0.19, 0.16), new THREE.MeshStandardMaterial({ color: "#FFE2A0", emissive: "#FFB347", emissiveIntensity: th.glow ? 1.6 : 0.15, roughness: 0.4 }), [0, 0.84, 0]);
    add(lamp, new THREE.ConeGeometry(0.14, 0.1, 4), woodDark, [0, 0.98, 0], [1, 1, 1], [0, Math.PI / 4, 0]);
    if (th.glow) {
      const glow = new THREE.PointLight("#FFB35C", 2.2, 4, 1.5);
      glow.position.set(0, 0.84, 0.15);
      lamp.add(glow);
    }
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    shore = { sit: V(-2.5, 2.52, -1.12), sit2: V(-3.1, 2.52, -1.2), face: 0.35, entry: V(-1.4, 0, -0.5), dockBase: V(-2.2, 2.58, -1.7), dockTip: V(-0.7, 2.58, -1.7), landing: V(0.8, 0, -1.0), lantern: V(-3.35, 3.24, -1.72) };
  }

  return { id, group, update: (t, w) => ups.forEach((u) => u(t, w)), shore };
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

/** Puffy 5-point starfish, extruded along +Z. */
function starGeometry(outer: number, inner: number, bevel: number) {
  const star = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? inner : outer;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(star, { depth: bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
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

/* ---------------- V11 posture animator (the "alive" layer) ---------------- */

const SMOOTH_KEYS = ["kick", "gait", "lookYaw", "lookPitch", "lookRoll", "groom", "tap", "holdL", "holdR", "wave", "hi", "cup"] as const;
type SmoothKey = (typeof SMOOTH_KEYS)[number];
export type Drive = Record<SmoothKey, number> & { pose: PoseName; eye: number; mood: string; barrel: number };
const DRIVE0: Omit<Drive, "pose" | "eye" | "mood"> = { kick: 0, gait: 0, lookYaw: 0, lookPitch: 0, lookRoll: 0, groom: 0, tap: 0, holdL: 0, holdR: 0, wave: 0, hi: 0, cup: 0, barrel: 0 };

/** Blends the posture toward `d.pose` and animates spine S-wave, 2-segment tail, flippers, paws, head, eyes. */
export function poseRig(R: Rig, d: Drive, t: number, dt: number, poseRate = 3.4) {
  const p = R.pose;
  const tgt = POSES[d.pose];
  const kp = 1 - Math.exp(-dt * poseRate);
  (Object.keys(tgt) as Array<keyof PoseVec>).forEach((key) => (p[key] = lerp(p[key], tgt[key], kp)));
  const s = R.sm;
  const kd = 1 - Math.exp(-dt * 7);
  for (const key of SMOOTH_KEYS) s[key] = lerp(s[key], d[key], kd);

  const horiz = Math.abs(Math.sin(p.P));
  const w = 3 + s.kick * 5.5;
  const A = (0.035 + 0.14 * s.kick) * horiz;
  const gs = Math.sin(t * 9.5) * s.gait;
  R.roll.rotation.z = p.flip + d.barrel + 0.08 * gs;
  R.posture.rotation.x = p.P;
  // living S-wave along the spine (dorsoventral, like a real otter) + a hint of lateral sway
  R.chest.rotation.x = A * Math.sin(t * w);
  R.hips.rotation.x = -0.8 * A * Math.sin(t * w - 1.1);
  R.chest.rotation.y = 0.05 * s.kick * horiz * Math.sin(t * w * 0.5);
  const br = 1 + 0.022 * Math.sin(t * 2.2);
  R.chest.scale.set(br, 1, br);
  // neck soaks up the wave; head is stabilised so the gaze stays level whatever the spine does
  R.neck.rotation.x = p.neck - 0.7 * R.chest.rotation.x;
  R.head.rotation.x = p.look + s.lookPitch - p.P - R.chest.rotation.x - R.neck.rotation.x;
  R.head.rotation.y = s.lookYaw;
  R.head.rotation.z = s.lookRoll;
  // 2-segment tail streams behind with a phase lag
  const tw = 1.7 * A + 0.05;
  R.tailBase.rotation.x = p.tailX + tw * Math.sin(t * w - 2);
  R.tailTip.rotation.x = 0.25 * p.tailX + 1.4 * tw * Math.sin(t * w - 2.9);
  R.tailBase.rotation.z = p.tailY + 0.1 * (1 - horiz) * Math.sin(t * 1.3);
  R.tailTip.rotation.z = 0.8 * p.tailY;
  // webbed hind flippers: alternating kick in water, diagonal gait on land
  const kA = 0.6 * s.kick * horiz, ks = Math.sin(t * w * 1.25);
  R.backLeftFoot.rotation.x = p.feet + kA * ks - 0.5 * gs;
  R.backRightFoot.rotation.x = p.feet - kA * ks + 0.5 * gs;
  // front paws: tuck/paddle, shell tapping, grooming, holding hands, joy flail
  const pad = 0.2 * s.kick * horiz * Math.sin(t * w + 1);
  let lx = p.paws + 0.5 * gs + pad + s.tap * 0.35 * Math.max(0, Math.sin(t * 8));
  let rx = p.paws - 0.5 * gs - pad + s.tap * 0.35 * Math.max(0, Math.sin(t * 8 + Math.PI));
  let lz = p.pawsIn, rz = -p.pawsIn;
  const rub = 0.18 * Math.sin(t * 13);
  lx = lerp(lx, -2.55, s.groom);
  rx = lerp(rx, -2.55, s.groom);
  lz = lerp(lz, 0.8 + rub, s.groom);
  rz = lerp(rz, -0.8 - rub, s.groom);
  lx = lerp(lx, -1, s.cup);
  rx = lerp(rx, -1, s.cup);
  lz = lerp(lz, 0.9, s.cup);
  rz = lerp(rz, -0.9, s.cup);
  lx = lerp(lx, -0.9, s.holdL);
  lz = lerp(lz, -1.25, s.holdL);
  rx = lerp(rx, -0.9, s.holdR);
  rz = lerp(rz, 1.25, s.holdR);
  const flail = 0.45 * Math.sin(t * 22);
  lx = lerp(lx, 0, s.wave);
  rx = lerp(rx, 0, s.wave);
  lz = lerp(lz, -2.2 - flail, s.wave);
  rz = lerp(rz, 2.2 + flail, s.wave);
  rx = lerp(rx, 0, s.hi);
  rz = lerp(rz, 2.5 + 0.4 * Math.sin(t * 16), s.hi);
  R.frontLeftPaw.rotation.set(lx, 0, lz);
  R.frontRightPaw.rotation.set(rx, 0, rz);
  R.shellProp.visible = p.shell > 0.03;
  R.shellProp.scale.setScalar(Math.max(0.001, p.shell));
  R.shellProp.rotation.x = 0.15 * s.tap * Math.max(0, Math.sin(t * 8));
  R.cup.visible = s.cup > 0.05;
  R.cup.rotation.x = -0.9 * s.cup;
  // blink (mate offset so the pair never blinks in lockstep), ears, gills, accessories
  const tb = t + (R.isMate ? 1.7 : 0);
  const blink = tb % 3.7 < 0.13 || tb % 11.3 < 0.1;
  const open = d.mood === "resting" ? 0.3 : d.mood === "thirsty" ? Math.min(d.eye, 0.65) : d.eye;
  R.eyes.scale.y = lerp(R.eyes.scale.y, blink ? 0.08 : open, 1 - Math.exp(-dt * 24));
  R.ears.rotation.z = 0.18 * Math.pow(Math.max(0, Math.sin(tb * 2.7)), 12);
  R.gills.forEach((g, i) => (g.rotation.x = 0.25 * Math.sin(t * 2.2 + i * 0.7)));
  if (R.pearls) R.pearls.rotation.y = t * 0.6;
  R.signatureHat.rotation.z = 0.035 * Math.sin(t * 1.7);
}

/* ---------------- V11 autonomous behaviour state machine (shared with Dream World) ---------------- */

export type PetBehavior = "glide_arc" | "backstroke_float" | "shore_sit" | "dock_jump" | "dive_swoop" | "pair_play";
export type PetCommand = PetBehavior | "pet" | "wave" | "drink";
/** Navigable waypoints. `y` is the GROUND height (sand / plank top); water points only use x,z. */
export type ShoreSpots = {
  sit: THREE.Vector3;
  sit2: THREE.Vector3;
  /** Yaw to face while sitting. */
  face: number;
  entry: THREE.Vector3;
  dockBase: THREE.Vector3;
  dockTip: THREE.Vector3;
  landing: THREE.Vector3;
  lantern: THREE.Vector3 | null;
};
export type PetWorld = {
  t: number;
  waterY: number;
  /** Lowest centre height for an underwater glide. */
  floorY: number;
  /** Surface height (waves included) at x,z. */
  surf: (x: number, z: number) => number;
  /** Figure-8 swim region. */
  swim: { cx: number; cz: number; ax: number; bz: number };
  shore: ShoreSpots | null;
  cam: THREE.Vector3;
  night: boolean;
  /** Tank too shallow to swim: sit on the sand. */
  dry: boolean;
  dryY: number;
  scale: number;
  pace: number;
};
export type PetFx = {
  splash: (x: number, z: number, n: number, power: number) => void;
  bubble: (p: THREE.Vector3) => void;
  bubbles: (p: THREE.Vector3, n: number) => void;
  hearts: (p: THREE.Vector3, n: number) => void;
};

type Want = { p: THREE.Vector3; rate: number; vmax: number; yaw: number; pitch: number; bank: number; d: Partial<Drive> & { pose: PoseName } };
type PetSt = {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  bank: number;
  /** Behaviour clock: frozen while reacting to a tap. */
  clk: number;
  phase: number;
  pt: number;
  done: boolean;
  onLand: boolean;
  ground: number;
  carrot: THREE.Vector3;
  hop: { a: THREE.Vector3; b: THREE.Vector3; t0: number; dur: number; apex: number; big: boolean } | null;
  climb: { a: THREE.Vector3; g: THREE.Vector3; t0: number; dur: number } | null;
  glideC: number;
  barrel: number;
  barrelAt: number;
  anchor: THREE.Vector3;
  ang: number;
  dive: { a: THREE.Vector3; h0: number; curve: number; len: number; depth: number; dur: number; box: boolean; plunge: boolean } | null;
  wasUnder: boolean;
  lastBreach: number;
  nextTrail: number;
  nextHeart: number;
  react: { kind: "pet" | "wave" | "drink"; t0: number; fx: boolean } | null;
};
const newPet = (p: THREE.Vector3, yaw = 0): PetSt => ({
  pos: p.clone(),
  yaw,
  pitch: 0,
  bank: 0,
  clk: 0,
  phase: 0,
  pt: 0,
  done: false,
  onLand: false,
  ground: 0,
  carrot: p.clone(),
  hop: null,
  climb: null,
  glideC: 0,
  barrel: 0,
  barrelAt: 3,
  anchor: p.clone(),
  ang: 0,
  dive: null,
  wasUnder: false,
  lastBreach: -10,
  nextTrail: 0,
  nextHeart: 0,
  react: null,
});

const DAY: PetBehavior[] = ["glide_arc", "backstroke_float", "dive_swoop", "shore_sit", "dock_jump", "glide_arc", "pair_play"];
/** The night ritual: sit on the sand gazing at the lantern → dive in → dock jump → float together → glide loops. */
const NIGHT: PetBehavior[] = ["shore_sit", "dive_swoop", "dock_jump", "pair_play", "glide_arc"];
const WATER_ONLY: PetBehavior[] = ["glide_arc", "dive_swoop", "glide_arc", "backstroke_float"];

export type PetLife = ReturnType<typeof createPetLife>;

/**
 * One brain drives the active pet (and its mate when paired): picks a behaviour every ~6-10 s,
 * navigates water ↔ sand ↔ dock, and keeps the pair in sync (holding paws, tandem arcs, taking turns).
 */
export function createPetLife(opts: { waterOnly?: boolean } = {}) {
  const pets: PetSt[] = [];
  let beh: PetBehavior = "glide_arc";
  let idx = 0, behT = 0, forced = false, paired = false;
  let night: boolean | null = null;
  let pending: PetCommand[] = [];
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const seq = () => (opts.waterOnly ? WATER_ONLY : night ? NIGHT : DAY);
  const resolve = (b: PetBehavior, w: PetWorld): PetBehavior => {
    if (b === "pair_play" && !paired) return "backstroke_float";
    if ((b === "shore_sit" || b === "dock_jump") && (!w.shore || opts.waterOnly)) return "glide_arc";
    return b;
  };
  const begin = (b: PetBehavior, w: PetWorld, force = false) => {
    beh = resolve(b, w);
    behT = 0;
    forced = force;
    for (const s of pets) {
      s.phase = 0;
      s.pt = s.clk;
      s.done = false;
      s.dive = null;
      s.carrot.copy(s.pos);
    }
  };

  function think(s: PetSt, R: Rig, i: number, lead: PetSt | null, w: PetWorld, fx: PetFx, sdt: number): Want {
    const sc = w.scale, sw = w.swim, sh = w.shore;
    const want = (p: THREE.Vector3, pose: PoseName, o: Partial<Omit<Want, "d">> = {}, d: Partial<Drive> = {}): Want => ({
      p,
      rate: 4,
      vmax: 2.4 * sc,
      yaw: s.yaw,
      pitch: 0,
      bank: 0,
      ...o,
      d: { pose, ...d },
    });
    const swimY = (x: number, z: number) => w.surf(x, z) - 0.1 * sc;
    const floatY = (x: number, z: number) => w.surf(x, z) - 0.05 * sc;
    const landP = (g: THREE.Vector3, h: number) => new THREE.Vector3(g.x, g.y + h * sc, g.z);
    const headingTo = (x: number, z: number) => Math.atan2(x - s.pos.x, z - s.pos.z);
    const next = (ph: number) => {
      s.phase = ph;
      s.pt = s.clk;
      s.carrot.copy(s.pos);
    };
    const el = () => s.clk - s.pt;
    /** Moves the carrot toward `target` at `speed`; returns the distance left before this step. */
    const travel = (target: THREE.Vector3, speed: number) => {
      tmp.subVectors(target, s.carrot);
      const dd = tmp.length(), st = speed * sdt;
      if (dd <= st) s.carrot.copy(target);
      else s.carrot.addScaledVector(tmp, st / dd);
      return dd;
    };
    const swimTo = (x: number, z: number, speed = 1.5): Want | null => {
      const tgt = new THREE.Vector3(x, swimY(x, z), z);
      const dd = travel(tgt, speed * sc);
      if (dd < 0.02 && s.pos.distanceTo(tgt) < 0.3 * sc) return null;
      const yaw = Math.hypot(x - s.pos.x, z - s.pos.z) > 0.15 ? headingTo(x, z) : s.yaw;
      return want(s.carrot.clone(), "swim", { rate: 6, yaw }, { kick: 0.85 });
    };
    const walkTo = (g: THREE.Vector3, speed = 0.85): Want | null => {
      const tgt = landP(g, R.walkH);
      const dd = travel(tgt, speed * sc);
      if (dd < 0.02 && s.pos.distanceTo(tgt) < 0.12 * sc) {
        s.ground = g.y;
        return null;
      }
      const yaw = Math.hypot(g.x - s.pos.x, g.z - s.pos.z) > 0.08 ? headingTo(g.x, g.z) : s.yaw;
      const p = s.carrot.clone();
      p.y += 0.035 * sc * Math.abs(Math.sin(w.t * 9.5));
      return want(p, "walk", { rate: 8, yaw }, { gait: 1, eye: 1 });
    };
    const startHop = (b: THREE.Vector3, dur: number, apex: number, big: boolean) => (s.hop = { a: s.pos.clone(), b, t0: s.clk, dur, apex, big });
    const hopWant = (): Want => {
      const H = s.hop!;
      const u = clamp((s.clk - H.t0) / H.dur, 0, 1);
      const p = new THREE.Vector3().lerpVectors(H.a, H.b, u);
      p.y += H.apex * 4 * u * (1 - u);
      const horiz = Math.hypot(H.b.x - H.a.x, H.b.z - H.a.z) / H.dur;
      const vy = (H.b.y - H.a.y + H.apex * 4 * (1 - 2 * u)) / H.dur;
      return want(p, "swim", { rate: 40, vmax: 14 * sc, yaw: Math.atan2(H.b.x - H.a.x, H.b.z - H.a.z), pitch: clamp(Math.atan2(-vy, Math.max(0.2, horiz)), -1.15, 1.15) }, { kick: 0.2, eye: 1 });
    };
    const enterWater = (): Want | null => {
      if (!s.onLand) return null;
      const e = sh ? sh.entry : tmp2.set(sw.cx, 0, sw.cz);
      const b = new THREE.Vector3(e.x + (i ? 0.45 * sc : 0), 0, e.z + (i ? 0.35 * sc : 0));
      b.y = swimY(b.x, b.z);
      startHop(b, 0.85, 0.5 * sc, false);
      return hopWant();
    };
    /** Swim to the beach entry and scramble up to `g`; `brisk` = eager dock run (fast swim + quick climb). */
    const goShore = (g: THREE.Vector3, brisk = false): Want | null => {
      if (s.onLand) return walkTo(g, brisk ? 1.75 : 0.85);
      const ex = sh!.entry.x + (i ? 0.45 * sc : 0), ez = sh!.entry.z + (i ? 0.35 * sc : 0);
      const m = swimTo(ex, ez, brisk ? 2.5 : 1.5);
      if (m) return m;
      const dist = s.pos.distanceTo(landP(g, R.walkH));
      s.climb = { a: s.pos.clone(), g: g.clone(), t0: s.clk, dur: brisk ? Math.max(0.65, dist / (2.2 * sc)) : Math.max(1.3, dist / (0.8 * sc)) };
      return want(s.pos.clone(), "walk", {}, { gait: 1 });
    };
    const glideAt = (c: number, depth: number) => {
      const base = w.waterY - 0.1 * sc, low = Math.max(w.floorY, Math.min(base, w.waterY - 1.25 * sc));
      const at = (cc: number): V3 => {
        const dip = Math.pow(0.5 - 0.5 * Math.cos(cc * 1.5 + 0.7), 1.3);
        return [sw.cx + sw.ax * Math.sin(cc), lerp(base, low, dip * depth), sw.cz + sw.bz * Math.sin(2 * cc)];
      };
      const h = 0.03;
      const pa = at(c - 2 * h), p0 = at(c - h), p = at(c), p1 = at(c + h), pb = at(c + 2 * h);
      const vx = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2];
      const yawRate = wrapAngle(Math.atan2(pb[0] - p1[0], pb[2] - p1[2]) - Math.atan2(p0[0] - pa[0], p0[2] - pa[2])) / (2 * h);
      const near = base - low > 0.01 ? clamp((p[1] - low) / (base - low), 0, 1) : 1;
      return {
        p: new THREE.Vector3(p[0], p[1] + (w.surf(p[0], p[2]) - w.waterY) * near, p[2]),
        yaw: Math.atan2(vx, vz),
        pitch: clamp(Math.atan2(-vy, Math.hypot(vx, vz)), -0.5, 0.5),
        bank: clamp(-yawRate * 0.15, -0.44, 0.44),
      };
    };
    const nearestC = () => {
      let best = 0, bd = Infinity;
      for (let c = 0; c < Math.PI * 2; c += 0.15) {
        const dd = (sw.cx + sw.ax * Math.sin(c) - s.pos.x) ** 2 + (sw.cz + sw.bz * Math.sin(2 * c) - s.pos.z) ** 2;
        if (dd < bd) [bd, best] = [dd, c];
      }
      return best;
    };
    /** Streamlined figure-8 glide with banking + an occasional 360° barrel roll; the mate chases in tandem. */
    const glide = (startPhase: number, depth: number, tandem: boolean, rolls = true): Want => {
      if (s.phase < startPhase) {
        const c = nearestC(), g = glideAt(c, depth);
        if (g.p.distanceTo(s.pos) > 0.9 * sc) {
          const m = swimTo(g.p.x, g.p.z);
          if (m) return m;
        }
        s.glideC = c;
        next(startPhase);
        s.barrelAt = !rolls ? 1e9 : forced && beh === "glide_arc" ? 0.7 : 2.5 + Math.random() * 3;
      }
      if (tandem && lead && !lead.onLand && lead.phase >= startPhase) s.glideC = lead.glideC - 0.8;
      else s.glideC += sdt * 0.32;
      const g = glideAt(s.glideC, depth);
      const e = el();
      s.barrel = e > s.barrelAt && e < s.barrelAt + 1.3 ? Math.PI * 2 * smooth((e - s.barrelAt) / 1.3) : 0;
      return want(g.p, "swim", { rate: 3, yaw: g.yaw, pitch: g.pitch, bank: g.bank }, { kick: 0.75 });
    };
    /** Belly-up float drifting in a lazy circle, tapping the clam; paired → side by side holding paws. */
    const float = (holdHands: boolean): Want => {
      if (s.phase < 1) {
        s.anchor.set(clamp(s.pos.x, sw.cx - sw.ax * 0.75, sw.cx + sw.ax * 0.75), 0, clamp(s.pos.z, sw.cz - sw.bz, sw.cz + sw.bz));
        if (s.anchor.distanceTo(tmp.set(s.pos.x, 0, s.pos.z)) > 0.9 * sc) {
          const m = swimTo(s.anchor.x, s.anchor.z);
          if (m) return m;
        }
        s.ang = Math.atan2(s.pos.z - s.anchor.z, s.pos.x - s.anchor.x) || 0;
        next(1);
      }
      if (holdHands && lead) {
        const side = 0.66 * sc;
        const x = lead.pos.x - Math.cos(lead.yaw) * side, z = lead.pos.z + Math.sin(lead.yaw) * side;
        return want(new THREE.Vector3(x, floatY(x, z), z), "back", { rate: 5, yaw: lead.yaw }, { kick: 0.3, holdL: 1, tap: 0.4, lookYaw: -0.25 });
      }
      s.ang += sdt * 0.22;
      const r = 0.6 * sc;
      const x = s.anchor.x + Math.cos(s.ang) * r, z = s.anchor.z + Math.sin(s.ang) * r;
      if (holdHands && w.t > s.nextHeart) {
        s.nextHeart = w.t + 1.1;
        fx.hearts(tmp.set(s.pos.x - Math.cos(s.yaw) * 0.33 * sc, s.pos.y + 0.45 * sc, s.pos.z + Math.sin(s.yaw) * 0.33 * sc), 2);
      }
      return want(new THREE.Vector3(x, floatY(x, z), z), "back", { rate: 3, yaw: Math.atan2(-Math.sin(s.ang), Math.cos(s.ang)) }, { kick: 0.3, tap: holdHands ? 0.3 : 1, holdR: holdHands ? 1 : 0, lookYaw: holdHands ? 0.25 : 0.2 * Math.sin(w.t * 0.5) });
    };
    const sitAt = (g: THREE.Vector3, e: number): Want => {
      let yaw = sh!.face, lookYaw = 0;
      if (w.night && sh!.lantern) {
        // half-turn toward the glowing lantern, eyes up to the stars
        const toL = wrapAngle(Math.atan2(sh!.lantern.x - g.x, sh!.lantern.z - g.z) - sh!.face);
        yaw = sh!.face + 0.45 * toL;
        lookYaw = 0.35 * clamp(toL, -1, 1);
      }
      const groom = Math.max(0, Math.sin(Math.PI * clamp((e - 2.2 - i * 0.8) / 1.8, 0, 1)));
      return want(landP(g, R.sitH), "sit", { rate: 5, yaw }, { groom, lookYaw: lookYaw + (1 - groom) * 0.5 * Math.sin(e * 0.8 + i * 1.7), lookPitch: w.night ? -0.4 : -0.05, lookRoll: 0.12 * groom * Math.sin(e * 9) });
    };
    /** Curved swoop: arcs down along a natural spine arch, skims the seabed, arcs back up. */
    const diveWant = (u: number): Want => {
      const D = s.dive!;
      const k = D.curve / D.len, base = w.waterY - 0.1 * sc;
      const at = (uu: number): V3 => {
        const h = D.h0 + D.curve * uu;
        let x = D.a.x + (Math.cos(D.h0) - Math.cos(h)) / k, z = D.a.z + (Math.sin(h) - Math.sin(D.h0)) / k;
        if (D.box) {
          x = clamp(x, sw.cx - sw.ax - 0.5 * sc, sw.cx + sw.ax + 0.5 * sc);
          z = clamp(z, sw.cz - sw.bz - 0.5 * sc, sw.cz + sw.bz + 0.5 * sc);
        }
        // plunge (dock dive): steep entry so the hop's downward speed carries straight into the glide
        return [x, base - D.depth * Math.pow(Math.sin(Math.PI * uu), D.plunge ? 0.75 : 1.3), z];
      };
      const a = at(u), b = at(Math.min(1, u + 0.01));
      const ds = Math.max(1e-4, Math.hypot(b[0] - a[0], b[2] - a[2]));
      return want(new THREE.Vector3(...a), "swim", { rate: 6, yaw: D.h0 + D.curve * u, pitch: clamp(Math.atan2(-(b[1] - a[1]), ds), -0.8, 0.8), bank: -Math.sign(D.curve) * 0.3 * Math.sin(Math.PI * u) }, { kick: 0.9 });
    };
    const setDive = (h0: number, len: number, depthMax: number, dur: number, box: boolean, plunge = false) => {
      const toC = Math.atan2(sw.cx - s.pos.x, sw.cz - s.pos.z);
      s.dive = { a: s.pos.clone(), h0, curve: (wrapAngle(toC - h0) >= 0 ? 1 : -1) * 1.35, len, depth: Math.max(0.15, Math.min(w.waterY - 0.1 * sc - w.floorY, depthMax)), dur, box, plunge };
    };
    const idle = (): Want => {
      if (s.onLand) return want(landP(tmp2.set(s.pos.x, s.ground, s.pos.z), R.sitH), "sit", { rate: 4 }, { lookYaw: 0.5 * Math.sin(w.t * 0.6) });
      return glide(20, 0.15, false, false);
    };

    // ---- in-flight transitions finish first ----
    s.barrel = 0;
    if (s.hop) {
      if (s.clk - s.hop.t0 < s.hop.dur) return hopWant();
      // touchdown on this exact frame: snap onto the landing point, splash, and carry straight on
      const H = s.hop;
      s.hop = null;
      s.onLand = false;
      s.pos.copy(H.b);
      fx.splash(H.b.x, H.b.z, H.big ? 26 : 10, H.big ? 1.25 : 0.6);
      if (H.big) fx.bubbles(H.b, 12);
      s.pt = s.clk;
      s.carrot.copy(H.b);
    }
    if (s.climb) {
      const C = s.climb, u = (s.clk - C.t0) / C.dur;
      const b = landP(C.g, R.walkH);
      if (u < 1) return want(new THREE.Vector3().lerpVectors(C.a, b, smooth(u)), "walk", { rate: 10, yaw: Math.atan2(b.x - C.a.x, b.z - C.a.z), pitch: -0.4 * Math.sin(Math.PI * Math.min(1, u * 1.4)) }, { gait: 1, eye: 1 });
      s.climb = null;
      s.onLand = true;
      s.ground = C.g.y;
      s.carrot.copy(b);
    }
    if (w.dry) {
      s.pt = s.clk;
      s.carrot.copy(s.pos);
      return want(new THREE.Vector3(s.pos.x, (s.onLand ? s.ground : w.dryY) + R.sitH * sc, s.pos.z), "sit", { rate: 3, yaw: headingTo(w.cam.x, w.cam.z) }, { lookPitch: -0.3, lookYaw: 0.3 * Math.sin(w.t * 0.45) });
    }

    switch (beh) {
      case "glide_arc": {
        const m = enterWater();
        if (m) return m;
        const g = glide(1, 0.55, paired);
        if (s.phase === 1 && el() > 9) s.done = true;
        return g;
      }
      case "backstroke_float": {
        const m = enterWater();
        if (m) return m;
        const f = float(paired);
        if (s.phase === 1 && el() > 10) s.done = true;
        return f;
      }
      case "pair_play": {
        const m = enterWater();
        if (m) return m;
        // (a) float holding paws with hearts, then (b) chase each other in tandem arcs
        if (s.phase <= 1 && !(lead ? lead.phase >= 2 : s.phase === 1 && el() > 7.5)) return float(true);
        if (s.phase < 2) next(2);
        const g = glide(3, 0.45, true);
        if (s.phase === 3 && el() > 6.5) s.done = true;
        return g;
      }
      case "shore_sit": {
        const g = i ? sh!.sit2 : sh!.sit;
        if (s.phase === 0) {
          const m = goShore(g);
          if (m) return m;
          next(1);
        }
        if (el() > 7) s.done = true;
        return sitAt(g, el());
      }
      case "dock_jump": {
        // leader heads straight for the dock (no sit detour); the mate waits its turn on the sand
        const g = i ? sh!.sit2 : sh!.dockBase;
        if (s.phase === 0) {
          const m = goShore(g, !i);
          if (m) return m;
          next(i ? 10 : 2);
        }
        // the mate sits shoulder-to-shoulder and takes its turn once the leader has leapt
        if (s.phase === 10) {
          if (!lead || lead.phase >= 4 || lead.done) next(1);
          else return sitAt(g, el());
        }
        if (s.phase === 1) {
          const m = walkTo(sh!.dockBase, 1.75);
          if (m) return m;
          next(2);
        }
        if (s.phase === 2) {
          const m = walkTo(sh!.dockTip, 1.75);
          if (m) return m;
          next(3);
        }
        if (s.phase === 3) {
          // crisp springy 0.32 s crouch, then a snappy head-first parabolic dive
          const e = el();
          const dirYaw = Math.atan2(sh!.landing.x - sh!.dockTip.x, sh!.landing.z - sh!.dockTip.z);
          if (e > 0.32) {
            const b = new THREE.Vector3(sh!.landing.x + (i ? 0.35 * sc : 0), 0, sh!.landing.z);
            b.y = swimY(b.x, b.z);
            startHop(b, 0.66, 0.85 * sc, true);
            next(4);
            return hopWant();
          }
          return want(landP(sh!.dockTip, R.walkH * (1 - 0.28 * smooth(e / 0.22))), "crouch", { rate: 14, yaw: dirYaw }, { eye: 1, lookPitch: -0.1 + 0.05 * Math.sin(e * 20) });
        }
        if (s.phase === 4) {
          // underwater sweep launched from the splash point at the hop's own forward speed
          if (!s.dive) {
            const L = 2.6 * sc, hopV = Math.hypot(sh!.landing.x - sh!.dockTip.x, sh!.landing.z - sh!.dockTip.z) / 0.66;
            setDive(s.yaw, L, 1.2 * sc, clamp(L / Math.max(0.5, hopV), 1.1, 2.2), false, true);
          }
          const u = el() / s.dive!.dur;
          if (u < 1) return diveWant(u);
          s.dive = null;
          s.done = true;
          next(5);
        }
        return idle();
      }
      case "dive_swoop": {
        const m = enterWater();
        if (m) return m;
        if (s.phase === 0) {
          setDive(lead?.dive ? lead.dive.h0 : Math.atan2(sw.cx - s.pos.x, sw.cz - s.pos.z) + (Math.random() - 0.5) * 1.2, 3.4 * sc, 1.5 * sc, 5.2, true);
          next(1);
        }
        if (s.dive) {
          const u = el() / s.dive.dur;
          if (u < 1) return diveWant(u);
          s.dive = null;
        }
        s.done = true;
        return idle();
      }
    }
    return idle();
  }

  function reactWant(s: PetSt, R: Rig, w: PetWorld, fx: PetFx): Want | null {
    const r = s.react!;
    const e = Math.max(0, w.t - r.t0);
    if (e > (r.kind === "drink" ? 2.5 : r.kind === "pet" ? 1.5 : 1.4)) {
      s.react = null;
      s.carrot.copy(s.pos);
      return null;
    }
    const sc = w.scale;
    const land = s.onLand || w.dry;
    const p = new THREE.Vector3(s.pos.x, land ? (s.onLand ? s.ground : w.dryY) + R.sitH * sc : w.surf(s.pos.x, s.pos.z) - 0.3 * sc, s.pos.z);
    const base: Omit<Want, "d"> = { p, rate: 9, vmax: 3 * sc, yaw: Math.atan2(w.cam.x - s.pos.x, w.cam.z - s.pos.z), pitch: 0, bank: 0 };
    const pose: PoseName = land ? "sit" : "tread";
    if (r.kind === "pet") {
      p.y += (Math.sin(Math.PI * clamp(e / 0.8, 0, 1)) * 0.55 + Math.sin(Math.PI * clamp((e - 0.8) / 0.45, 0, 1)) * 0.18) * sc;
      if (!r.fx && w.t >= r.t0) {
        r.fx = true;
        R.head.getWorldPosition(tmp);
        fx.hearts(tmp, 5);
        if (!land) fx.splash(s.pos.x, s.pos.z, 8, 0.6);
      }
      return { ...base, d: { pose, wave: 1, eye: 0.25, lookRoll: 0.12 * Math.sin(e * 8) } };
    }
    if (r.kind === "wave") return { ...base, d: { pose, hi: 1, eye: 0.8, lookPitch: -0.1, lookRoll: 0.2 } };
    if (!r.fx) {
      r.fx = true;
      if (!land) fx.splash(s.pos.x + 0.5 * sc, s.pos.z, 10, 0.7);
    }
    const sip = Math.sin(Math.PI * clamp(e / 2.3, 0, 1));
    return { ...base, d: { pose, cup: sip, eye: 0.35, lookPitch: -0.4 * sip } };
  }

  return {
    get behavior() {
      return beh;
    },
    command(c: PetCommand) {
      pending.push(c);
    },
    update(rigs: Rig[], w: PetWorld, fx: PetFx, mood: string, dt: number) {
      paired = rigs.length > 1;
      while (pets.length < rigs.length) {
        const lead = pets[0];
        const s = lead
          ? newPet(new THREE.Vector3(w.swim.cx - 0.6 * w.scale, w.waterY - 0.1 * w.scale, w.swim.cz), lead.yaw)
          : newPet(rigs[0].root.position.lengthSq() ? rigs[0].root.position : new THREE.Vector3(w.swim.cx, w.waterY - 0.1 * w.scale, w.swim.cz + 0.3));
        if (lead) s.clk = s.pt = lead.clk;
        pets.push(s);
      }
      pets.length = rigs.length;
      const nightNow = !opts.waterOnly && w.night;
      if (night === null || nightNow !== night) {
        night = nightNow;
        idx = 0;
        begin(seq()[0], w);
      }
      for (const c of pending) {
        if (c === "pet" || c === "wave" || c === "drink") {
          pets.forEach((s, i) => {
            if ((i === 0 || c === "pet") && !s.hop && !s.climb) s.react = { kind: c, t0: w.t + i * 0.25, fx: false };
          });
        } else begin(c, w, true);
      }
      pending = [];
      behT += dt;

      pets.forEach((s, i) => {
        const R = rigs[i];
        const W = (s.react && reactWant(s, R, w, fx)) || think(s, R, i, i ? pets[0] : null, w, fx, dt * w.pace);
        if (!s.react) s.clk += dt * w.pace;
        if (s.hop) {
          // mid-leap: ride the parabola exactly (zero lag) with fast heading/pitch tracking
          s.pos.copy(W.p);
          s.yaw += wrapAngle(W.yaw - s.yaw) * (1 - Math.exp(-dt * 20));
          s.pitch = lerp(s.pitch, W.pitch, 1 - Math.exp(-dt * 20));
        } else {
          // silky follow with a speed cap so nothing ever teleports
          tmp.lerpVectors(s.pos, W.p, 1 - Math.exp(-dt * W.rate)).sub(s.pos);
          const cap = W.vmax * dt;
          if (tmp.length() > cap) tmp.setLength(cap);
          s.pos.add(tmp);
          s.yaw += wrapAngle(W.yaw - s.yaw) * (1 - Math.exp(-dt * 4.5));
          s.pitch = lerp(s.pitch, W.pitch, 1 - Math.exp(-dt * Math.min(W.rate, 10)));
        }
        s.bank = lerp(s.bank, W.bank, 1 - Math.exp(-dt * 4));
        R.root.position.copy(s.pos);
        R.root.rotation.set(s.pitch, s.yaw, s.bank);
        // snappy posture blend while leaping/diving so the body stretches head-first instantly
        poseRig(R, { ...DRIVE0, eye: R.baseEye, ...W.d, mood, barrel: s.barrel }, w.t, dt, s.hop || s.dive ? 12 : 3.4);
        // trailing bubbles underwater + a soft ring whenever it breaks the surface
        if (!s.onLand && !s.hop && s.pos.y < w.waterY - 0.35 * w.scale && w.t > s.nextTrail) {
          s.nextTrail = w.t + 0.13;
          R.tailTip.getWorldPosition(tmp2);
          fx.bubble(tmp2);
        }
        const under = s.pos.y < w.waterY - 0.3 * w.scale;
        if (s.wasUnder && !under && !s.onLand && !s.hop && w.t - s.lastBreach > 2) {
          s.lastBreach = w.t;
          fx.splash(s.pos.x, s.pos.z, 6, 0.45);
        }
        s.wasUnder = under;
      });

      if ((pets.length && pets.every((s) => s.done)) || behT > 45) {
        if (!forced) idx++;
        begin(seq()[idx % seq().length], w);
      }
    },
  };
}

export { disposeTree as disposeObject3D, waveAt };

/* ---------------- component ---------------- */

const ACTION_CMD: Record<Aquarium3DAction, PetCommand> = { pet: "pet", glide: "glide_arc", backstroke: "backstroke_float", shore: "shore_sit", dock: "dock_jump" };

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
    const bubbles = pool(scene, 40, unit, () => new THREE.MeshPhysicalMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1, emissive: "#000000", depthWrite: false }), 3);
    const drops = pool(scene, 44, unit, () => new THREE.MeshPhysicalMaterial({ color: "#9EDBE4", transparent: true, opacity: 0.85, roughness: 0.08, clearcoat: 1 }), 3);
    const heartGeo = heartGeometry();
    const hearts = pool(scene, 14, heartGeo, () => gloss("#FF5C8A", { transparent: true, roughness: 0.2 }), 4);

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

    // pets: the active companion + (when paired) its honey-tinted mate
    let rigs: Rig[] = [];
    let born: number[] = [];
    const syncRigs = (p: Aquarium3DProps, t: number) => {
      const n = p.paired ? 2 : 1;
      const spec = (i: number) => ({ a: i ? ("none" as AccessoryId) : p.accessory, mate: i > 0 });
      const next: Rig[] = [];
      for (let i = 0; i < Math.max(n, rigs.length); i++) {
        const R = rigs[i];
        if (i >= n) {
          if (R) {
            scene.remove(R.root);
            disposeTree(R.root);
          }
          continue;
        }
        const sp = spec(i);
        if (R && R.species === p.species && R.accessory === sp.a) {
          next.push(R);
          continue;
        }
        const nr = createPetRig(p.species, sp.a, sp.mate);
        if (R) {
          nr.root.position.copy(R.root.position);
          nr.root.rotation.copy(R.root.rotation);
          Object.assign(nr.pose, R.pose);
          scene.remove(R.root);
          disposeTree(R.root);
        }
        scene.add(nr.root);
        born[i] = t;
        next.push(nr);
      }
      rigs = next;
      born = born.slice(0, n);
    };
    const life = createPetLife();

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

    const t0 = performance.now() / 1000;
    let last = t0;
    let tNow = 0;
    let waterY = waterFor(live.current.waterPct);
    let lastActKey = live.current.action?.key ?? -1;
    let lastDrinking = live.current.drinking;
    let nextAmbient = 0;
    let ripple = { x: 0, z: 0, t: -10, a: 0 };
    const tmp = new THREE.Vector3();
    const tmpV = new THREE.Vector3();

    setHabitat(live.current.habitat);
    syncRigs(live.current, 0);

    const splashAt = (x: number, z: number, n: number, power: number) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        emit(drops, tmp.set(x, waterY + 0.05, z), tmpV.set(Math.cos(a) * (0.8 + Math.random()) * power, (2.4 + Math.random() * 1.6) * power, Math.sin(a) * 0.6 * power), 0.04 + Math.random() * 0.035, 1.2);
      }
      ripple = { x, z, t: tNow, a: 0.12 * power };
    };
    const fx: PetFx = {
      splash: splashAt,
      bubble: (p) => emit(bubbles, p, tmpV.set(0, 0.8, 0), 0.03 + Math.random() * 0.035, 3),
      bubbles: (p, n) => {
        for (let i = 0; i < n; i++) emit(bubbles, tmp.set(p.x + (Math.random() - 0.5) * 0.6, p.y - 0.2 + (Math.random() - 0.5) * 0.4, p.z + (Math.random() - 0.5) * 0.4), tmpV.set(0, 0.9 + Math.random() * 0.5, 0), 0.04 + Math.random() * 0.06, 4);
      },
      hearts: (p, n) => {
        for (let i = 0; i < n; i++) {
          const o = i - (n - 1) / 2;
          emit(hearts, tmp.copy(p).add(tmpV.set(o * 0.18, 0.3, 0.2)), tmpV.set(o * 0.35, 1.3 + (i % 2) * 0.5, 0.3), 0.18 + (i % 3) * 0.05, 1.4);
        }
      },
    };
    const world: PetWorld = {
      t: 0,
      waterY,
      floorY: 0.55,
      surf: (x, z) => waterY + 0.04 + waveAt(x, z, tNow) * 0.8,
      swim: { cx: 0.6, cz: 0.25, ax: 1.7, bz: 0.62 },
      shore: null,
      cam: camera.position,
      night: false,
      dry: false,
      dryY: 0.1,
      scale: PET_SCALE,
      pace: 1,
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, now - last);
      last = now;
      const t = now - t0;
      tNow = t;
      const p = live.current;
      if (!habitat || p.habitat !== habitat.id) setHabitat(p.habitat);
      if (rigs.length !== (p.paired ? 2 : 1) || rigs[0].species !== p.species || rigs[0].accessory !== p.accessory) syncRigs(p, t);
      if (p.action && p.action.key !== lastActKey) {
        lastActKey = p.action.key;
        life.command(ACTION_CMD[p.action.kind]);
      }
      if (p.drinking && !lastDrinking) life.command("drink");
      lastDrinking = p.drinking;
      if (!visible) return;

      // water level eases toward hydration
      waterY = lerp(waterY, waterFor(p.waterPct), 1 - Math.exp(-dt * 1.6));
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

      // ---- autonomous otter life (glide, float, shore, dock jump, dive, pair play) ----
      world.t = t;
      world.waterY = waterY;
      world.shore = habitat!.shore;
      world.night = p.habitat === "aurora_lagoon";
      world.dry = p.waterPct < 20;
      world.pace = p.mood === "zoomies" ? 1.4 : p.mood === "resting" ? 0.55 : 1;
      life.update(rigs, world, fx, p.mood, dt);
      rigs.forEach((R, i) => {
        const b = clamp((t - (born[i] ?? 0)) / 0.55, 0, 1);
        const pop = b < 1 ? 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2) : 1;
        R.root.scale.setScalar(PET_SCALE * Math.max(0.3, pop));
      });
      if (p.mood === "overcaffeinated") rigs[0].root.position.x += 0.012 * Math.sin(t * 47);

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
