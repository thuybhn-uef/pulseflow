"use client";

/** Tank habitats: themes, fish, swimmers, sand shore / dock / lantern props. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { HabitatId } from "@/lib/types";
import type { ShoreSpots } from "./behaviors";
import { TANK_D, TANK_W, add, clamp, clay, gloss, grp, starGeometry, waveAt } from "./materials";

/* ---------------- habitats ---------------- */

export type HabitatTheme = { sand: string; slab: string; water: string; deep: string; sky: string; hemi: [string, string, number]; key: [string, number]; glow: boolean };
export const THEMES: Record<HabitatId, HabitatTheme> = {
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
