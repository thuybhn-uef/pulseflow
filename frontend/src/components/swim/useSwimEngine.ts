"use client";

/**
 * Behaviour engine for the lagoon: one rAF loop that springs the water level, redraws three
 * wave layers and steers the leader pet (+ its pair mate) through cruise → glide → gulp → float → loop.
 * Per frame it only writes transform / `d` attributes on refs; React state changes only on pose changes.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { arcControl, bezier, clamp, easeInOut, figure8, levelY, rng, springStep, wavePath, type Vec } from "@/lib/ottisip/swim-math";
import { useCalmMotion, useRafLoop } from "@/lib/ottisip/useRafLoop";
import type { CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";
import type { PetPose } from "./SwimPet";

type Mode = "cruise" | "glide" | "rise" | "gulp" | "float" | "loop";
export type EngineInput = {
  pct: number;
  mood: OttiDisplayMood;
  species: CompanionSpecies;
  paired: boolean;
  /** Increments on every logged drink → dart to the surface, gulp, splash. */
  gulpKey: number;
  /** Increments when the goal is newly reached while safety is ok → one loop-de-loop. */
  celebrateKey: number;
  /** Safety status ≠ ok: swim slow & low, no celebrations. */
  caution: boolean;
  /** Pet scale (1 ≈ 90 px long). */
  scale: number;
};
export type Splash = { key: number; x: number; y: number };

const WAVE_TOP = 14; // the wave band svg sits 14 px above the water div's top edge

