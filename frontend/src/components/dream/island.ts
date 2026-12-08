"use client";

/** Dream island: sand beach, wooden dock, lantern, palm / pavilion / crystals + ShoreSpots waypoints. */
import * as THREE from "three";
import type { HabitatId } from "@/lib/types";
import { habitatTheme } from "../scene3d/habitats";
import { add, clay, grp } from "../scene3d/materials";
import type { ShoreSpots } from "../scene3d/behaviors";

export function buildIsland(habitat: HabitatId, waterTop: number) {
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
