"use client";

/**
 * Behaviour engine for the lagoon: one rAF loop springs the water level, redraws three wave layers,
 * rides the sand shore + wooden dock on the waterline and steers the leader pet (+ pair mate) through
 * cruise · glide + loop · dive + breach · float · shore · dock leap · gulp · pet hop.
 * Pets render on a Retina canvas (`drawPets`); React state changes only for splashes.
 * Turn rule: `face` flips cleanly at the turn apex with a 140 ms plush bounce (|scaleX| 0.90 → 1),
 * plus a slight U-turn dip; the sprite is never interpolated through a thin sliver.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { arcControl, bezier, clamp, easeInOut, figure8, lerp, levelY, rng, springStep, wavePath, type Vec } from "@/lib/ottisip/swim-math";
import { useCalmMotion, useRafLoop } from "@/lib/ottisip/useRafLoop";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";
import { drawPets, emit, newPetDraw, petBox, type PetDraw, type PetFrame, type PetPose } from "./LivePetCanvas";

export type LagoonAction = "pet" | "glide" | "backstroke" | "shore" | "dock";
export type EngineInput = {
  pct: number;
  mood: OttiDisplayMood;
  species: CompanionSpecies;
  accessory: AccessoryId;
  paired: boolean;
  /** Increments on every logged drink → dart to the surface, gulp, splash. */
  gulpKey: number;
  /** Increments when the goal is newly reached while safety is ok → one loop-de-loop. */
  celebrateKey: number;
  /** One-tap behaviour request; a new `key` starts it (`pet` is handled by the Lagoon via `hop`). */
  action: { kind: LagoonAction; key: number } | null;
  /** Safety status ≠ ok: swim slow & low, no tricks. */
  caution: boolean;
  /** Pet scale (1 ≈ 104 px long). */
  scale: number;
};
export type Splash = { key: number; x: number; y: number; big?: boolean };

type Tag = "swim" | "glide" | "loop" | "dive" | "breach" | "rise" | "gulp" | "float" | "toShore" | "hopShore" | "shore" | "slide" | "toDock" | "hopDock" | "bounce" | "leap";
type Step = { tag: Tag; to: Vec; dur: number; lift?: number; hop?: boolean; hold?: boolean; end?: () => void };
type Body = { x: number; y: number; vx: number; vy: number; face: number; turnT: number; pitch: number; hopT: number };

const WAVE_TOP = 14; // the wave band svg sits 14 px above the water div's top edge
const FAST: Tag[] = ["glide", "loop", "dive", "breach", "toDock", "leap", "slide"];
const SIT: Tag[] = ["hopShore", "shore", "hopDock", "bounce"];
/** Width of the sand shore (left) and the wooden dock (right). */
export const propWidth = (w: number) => clamp(w * 0.24, 96, 220);
const body = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, face: 1, turnT: 9, pitch: 0, hopT: 9 });

/** Flip direction at the apex (never squash through 0): restart the 140 ms plush bounce. */
function steer(o: Body, want: number) {
  if (want && want !== o.face) {
    o.face = want;
    o.turnT = 0;
  }
}
function fill(d: PetDraw, o: Body, pose: PetPose, scale: number, under: boolean, wake: boolean, swirl: boolean) {
  const k = Math.min(1, o.turnT / 0.14);
  d.x = o.x;
  d.y = o.y + Math.sin(Math.PI * Math.min(1, o.turnT / 0.32)) * 5 * scale - (o.hopT < 0.55 ? Math.sin((Math.PI * o.hopT) / 0.55) * 24 * scale : 0);
  d.face = o.face;
  d.sx = 0.9 + 0.1 * (1 - (1 - k) * (1 - k));
  d.rot = o.pitch * o.face;
  Object.assign(d, { pose, scale, under, wake, swirl, speed: Math.hypot(o.vx, o.vy) });
}

