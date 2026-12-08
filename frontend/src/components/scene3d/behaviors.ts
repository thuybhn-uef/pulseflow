"use client";

/** V11 autonomous 6-behaviour state machine (shared with Dream World). */
import * as THREE from "three";
import { clamp, lerp, smooth, wrapAngle, type V3 } from "./materials";
import type { PoseName, Rig } from "./pets";
import { DRIVE0, poseRig, type Drive } from "./posture";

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