export function useSwimEngine(boxRef: RefObject<HTMLDivElement | null>, input: EngineInput) {
  const inRef = useRef(input);
  inRef.current = input;
  const calm = useCalmMotion();
  const size = useRef({ w: 0, h: 0 });
  const [measured, setMeasured] = useState({ w: 0, h: 0 });
  const [pose, setPose] = useState<PetPose>("swim");
  const [splash, setSplash] = useState<Splash | null>(null);

  const refs = {
    leader: useRef<SVGGElement>(null),
    leaderHead: useRef<SVGGElement>(null),
    mate: useRef<SVGGElement>(null),
    mateHead: useRef<SVGGElement>(null),
    label: useRef<SVGGElement>(null),
    back: useRef<HTMLDivElement>(null),
    front: useRef<HTMLDivElement>(null),
    waves: [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null), useRef<SVGPathElement>(null)],
  };

  const S = useRef({
    init: false, x: 0, y: 0, vx: 0, vy: 0, mx: 0, my: 0, mvx: 0, mvy: 0, lvl: 0, lvlV: 0,
    face: 1, faceS: 1, mface: 1, mfaceS: 1, pitch: 0, mpitch: 0,
    mode: "cruise" as Mode, modeT: 0, dur: 0, phase: 0, A: 0.34, B: 0.8, period: 11, loops: 0,
    from: { x: 0, y: 0 } as Vec, ctrl: { x: 0, y: 0 } as Vec, to: { x: 0, y: 0 } as Vec,
    energy: 1, gulpKey: input.gulpKey, celebrateKey: input.celebrateKey, splashN: 0, pose: "swim" as PetPose,
    rand: rng(Math.floor(Math.random() * 1e9)),
  });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      size.current = { w, h };
      setMeasured({ w: Math.round(w), h: Math.round(h) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [boxRef]);

  useRafLoop(boxRef, (t, rawDt) => {
    const { w, h } = size.current;
    if (!w || !h) return;
    const s = S.current;
    const p = inRef.current;
    const slow = calm.current;
    const dt = rawDt * (slow ? 0.5 : 1);
    const R = s.rand;

    // --- water level + waves ---
    const target = levelY(h, p.pct);
    if (!s.init) {
      s.lvl = target;
      s.x = w * 0.5;
      s.y = Math.min(h - 50, target + 60);
      s.mx = s.x - 50;
      s.my = s.y + 14;
      s.init = true;
    }
    [s.lvl, s.lvlV] = springStep(s.lvl, s.lvlV, target, rawDt, 30, 10);
    s.energy += (1 - s.energy) * Math.min(1, rawDt * 1.6);
    const lv = `translate3d(0, ${s.lvl.toFixed(1)}px, 0)`;
    if (refs.back.current) refs.back.current.style.transform = lv;
    if (refs.front.current) refs.front.current.style.transform = lv;
    refs.waves.forEach((r, i) => r.current?.setAttribute("d", wavePath(w, WAVE_TOP, 30, t, i as 0 | 1 | 2, s.energy)));

    // --- swim zone (between surface and seabed) ---
    const surface = s.lvl;
    const top = surface + 22 * p.scale;
    const floor = Math.max(top + 8, h - 44 * p.scale);
    const margin = 52 * p.scale;
    const forcedFloat = p.mood === "resting" || (p.mood === "hydrated" && !p.caution);

    // --- events ---
    if (p.gulpKey !== s.gulpKey) {
      s.gulpKey = p.gulpKey;
      s.mode = "rise";
      s.modeT = 0;
      s.dur = 1.1;
      s.from = { x: s.x, y: s.y };
      s.to = { x: clamp(s.x + s.face * 40, margin, w - margin), y: surface + 8 };
      s.ctrl = arcControl(s.from, s.to, 10);
    } else if (p.celebrateKey !== s.celebrateKey) {
      s.celebrateKey = p.celebrateKey;
      if (!slow && !p.caution) {
        s.mode = "loop";
        s.modeT = 0;
        s.dur = 1.5;
        s.from = { x: s.x, y: Math.max(s.y, top + 46) };
      }
    }

    s.modeT += dt;
    let tx = s.x;
    let ty = s.y;
    let k = 14;
    switch (s.mode) {
      case "rise": {
        const q = bezier(s.from, s.ctrl, s.to, easeInOut(Math.min(1, s.modeT / s.dur)));
        tx = q.x;
        ty = q.y;
        k = 40;
        if (s.modeT >= s.dur) {
          s.mode = "gulp";
          s.modeT = 0;
          s.dur = 1.5;
          if (!slow) s.energy = 2.4;
          setSplash({ key: ++s.splashN, x: s.to.x, y: surface });
        }
        break;
      }
      case "gulp":
        tx = s.to.x;
        ty = surface + 8 + Math.sin(s.modeT * 12) * 1.5;
        if (s.modeT >= s.dur) s.mode = "cruise";
        break;
      case "glide": {
        const q = bezier(s.from, s.ctrl, s.to, easeInOut(Math.min(1, s.modeT / s.dur)));
        tx = q.x;
        ty = q.y;
        if (s.modeT >= s.dur) s.mode = "cruise";
        break;
      }
      case "loop": {
        const a = (Math.min(1, s.modeT / s.dur) * 2 * Math.PI) * -s.face;
        tx = s.from.x + Math.sin(a) * 38 * p.scale;
        ty = s.from.y - 38 * p.scale + Math.cos(a) * 38 * p.scale;
        k = 60;
        if (s.modeT >= s.dur) s.mode = "cruise";
        break;
      }
      case "float":
        tx = clamp(w / 2 + Math.sin(t * 0.25) * w * 0.16, margin, w - margin);
        ty = surface + 3;
        k = 6;
        if (!forcedFloat && s.modeT > s.dur) s.mode = "cruise";
        break;
      default: {
        // cruise: figure-8; mood sets the tempo, thirst & caution keep it low and slow
        const tempo = p.caution ? 0.55 : p.mood === "thirsty" ? 0.7 : p.mood === "zoomies" ? 1.5 : p.mood === "overcaffeinated" ? 1.3 : 1;
        const prev = s.phase;
        s.phase += (dt * tempo * 2 * Math.PI) / s.period;
        const zoneH = floor - top;
        const capy = p.species === "capybara"; // capybaras swim with their nose above water
        const cy = capy ? surface + 10 : p.caution || p.mood === "thirsty" ? floor - zoneH * 0.25 : (top + floor) / 2;
        const B = capy ? 4 : (zoneH / 2) * (p.caution ? 0.3 : s.B);
        const q = figure8(s.phase, w / 2, cy, Math.max(10, Math.min(w * s.A, w / 2 - margin)), B);
        tx = q.x;
        ty = clamp(q.y, top, floor);
        if (Math.floor(s.phase / (2 * Math.PI)) !== Math.floor(prev / (2 * Math.PI))) {
          s.loops++;
          s.A = 0.26 + R() * 0.14;
          s.B = 0.6 + R() * 0.35;
          s.period = 9 + R() * 5;
        }
        if (forcedFloat || (s.loops >= 3 && R() < 0.004)) {
          s.mode = "float";
          s.modeT = 0;
          s.dur = 8 + R() * 5;
          s.loops = 0;
        } else if (!p.caution && R() < dt / 8) {
          s.mode = "glide";
          s.modeT = 0;
          s.dur = 1.8;
          s.from = { x: s.x, y: s.y };
          s.to = { x: margin + R() * (w - 2 * margin), y: top + R() * Math.max(1, floor - top) };
          s.ctrl = arcControl(s.from, s.to, 30 * p.scale);
        }
      }
    }

    // --- leader: spring toward target, face travel direction, pitch with the slope ---
    [s.x, s.vx] = springStep(s.x, s.vx, tx, dt, k, 2 * Math.sqrt(k) * 0.9);
    [s.y, s.vy] = springStep(s.y, s.vy, ty, dt, k, 2 * Math.sqrt(k) * 0.9);
    const floating = s.mode === "float";
    if (Math.abs(s.vx) > 8 && !floating) s.face = Math.sign(s.vx);
    s.faceS += (s.face - s.faceS) * Math.min(1, dt * 7);
    const wantPitch = floating ? 0 : s.mode === "gulp" ? -0.42 : clamp(Math.atan2(s.vy, Math.abs(s.vx) + 18), -0.6, 0.6);
    s.pitch += (wantPitch - s.pitch) * Math.min(1, dt * 6);
    place(refs.leader.current, refs.leaderHead.current, s.x, s.y, s.pitch, s.face, s.faceS, p.scale);
    refs.label.current?.setAttribute("transform", `translate(${clamp(s.x, 96, w - 96).toFixed(1)} ${Math.max(40, s.y - 44 * p.scale).toFixed(1)})`);

    // --- pair mate: trails behind and a little below, lazier spring = natural follow ---
    if (p.paired) {
      const mtx = floating ? clamp(s.x - 82 * p.scale * s.face, margin * 0.6, w - margin * 0.6) : s.x - s.face * 84 * p.scale;
      const mty = floating ? surface + 4 : clamp(s.y + 22 * p.scale, top, floor + 6);
      [s.mx, s.mvx] = springStep(s.mx, s.mvx, mtx, dt, 9, 5.2);
      [s.my, s.mvy] = springStep(s.my, s.mvy, mty, dt, 9, 5.2);
      if (Math.abs(s.mvx) > 10 && !floating) s.mface = Math.sign(s.mvx);
      else if (floating) s.mface = s.face;
      s.mfaceS += (s.mface - s.mfaceS) * Math.min(1, dt * 6);
      const mp = floating ? 0 : clamp(Math.atan2(s.mvy, Math.abs(s.mvx) + 18), -0.6, 0.6);
      s.mpitch += (mp - s.mpitch) * Math.min(1, dt * 5);
      place(refs.mate.current, refs.mateHead.current, s.mx, s.my, s.mpitch, s.mface, s.mfaceS, p.scale * 0.86);
    }

    const nextPose: PetPose = floating ? "float" : s.mode === "glide" ? "glide" : s.mode === "gulp" ? "gulp" : "swim";
    if (nextPose !== s.pose) {
      s.pose = nextPose;
      setPose(nextPose);
    }
  });

  /** Where the leader is right now (for hearts on tap). */
  const leaderAt = (): Vec => ({ x: S.current.x, y: S.current.y });
  return { refs, pose, splash, size: measured, leaderAt };
}

function place(g: SVGGElement | null, head: SVGGElement | null, x: number, y: number, pitch: number, face: number, faceS: number, sc: number) {
  if (!g) return;
  const deg = (pitch * face * 180) / Math.PI;
  // Never let the turn squash to a 0-width sliver: keep |scaleX| ≥ 0.18 while flipping.
  const sx = (Math.abs(faceS) < 0.18 ? 0.18 * (Math.sign(faceS) || 1) : faceS) * sc;
  g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(2)}) scale(${sx.toFixed(3)} ${sc})`);
  head?.setAttribute("transform", `rotate(${(-0.6 * deg * face).toFixed(2)})`);
}
