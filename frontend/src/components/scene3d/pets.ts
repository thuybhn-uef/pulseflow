"use client";

/** Articulated 3D pet rigs: 5 species, signature outfits, mate variant. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import { buildAccessory, type Dims } from "./accessories";
import { HALF_PI, add, clay, gloss, grp, heartGeometry, starGeometry, type V3 } from "./materials";

/* ---------------- companion rigs (V11: articulated posture skeleton) ---------------- */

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

export const SMOOTH_KEYS = ["kick", "gait", "lookYaw", "lookPitch", "lookRoll", "groom", "tap", "holdL", "holdR", "wave", "hi", "cup"] as const;
export type SmoothKey = (typeof SMOOTH_KEYS)[number];
