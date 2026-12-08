"use client";

/** Scene3D foundation: tank constants, wave math, clay/gloss materials, mesh helpers, particle pools. */
import * as THREE from "three";

export type V3 = [number, number, number];
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const smooth = (x: number) => {
  const c = clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const waveAt = (x: number, z: number, t: number) =>
  0.055 * Math.sin(1.4 * x + 1.8 * t) + 0.04 * Math.sin(1.9 * z - 1.3 * t + 0.6 * x) + 0.02 * Math.sin(3.3 * (x + z) + 2.7 * t);

export const TANK_W = 7.4;
export const TANK_D = 4.2;
export const PET_SCALE = 0.9;
export const waterFor = (pct: number) => 0.22 + 2.08 * clamp(pct / 75, 0, 1);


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
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
  });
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
export function starGeometry(outer: number, inner: number, bevel: number) {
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

export const HALF_PI = Math.PI / 2;
