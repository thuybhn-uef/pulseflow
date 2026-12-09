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
import { drawPets, emit, emitSplash, newPetDraw, petBox, type PetDraw, type PetEmote, type PetFrame, type PetPose } from "./LivePetCanvas";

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

type Tag =
  | "swim"
  | "glide"
  | "loop"
  | "dive"
  | "breach"
  | "rise"
  | "gulp"
  | "peek"
  | "float"
  | "toShore"
  | "hopShore"
  | "shore"
  | "walkShore"
  | "slide"
  | "toDock"
  | "hopDock"
  | "bounce"
  | "leap"
  | "beachWalk"
  | "beachSit";
type Step = { tag: Tag; to: Vec; dur: number; lift?: number; hop?: boolean; hold?: boolean; walk?: boolean; end?: () => void };
type Body = { x: number; y: number; vx: number; vy: number; face: number; turnT: number; pitch: number; hopT: number };

const WAVE_TOP = 14; // the wave band svg sits 14 px above the water div's top edge
const FAST: Tag[] = ["glide", "loop", "dive", "breach", "toDock", "leap", "slide"];
const SIT: Tag[] = ["shore", "bounce", "beachSit"];
const WALK: Tag[] = ["hopShore", "walkShore", "hopDock", "beachWalk"];
const DRY_PCT = 20; // below 20% hydration the pool is too shallow: pet sits, waves & waddles on the beach
/** Width of the sand shore (left) and the wooden dock (right). */
export const propWidth = (w: number) => clamp(w * 0.24, 96, 220);
const body = (): Body => ({ x: 0, y: 0, vx: 0, vy: 0, face: 1, turnT: 9, pitch: 0, hopT: 9 });

/** Flip direction cleanly with anti-chatter cooldown and a smooth 220 ms banked turn bounce. */
function steer(o: Body, want: number) {
  if (want && want !== o.face && o.turnT > 0.28) {
    o.face = want;
    o.turnT = 0;
  }
}
function fill(d: PetDraw, o: Body, pose: PetPose, emote: PetEmote, scale: number, under: boolean, wake: boolean, swirl: boolean) {
  const k = Math.min(1, o.turnT / 0.22);
  const smoothK = k * k * (3 - 2 * k);
  d.x = o.x;
  d.y = o.y + Math.sin(Math.PI * Math.min(1, o.turnT / 0.36)) * 4 * scale - (o.hopT < 0.5 ? Math.sin((Math.PI * o.hopT) / 0.5) * 22 * scale : 0);
  d.face = o.face;
  d.sx = 0.87 + 0.13 * smoothK;
  d.rot = o.pitch * o.face;
  Object.assign(d, { pose, emote, scale, under, wake, swirl, speed: Math.hypot(o.vx, o.vy) });
}

type Activity = "backstroke" | "shore" | "glide" | "dive" | "peek" | "dock";
const ALL_ACTS: Activity[] = ["backstroke", "shore", "glide", "dive", "peek", "dock"];