export function useSwimEngine(boxRef: RefObject<HTMLDivElement | null>, input: EngineInput) {
  const inRef = useRef(input);
  inRef.current = input;
  const calm = useCalmMotion();
  const size = useRef({ w: 0, h: 0 });
  const [measured, setMeasured] = useState({ w: 0, h: 0 });
  const [splash, setSplash] = useState<Splash | null>(null);

  const refs = {
    canvas: useRef<HTMLCanvasElement>(null),
    label: useRef<SVGGElement>(null),
    back: useRef<HTMLDivElement>(null),
    front: useRef<HTMLDivElement>(null),
    shore: useRef<HTMLDivElement>(null),
    dock: useRef<HTMLDivElement>(null),
    waves: [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null), useRef<SVGPathElement>(null)],
  };
  const frame = useRef<PetFrame>({ species: input.species, accessory: input.accessory, surface: 0, t: 0, pets: [newPetDraw(true), newPetDraw(false)], parts: [] });

  const S = useRef({
    init: false, L: body(), M: body(), lvl: 0, lvlV: 0, steps: [] as Step[], stepT: 0, from: { x: 0, y: 0 } as Vec, ctrl: { x: 0, y: 0 } as Vec,
    phase: 0, A: 0.34, B: 0.8, period: 11, loops: 0, energy: 1, splashN: 0, splashT: 0, prevY: 0, mPrevY: 0,
    gulpKey: input.gulpKey, celebrateKey: input.celebrateKey, actKey: input.action?.key ?? 0,
    mateLeap: null as null | { from: Vec; to: Vec; t: number; lift: number },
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
    const { L, M } = s;
    const slow = calm.current;
    const dt = rawDt * (slow ? 0.5 : 1);
    const R = s.rand;
    const sc = p.scale;

    // --- water level + waves ---
    const target = levelY(h, p.pct);
    if (!s.init) {
      s.lvl = target;
      L.x = w * 0.5;
      L.y = Math.min(h - 50, target + 60);
      M.x = L.x - 60;
      M.y = L.y + 14;
      s.init = true;
    }
    [s.lvl, s.lvlV] = springStep(s.lvl, s.lvlV, target, rawDt, 30, 10);
    s.energy += (1 - s.energy) * Math.min(1, rawDt * 1.6);
    const lv = `translate3d(0, ${s.lvl.toFixed(1)}px, 0)`;
    for (const r of [refs.back, refs.front, refs.shore, refs.dock]) if (r.current) r.current.style.transform = lv;
    refs.waves.forEach((r, i) => r.current?.setAttribute("d", wavePath(w, WAVE_TOP, 30, t, i as 0 | 1 | 2, s.energy)));

    // --- swim zone & props (shore top 20 px, dock deck 26 px above the waterline) ---
    const surface = s.lvl;
    const { w: pw, h: ph } = petBox(p.species, sc);
    const top = surface + ph * 0.32;
    const floor = Math.max(top + 8, h - ph * 0.55 - 8);
    const margin = pw * 0.5 + 6;
    const propW = propWidth(w);
    const sitY = (deck: number) => Math.max(ph * 0.5 + 4, surface - deck - ph * 0.4);
    const shoreSit = { x: Math.max(propW * 0.45, pw * 0.5 + 4), y: sitY(20) };
    const dockSit = { x: Math.min(w - propW * 0.5, w - pw * 0.5 - 4), y: sitY(26) };
    const forcedFloat = p.mood === "resting" || (p.mood === "hydrated" && !p.caution);
    const inX = (x: number) => clamp(x, margin, w - margin);
    const go = (...steps: Step[]) => {
      s.steps = steps;
      s.stepT = 0;
      s.from = { x: L.x, y: L.y };
      s.ctrl = arcControl(s.from, steps[0].to, steps[0].lift ?? 0);
      s.mateLeap = null;
    };
    const doSplash = (x: number, y: number, big = false) => {
      s.splashT = 0;
      if (!slow) s.energy = big ? 2.8 : Math.max(s.energy, 2.2);
      setSplash({ key: ++s.splashN, x, y, big });
    };
    const start = (kind: LagoonAction) => {
      if (kind === "glide") {
        const dir = L.x + L.face * w * 0.3 < w - margin && L.x + L.face * w * 0.3 > margin ? L.face : -L.face;
        const to = { x: inX(L.x + dir * w * 0.3), y: clamp(lerp(top, floor, 0.35 + R() * 0.4), top, floor) };
        go({ tag: "glide", to, dur: 1.6, lift: 36 * sc }, ...(slow ? [] : [{ tag: "loop" as Tag, to, dur: 1.5 }]));
      } else if (kind === "backstroke") {
        go({ tag: "rise", to: { x: inX(L.x), y: surface + ph * 0.15 }, dur: 1 }, { tag: "float", to: { x: inX(L.x), y: 0 }, dur: 8 + R() * 4, hold: true });
      } else if (kind === "shore") {
        const to = { x: shoreSit.x + pw * 0.45, y: surface + ph * 0.25 };
        go(
          { tag: "toShore", to, dur: clamp(Math.abs(L.x - to.x) / 220, 0.8, 2.2), lift: 16 },
          { tag: "hopShore", to: shoreSit, dur: 0.45, lift: 30 * sc, hop: true },
          { tag: "shore", to: shoreSit, dur: 6 + R() * 2, hold: true },
          { tag: "slide", to: { x: inX(shoreSit.x + pw * 1.1), y: surface + ph * 0.6 }, dur: 0.9, lift: 8 },
        );
      } else if (kind === "dock") {
        const to = { x: dockSit.x - pw * 0.45, y: surface + ph * 0.25 };
        const leapTo = { x: inX(dockSit.x - Math.max(w * 0.36, pw * 1.3)), y: surface + ph * 0.7 };
        go(
          { tag: "toDock", to, dur: clamp(Math.abs(L.x - to.x) / 360, 0.6, 1.6), lift: 10 },
          { tag: "hopDock", to: dockSit, dur: 0.35, lift: 28 * sc, hop: true },
          { tag: "bounce", to: dockSit, dur: 0.7, hold: true },
          { tag: "leap", to: leapTo, dur: 0.95, lift: 70 * sc, hop: true, end: () => p.paired && (s.mateLeap = { from: { x: M.x, y: M.y }, to: { x: inX(leapTo.x + pw * 0.5), y: leapTo.y }, t: -0.25, lift: 60 * sc }) },
        );
      }
    };

    // --- events (drink → gulp, one-tap actions, goal → loop-de-loop) ---
    const act = p.action;
    if (p.gulpKey !== s.gulpKey) {
      s.gulpKey = p.gulpKey;
      const to = { x: inX(L.x + L.face * 40), y: surface + ph * 0.2 };
      go({ tag: "rise", to, dur: 1, lift: 10, end: () => doSplash(to.x, surface) }, { tag: "gulp", to, dur: 1.5, hold: true });
    } else if (act && act.key !== s.actKey) {
      s.actKey = act.key;
      if (act.kind !== "pet") start(act.kind);
    } else if (p.celebrateKey !== s.celebrateKey) {
      s.celebrateKey = p.celebrateKey;
      if (!slow && !p.caution) go({ tag: "loop", to: { x: L.x, y: L.y }, dur: 1.5 });
    }

    // --- leader ---
    L.turnT += rawDt;
    L.hopT += rawDt;
    const cur = s.steps[0];
    const ox = L.x;
    const oy = L.y;
    let wantFace = 0;
    if (cur) {
      s.stepT += dt;
      const u = Math.min(1, s.stepT / cur.dur);
      if (cur.tag === "loop") {
        const a = 2 * Math.PI * easeInOut(u);
        const rr = 34 * sc;
        const cy = Math.max(s.from.y, top + rr * 2) - rr;
        L.x = s.from.x + L.face * Math.sin(a) * rr;
        L.y = cy + Math.cos(a) * rr;
        L.pitch = -a;
      } else if (cur.hold) {
        const q = cur.tag === "float" ? { x: clamp(cur.to.x + Math.sin(t * 0.25) * w * 0.05, margin, w - margin), y: surface + ph * 0.12 } : cur.tag === "shore" ? shoreSit : cur.tag === "bounce" ? { x: dockSit.x, y: dockSit.y - Math.abs(Math.sin(s.stepT * 9)) * 10 * sc } : { x: cur.to.x, y: surface + ph * 0.2 + Math.sin(s.stepT * 12) * 1.5 };
        L.x += (q.x - L.x) * Math.min(1, dt * 8);
        L.y += (q.y - L.y) * Math.min(1, dt * 8);
        if (cur.tag === "float" && forcedFloat && u >= 1) s.stepT = 0;
      } else if (cur.hop) {
        L.x = lerp(s.from.x, cur.to.x, u);
        L.y = lerp(s.from.y, cur.to.y, u) - 4 * (cur.lift ?? 0) * u * (1 - u);
      } else {
        const q = bezier(s.from, s.ctrl, cur.to, cur.tag === "breach" ? 1 - (1 - u) ** 2 : easeInOut(u));
        L.x = q.x;
        L.y = q.y;
      }
      L.vx = (L.x - ox) / Math.max(dt, 1e-3);
      L.vy = (L.y - oy) / Math.max(dt, 1e-3);
      wantFace = cur.tag === "shore" || cur.tag === "hopDock" ? 1 : cur.tag === "bounce" || cur.tag === "leap" ? -1 : 0;
      if (u >= 1) {
        cur.end?.();
        s.steps.shift();
        const nx = s.steps[0];
        s.stepT = 0;
        s.from = { x: L.x, y: L.y };
        if (nx) s.ctrl = arcControl(s.from, nx.to, nx.lift ?? 0);
        if (cur.tag === "loop") L.pitch = 0;
      }
    } else {
      // cruise: figure-8; mood sets the tempo, thirst & caution keep it low and slow
      const tempo = p.caution ? 0.55 : p.mood === "thirsty" ? 0.7 : p.mood === "zoomies" ? 1.5 : p.mood === "overcaffeinated" ? 1.3 : 1;
      const prev = s.phase;
      s.phase += (dt * tempo * 2 * Math.PI) / s.period;
      const zoneH = floor - top;
      const capy = p.species === "capybara"; // capybaras cruise with their nose above water
      const cy = capy ? top + 4 : p.caution || p.mood === "thirsty" ? floor - zoneH * 0.25 : (top + floor) / 2;
      const B = capy ? 4 : (zoneH / 2) * (p.caution ? 0.3 : s.B);
      const q = figure8(s.phase, w / 2, cy, Math.max(10, Math.min(w * s.A, w / 2 - margin)), B);
      [L.x, L.vx] = springStep(L.x, L.vx, q.x, dt, 14, 6.7);
      [L.y, L.vy] = springStep(L.y, L.vy, clamp(q.y, top, floor), dt, 14, 6.7);
      if (Math.floor(s.phase / (2 * Math.PI)) !== Math.floor(prev / (2 * Math.PI))) {
        s.loops++;
        s.A = 0.26 + R() * 0.14;
        s.B = 0.6 + R() * 0.35;
        s.period = 9 + R() * 5;
      }
      if (forcedFloat) start("backstroke");
      else if (!p.caution && R() < dt / 9) {
        const r = R();
        if (r < 0.3) start("glide");
        else if (r < 0.52) go({ tag: "dive", to: { x: inX(L.x + L.face * w * 0.18), y: floor }, dur: 1.2, lift: -20 * sc }, { tag: "breach", to: { x: inX(L.x + L.face * w * 0.28), y: surface - ph * 0.55 }, dur: 0.75, end: () => doSplash(L.x, surface) }, { tag: "swim", to: { x: inX(L.x + L.face * w * 0.34), y: surface + ph * 0.6 }, dur: 0.6, lift: 14 });
        else if (r < 0.64) start("shore");
        else if (r < 0.74) start("dock");
        else if (r < 0.86 && s.loops >= 2) (s.loops = 0), start("backstroke");
      }
    }
    if (!wantFace && !(cur && (cur.tag === "loop" || cur.hold)) && Math.abs(L.vx) > 14) wantFace = Math.sign(L.vx);
    steer(L, wantFace);
    const tag = s.steps[0]?.tag;
    if (tag !== "loop") {
      const lim = tag === "leap" || tag === "dive" || tag === "breach" ? 1.1 : 0.6;
      const want = cur?.hold ? 0 : clamp(Math.atan2(L.vy, Math.abs(L.vx) + 18), -lim, lim);
      L.pitch = Math.atan2(Math.sin(L.pitch), Math.cos(L.pitch));
      L.pitch += (want - L.pitch) * Math.min(1, dt * 6);
    }
    // water entry / breach splash (big one after the dock leap)
    s.splashT += rawDt;
    if ((s.prevY - surface) * (L.y - surface) < 0 && Math.abs(L.vy) > 90 && s.splashT > 0.4 && tag !== "rise" && tag !== "breach") {
      doSplash(L.x, surface, tag === "leap");
    }
    s.prevY = L.y;
    const lPose: PetPose = tag === "float" ? "float" : tag && SIT.includes(tag) ? "shore" : "swim";
    const [mDraw, lDraw] = frame.current.pets;
    fill(lDraw, L, lPose, sc, L.y > surface + 4, !!tag && FAST.includes(tag), tag === "loop");
    refs.label.current?.setAttribute("transform", `translate(${clamp(L.x, 96, w - 96).toFixed(1)} ${Math.max(40, L.y - ph * 0.62).toFixed(1)})`);

    // --- pair mate: follows behind; floats beside, sits on the dock and takes the next jump ---
    mDraw.on = p.paired;
    if (p.paired) {
      M.turnT += rawDt;
      const ml = s.mateLeap;
      let mPose: PetPose = "swim";
      let mFace = 0;
      if (ml) {
        ml.t += dt;
        const u = clamp(ml.t / 0.9, 0, 1);
        const nx = lerp(ml.from.x, ml.to.x, u);
        const ny = lerp(ml.from.y, ml.to.y, u) - 4 * ml.lift * u * (1 - u);
        [M.vx, M.vy, M.x, M.y] = [(nx - M.x) / Math.max(dt, 1e-3), (ny - M.y) / Math.max(dt, 1e-3), nx, ny];
        mPose = ml.t < 0 ? "shore" : "swim";
        mFace = -1;
        if (u >= 1) s.mateLeap = null;
      } else {
        const onDock = tag === "hopDock" || tag === "bounce" || tag === "leap";
        const floatBy = tag === "float" || tag === "shore" || tag === "hopShore";
        const k = onDock ? 40 : 9;
        const mt = onDock
          ? { x: Math.min(w - pw * 0.42, dockSit.x + pw * 0.4), y: dockSit.y + ph * 0.08 }
          : floatBy
            ? { x: tag === "float" ? clamp(L.x - L.face * pw * 0.8, margin, w - margin) : shoreSit.x + pw * 0.85, y: surface + ph * 0.12 }
            : { x: clamp(L.x - L.face * pw * 0.85, -pw * 0.2, w + pw * 0.2), y: clamp(L.y + ph * 0.2, top, floor + 6) };
        [M.x, M.vx] = springStep(M.x, M.vx, mt.x, dt, k, 2 * Math.sqrt(k) * 0.9);
        [M.y, M.vy] = springStep(M.y, M.vy, mt.y, dt, k, 2 * Math.sqrt(k) * 0.9);
        mPose = onDock && Math.hypot(M.x - mt.x, M.y - mt.y) < 20 ? "shore" : floatBy && Math.abs(M.y - mt.y) < 16 ? "float" : "swim";
        mFace = onDock ? -1 : tag === "shore" || tag === "hopShore" ? -1 : tag === "float" ? L.face : Math.abs(M.vx) > 14 ? Math.sign(M.vx) : 0;
      }
      steer(M, mFace);
      const mWant = mPose === "swim" ? clamp(Math.atan2(M.vy, Math.abs(M.vx) + 18), -0.9, 0.9) : 0;
      M.pitch += (mWant - M.pitch) * Math.min(1, dt * 5);
      if ((s.mPrevY - surface) * (M.y - surface) < 0 && M.vy > 120) doSplash(M.x, surface, !!ml);
      s.mPrevY = M.y;
      fill(mDraw, M, mPose, sc, M.y > surface + 4, !!ml || (!!tag && FAST.includes(tag)), false);
    }

    const f = frame.current;
    Object.assign(f, { species: p.species, accessory: p.accessory, surface, t });
    drawPets(refs.canvas.current, f, rawDt);
  });

  /** Where the leader is right now (for hearts on tap). */
  const leaderAt = (): Vec => ({ x: S.current.L.x, y: S.current.L.y });
  /** Pet: cheerful vertical hop + golden sparkles (hearts & SFX are the Lagoon's). */
  const hop = () => {
    const { L } = S.current;
    L.hopT = 0;
    emit(frame.current, "spark", L.x, L.y - 20 * inRef.current.scale, 10);
  };
  return { refs, splash, size: measured, leaderAt, hop };
}