export function useSwimEngine(boxRef: RefObject<HTMLDivElement | null>, input: EngineInput) {
  const inRef = useRef(input);
  inRef.current = input;
  const calm = useCalmMotion();
  const size = useRef({ w: 0, h: 0 });
  const [measured, setMeasured] = useState({ w: 0, h: 0 });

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
    init: false, wasDry: input.pct < DRY_PCT, L: body(), M: body(), lvl: 0, lvlV: 0, lastLvl: -999, steps: [] as Step[], stepT: 0, from: { x: 0, y: 0 } as Vec, ctrl: { x: 0, y: 0 } as Vec,
    phase: 0, A: 0.36, B: 0.78, period: 8.8, loops: 0, energy: 1, splashT: 0, prevY: 0, mPrevY: 0,
    idleT: 0, nextActIn: 2.6, deck: [...ALL_ACTS] as Activity[], lastAct: "" as string,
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
    const dry = p.pct < DRY_PCT;
    const target = levelY(h, p.pct);
    const { w: pw, h: ph } = petBox(p.species, sc, "swim");
    const shoreBox = petBox(p.species, sc, "shore");
    const beachY = h - shoreBox.h * 0.45 - 10;
    if (!s.init) {
      s.lvl = target;
      s.wasDry = dry;
      L.x = w * 0.5;
      L.y = dry ? beachY : Math.min(h - 50, target + 60);
      M.x = L.x - 66;
      M.y = dry ? beachY + 4 : L.y + 14;
      s.init = true;
    }
    [s.lvl, s.lvlV] = springStep(s.lvl, s.lvlV, target, rawDt, 65, 13);
    s.energy += (1 - s.energy) * Math.min(1, rawDt * 2.0);
    if (Math.abs(s.lvl - s.lastLvl) > 0.12) {
      s.lastLvl = s.lvl;
      const lv = `translate3d(0, ${s.lvl.toFixed(1)}px, 0)`;
      for (const r of [refs.back, refs.front, refs.shore, refs.dock]) if (r.current) r.current.style.transform = lv;
    }
    refs.waves.forEach((r, i) => r.current?.setAttribute("d", wavePath(w, WAVE_TOP, 30, t, i as 0 | 1 | 2, s.energy, 14)));

    // --- swim zone & props (shore top 20 px, dock deck 26 px above the waterline) ---
    const surface = s.lvl;
    const top = surface + ph * 0.32;
    const floor = Math.max(top + 8, h - ph * 0.55 - 8);
    const margin = Math.max(pw, shoreBox.w) * 0.5 + 8;
    const propW = propWidth(w);
    const sitY = (deck: number) => Math.max(shoreBox.h * 0.5 + 4, surface - deck - shoreBox.h * 0.44);
    const shoreSit = { x: Math.max(propW * 0.32, shoreBox.w * 0.5 + 4), y: sitY(20) };
    const shoreWalkEnd = { x: Math.min(propW * 0.72, Math.max(shoreSit.x + 36, propW - shoreBox.w * 0.35)), y: sitY(20) };
    const dockSit = { x: Math.min(w - propW * 0.5, w - shoreBox.w * 0.5 - 4), y: sitY(26) };
    const forcedFloat = !dry && (p.mood === "resting" || (p.mood === "hydrated" && !p.caution));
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
      if (!slow) s.energy = big ? 2.6 : Math.max(s.energy, 2.0);
      emitSplash(frame.current, x, y, big);
    };
    const start = (kind: LagoonAction) => {
      if (dry) return;
      if (kind === "glide") {
        const dir = L.x + L.face * w * 0.3 < w - margin && L.x + L.face * w * 0.3 > margin ? L.face : -L.face;
        const to = { x: inX(L.x + dir * w * 0.3), y: clamp(lerp(top, floor, 0.35 + R() * 0.4), top, floor) };
        go({ tag: "glide", to, dur: 1.6, lift: 36 * sc }, ...(slow ? [] : [{ tag: "loop" as Tag, to, dur: 1.5 }]));
      } else if (kind === "backstroke") {
        go({ tag: "rise", to: { x: inX(L.x), y: surface + ph * 0.15 }, dur: 1 }, { tag: "float", to: { x: inX(L.x), y: 0 }, dur: 8 + R() * 4, hold: true });
      } else if (kind === "shore") {
        const edge = { x: shoreWalkEnd.x + pw * 0.24, y: surface + ph * 0.12 };
        go(
          { tag: "toShore", to: edge, dur: clamp(Math.abs(L.x - edge.x) / 210, 0.7, 2.0), lift: 10 },
          // Climb & waddle smoothly up the sandy slope instead of catapulting through the air!
          { tag: "hopShore", to: shoreSit, dur: 1.05, walk: true },
          { tag: "shore", to: shoreSit, dur: 2.6 + R() * 1.1, hold: true },
          { tag: "walkShore", to: shoreWalkEnd, dur: 1.8, walk: true },
          { tag: "shore", to: shoreWalkEnd, dur: 1.6, hold: true },
          { tag: "slide", to: { x: inX(shoreWalkEnd.x + pw * 0.95), y: clamp(surface + ph * 0.55, top, floor) }, dur: 0.9, lift: 6 },
        );
      } else if (kind === "dock") {
        const edge = { x: dockSit.x - pw * 0.34, y: surface + ph * 0.14 };
        const leapTo = { x: inX(dockSit.x - Math.max(w * 0.36, pw * 1.3)), y: clamp(surface + ph * 0.7, top, floor) };
        go(
          { tag: "toDock", to: edge, dur: clamp(Math.abs(L.x - edge.x) / 280, 0.6, 1.6), lift: 8 },
          // Climb steadily up onto the pier edge before bouncing and leaping off!
          { tag: "hopDock", to: dockSit, dur: 0.85, walk: true },
          { tag: "bounce", to: dockSit, dur: 0.75, hold: true },
          { tag: "leap", to: leapTo, dur: 0.95, lift: 66 * sc, hop: true, end: () => p.paired && (s.mateLeap = { from: { x: M.x, y: M.y }, to: { x: inX(leapTo.x + pw * 0.5), y: leapTo.y }, t: -0.25, lift: 56 * sc }) },
        );
      }
    };

    // --- dry ↔ swimmable transition ---
    if (dry && !s.wasDry) {
      s.steps = [];
      s.mateLeap = null;
    } else if (!dry && s.wasDry) {
      // Water just filled past 20%: leap joyfully from the beach into the pool!
      const diveTo = { x: inX(L.x + L.face * Math.min(w * 0.22, 110)), y: clamp(target + ph * 0.58, target + ph * 0.32, Math.max(target + ph * 0.38, h - ph * 0.55 - 8)) };
      go({
        tag: "leap",
        to: diveTo,
        dur: 0.9,
        lift: 74 * sc,
        hop: true,
        end: () => {
          doSplash(diveTo.x, target, true);
          emit(frame.current, "spark", diveTo.x, target - 18, 12);
          if (p.paired) s.mateLeap = { from: { x: M.x, y: M.y }, to: { x: inX(diveTo.x - L.face * pw * 0.65), y: diveTo.y }, t: -0.2, lift: 64 * sc };
        },
      });
    }
    s.wasDry = dry;

    // --- events (drink → gulp or happy beach hop, one-tap actions, goal → loop-de-loop) ---
    const act = p.action;
    if (p.gulpKey !== s.gulpKey) {
      s.gulpKey = p.gulpKey;
      if (dry) {
        L.hopT = 0;
        emit(frame.current, "spark", L.x, L.y - 24 * sc, 10);
      } else if (s.steps[0]?.tag !== "leap") {
        const to = { x: inX(L.x + L.face * 40), y: surface + ph * 0.2 };
        go({ tag: "rise", to, dur: 1, lift: 10, end: () => doSplash(to.x, surface) }, { tag: "gulp", to, dur: 1.5, hold: true });
      }
    } else if (act && act.key !== s.actKey) {
      s.actKey = act.key;
      if (act.kind !== "pet") start(act.kind);
    } else if (p.celebrateKey !== s.celebrateKey) {
      s.celebrateKey = p.celebrateKey;
      if (!dry && !slow && !p.caution) go({ tag: "loop", to: { x: L.x, y: L.y }, dur: 1.5 });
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
        const q =
          cur.tag === "float"
            ? { x: clamp(cur.to.x + Math.sin(t * 0.32) * w * 0.08, margin, w - margin), y: surface + ph * 0.08 }
            : cur.tag === "peek"
              ? { x: cur.to.x, y: surface + Math.sin(s.stepT * 4.5) * 3 }
              : cur.tag === "shore"
                ? { x: cur.to.x, y: sitY(20) }
                : cur.tag === "beachSit"
                  ? { x: clamp(cur.to.x, margin, w - margin), y: beachY }
                  : cur.tag === "bounce"
                    ? { x: dockSit.x, y: dockSit.y - Math.abs(Math.sin(s.stepT * 9)) * 10 * sc }
                    : { x: cur.to.x, y: surface + ph * 0.2 + Math.sin(s.stepT * 12) * 1.5 };
        L.x += (q.x - L.x) * Math.min(1, dt * 8);
        L.y += (q.y - L.y) * Math.min(1, dt * 8);
        if (cur.tag === "float" && forcedFloat && u >= 1) s.stepT = 0;
      } else if (cur.walk) {
        const eu = easeInOut(u);
        L.x = lerp(s.from.x, cur.to.x, eu);
        if (cur.tag === "hopShore" || cur.tag === "hopDock") {
          // Smoothly climb up the slope from the waterline onto the sandbank or wooden deck
          const yEnd = cur.tag === "hopDock" ? sitY(26) : sitY(20);
          L.y = lerp(s.from.y, yEnd, eu);
        } else {
          const yTarget = cur.tag === "beachWalk" ? beachY : sitY(20);
          L.y += (yTarget - L.y) * Math.min(1, dt * 10);
        }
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
      wantFace = cur.tag === "shore" || cur.tag === "hopDock" ? 1 : cur.tag === "bounce" ? -1 : cur.tag === "leap" ? Math.sign(cur.to.x - s.from.x) || -1 : 0;
      if (u >= 1) {
        cur.end?.();
        s.steps.shift();
        const nx = s.steps[0];
        s.stepT = 0;
        s.from = { x: L.x, y: L.y };
        if (nx) s.ctrl = arcControl(s.from, nx.to, nx.lift ?? 0);
        if (cur.tag === "loop") L.pitch = 0;
      }
    } else if (dry) {
      // Dry-beach loop: sit & wave hello, then waddle happily left ↔ right across the golden sand!
      const tx = inX(w * (0.18 + R() * 0.64));
      const farEnough = Math.abs(tx - L.x) > 65 ? tx : inX(L.x + (L.x > w * 0.5 ? -1 : 1) * Math.min(w * 0.32, 160));
      go(
        { tag: "beachSit", to: { x: inX(L.x), y: beachY }, dur: 3.4 + R() * 1.8, hold: true },
        { tag: "beachWalk", to: { x: farEnough, y: beachY }, dur: clamp(Math.abs(farEnough - L.x) / 62, 1.4, 3.8), walk: true },
      );
    } else {
      // cruise: smooth figure-8 with responsive spring pursuit so Otti arcs fluidly through the water
      const tempo = p.caution ? 0.6 : p.mood === "thirsty" ? 0.78 : p.mood === "zoomies" ? 1.45 : p.mood === "overcaffeinated" ? 1.25 : 1.08;
      const prev = s.phase;
      s.phase += (dt * tempo * 2 * Math.PI) / s.period;
      const zoneH = floor - top;
      const capy = p.species === "capybara"; // capybaras cruise with their nose above water
      const cy = capy ? top + 4 : p.caution || p.mood === "thirsty" ? floor - zoneH * 0.25 : (top + floor) / 2;
      const B = capy ? 4 : (zoneH / 2) * (p.caution ? 0.3 : s.B);
      const q = figure8(s.phase, w / 2, cy, Math.max(10, Math.min(w * s.A, w / 2 - margin)), B);
      [L.x, L.vx] = springStep(L.x, L.vx, q.x, dt, 22, 8.2);
      [L.y, L.vy] = springStep(L.y, L.vy, clamp(q.y, top, floor), dt, 22, 8.2);
      if (Math.floor(s.phase / (2 * Math.PI)) !== Math.floor(prev / (2 * Math.PI))) {
        s.loops++;
        s.A = 0.28 + R() * 0.14;
        s.B = 0.6 + R() * 0.35;
        s.period = 7.5 + R() * 3.5;
      }
      if (forcedFloat) start("backstroke");
      else if (!p.caution) {
        s.idleT += dt;
        if (s.idleT >= s.nextActIn) {
          s.idleT = 0;
          s.nextActIn = 2.8 + R() * 1.8;
          if (!s.deck.length) {
            // Refill & Fisher-Yates shuffle without repeating the previous activity!
            const fresh = [...ALL_ACTS];
            for (let i = fresh.length - 1; i > 0; i--) {
              const j = Math.floor(R() * (i + 1));
              [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
            }
            if (fresh[0] === s.lastAct) [fresh[0], fresh[1]] = [fresh[1], fresh[0]];
            s.deck = fresh;
          }
          const next = s.deck.shift()!;
          s.lastAct = next;
          if (next === "glide" || next === "backstroke" || next === "shore" || next === "dock") {
            start(next);
          } else if (next === "dive") {
            go(
              { tag: "dive", to: { x: inX(L.x + L.face * w * 0.18), y: floor }, dur: 1.1, lift: -20 * sc },
              { tag: "breach", to: { x: inX(L.x + L.face * w * 0.28), y: surface - ph * 0.55 }, dur: 0.7, end: () => doSplash(L.x, surface) },
              { tag: "swim", to: { x: inX(L.x + L.face * w * 0.34), y: clamp(surface + ph * 0.6, top, floor) }, dur: 0.6, lift: 14 },
            );
          } else if (next === "peek") {
            const px = inX(w * (0.32 + R() * 0.36));
            go(
              { tag: "rise", to: { x: px, y: surface }, dur: 0.85, lift: 12, end: () => emit(frame.current, "bubble", px, surface + 10, 6) },
              { tag: "peek", to: { x: px, y: surface }, dur: 2.3, hold: true },
              { tag: "swim", to: { x: inX(px + L.face * 90), y: clamp(surface + ph * 0.7, top, floor) }, dur: 0.8, lift: -16 * sc },
            );
          }
        }
      }
    }
    if (!wantFace && !(cur && (cur.tag === "loop" || cur.hold)) && Math.abs(L.vx) > 24) wantFace = Math.sign(L.vx);
    steer(L, wantFace);
    const tag = s.steps[0]?.tag;
    const lPose: PetPose = tag === "float" ? "float" : tag && WALK.includes(tag) ? "walk" : tag && SIT.includes(tag) ? "shore" : dry ? "shore" : "swim";
    if (tag !== "loop") {
      const lim = tag === "leap" || tag === "dive" || tag === "breach" ? 0.95 : 0.48;
      const want = cur?.hold || lPose === "shore" || lPose === "walk" ? 0 : clamp(Math.atan2(L.vy, Math.abs(L.vx) + 32), -lim, lim);
      L.pitch = Math.atan2(Math.sin(L.pitch), Math.cos(L.pitch));
      L.pitch += (want - L.pitch) * Math.min(1, dt * 8);
    }
    // water entry / breach splash (big one after the dock leap or dry-to-swim jump)
    s.splashT += rawDt;
    if (!dry && (s.prevY - surface) * (L.y - surface) < 0 && Math.abs(L.vy) > 90 && s.splashT > 0.4 && tag !== "rise" && tag !== "breach") {
      doSplash(L.x, surface, tag === "leap");
    }
    s.prevY = L.y;
    const [mDraw, lDraw] = frame.current.pets;
    const headH = lPose === "shore" || lPose === "walk" ? shoreBox.h : ph;
    const lEmote: PetEmote =
      L.hopT < 0.9 || tag === "gulp" || tag === "loop"
        ? "love"
        : tag === "float" || tag === "leap" || tag === "breach" || tag === "walkShore" || tag === "beachWalk"
          ? "happy"
          : tag === "peek" || tag === "bounce"
            ? "curious"
            : tag === "shore" || p.mood === "resting"
              ? "sleepy"
              : "calm";
    fill(lDraw, L, lPose, lEmote, sc, !dry && L.y > surface + 4, !dry && !!tag && FAST.includes(tag), tag === "loop");
    refs.label.current?.setAttribute("transform", `translate(${clamp(L.x, 96, w - 96).toFixed(1)} ${Math.max(40, L.y - headH * 0.62).toFixed(1)})`);

    // --- pair mate: walks & sits beside on the dry beach, or swims/floats/leaps together in the lagoon ---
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
        mFace = Math.sign(ml.to.x - ml.from.x) || -1;
        if (u >= 1) s.mateLeap = null;
      } else if (dry) {
        const mt = { x: clamp(L.x - L.face * shoreBox.w * 0.95, margin, w - margin), y: beachY + 4 };
        [M.x, M.vx] = springStep(M.x, M.vx, mt.x, dt, 10, 6);
        [M.y, M.vy] = springStep(M.y, M.vy, mt.y, dt, 16, 7.5);
        mPose = Math.abs(M.vx) > 14 ? "walk" : "shore";
        mFace = Math.abs(M.vx) > 14 ? Math.sign(M.vx) : L.face;
      } else {
        const onDock = tag === "hopDock" || tag === "bounce" || tag === "leap";
        const floatBy = tag === "float" || tag === "shore" || tag === "hopShore" || tag === "walkShore";
        const k = onDock ? 40 : 9;
        const mt = onDock
          ? { x: Math.min(w - pw * 0.42, dockSit.x + pw * 0.4), y: dockSit.y + ph * 0.08 }
          : floatBy
            ? { x: tag === "float" ? clamp(L.x - L.face * pw * 0.8, margin, w - margin) : shoreWalkEnd.x + pw * 0.85, y: surface + ph * 0.12 }
            : { x: clamp(L.x - L.face * pw * 0.85, -pw * 0.2, w + pw * 0.2), y: clamp(L.y + ph * 0.2, top, floor + 6) };
        [M.x, M.vx] = springStep(M.x, M.vx, mt.x, dt, k, 2 * Math.sqrt(k) * 0.9);
        [M.y, M.vy] = springStep(M.y, M.vy, mt.y, dt, k, 2 * Math.sqrt(k) * 0.9);
        mPose = onDock && Math.hypot(M.x - mt.x, M.y - mt.y) < 20 ? "shore" : floatBy && Math.abs(M.y - mt.y) < 16 ? "float" : "swim";
        mFace = onDock ? -1 : tag === "shore" || tag === "hopShore" || tag === "walkShore" ? -1 : tag === "float" ? L.face : Math.abs(M.vx) > 14 ? Math.sign(M.vx) : 0;
      }
      steer(M, mFace);
      const mWant = mPose === "swim" ? clamp(Math.atan2(M.vy, Math.abs(M.vx) + 18), -0.9, 0.9) : 0;
      M.pitch += (mWant - M.pitch) * Math.min(1, dt * 5);
      if (!dry && (s.mPrevY - surface) * (M.y - surface) < 0 && M.vy > 120) doSplash(M.x, surface, !!ml);
      s.mPrevY = M.y;
      fill(mDraw, M, mPose, lEmote === "love" ? "happy" : "calm", sc, !dry && M.y > surface + 4, !dry && (!!ml || (!!tag && FAST.includes(tag))), false);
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
  return { refs, size: measured, leaderAt, hop };
}
