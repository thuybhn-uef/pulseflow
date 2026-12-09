"use client";

/**
 * Full-bleed living water lagoon: habitat sky → back/mid waves + water body (caustics, fish, bubbles)
 * → seabed → swimming pets → translucent front water + front wave. The water level is a spring
 * driven by `useSwimEngine`, so every logged drink visibly raises it.
 */
import { useEffect, useRef, useState } from "react";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";
import { Backdrop, HABITAT_THEME, Seabed, SurfaceFloats, WaterLife } from "../companion/Tank";
import { Hearts, SpeechBubble, SplashBurst } from "./SwimFx";
import { SwimPet } from "./SwimPet";
import { useSwimEngine } from "./useSwimEngine";

export type LagoonProps = {
  species: CompanionSpecies;
  accessory?: AccessoryId;
  mood?: OttiDisplayMood;
  habitat?: HabitatId;
  /** Hydration percent (can exceed 100; the water stops at the brim). */
  pct: number;
  paired?: boolean;
  gulpKey?: number;
  celebrateKey?: number;
  caution?: boolean;
  speech?: string | null;
  /** Tap / keyboard pet (the caller plays the SFX). */
  onPet?: () => void;
  petLabel?: string;
  ariaLabel?: string;
  /** Pet size multiplier (1 ≈ 90 px long). */
  scale?: number;
  className?: string;
  children?: React.ReactNode;
};

export function Lagoon({
  species,
  accessory = "none",
  mood = "chill",
  habitat = "sunlit_cove",
  pct,
  paired = false,
  gulpKey = 0,
  celebrateKey = 0,
  caution = false,
  speech = null,
  onPet,
  petLabel,
  ariaLabel,
  scale = 1,
  className = "",
  children,
}: LagoonProps) {
  const box = useRef<HTMLDivElement>(null);
  const th = HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove;
  const { refs, pose, splash, size, leaderAt } = useSwimEngine(box, { pct, mood, species, paired, gulpKey, celebrateKey, caution, scale });
  const [hearts, setHearts] = useState<{ key: number; x: number; y: number } | null>(null);
  const [joy, setJoy] = useState(false);
  useEffect(() => {
    if (!joy) return;
    const id = setTimeout(() => setJoy(false), 1300);
    return () => clearTimeout(id);
  }, [joy]);

  const pet = () => {
    const at = leaderAt();
    setHearts({ key: Date.now(), x: at.x, y: at.y - 20 * scale });
    setJoy(true);
    onPet?.();
  };
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const at = leaderAt();
    if (Math.hypot(e.clientX - r.left - at.x, e.clientY - r.top - at.y) < 64 * scale) pet();
  };

  const paddle = mood === "zoomies" ? 0.55 : mood === "thirsty" || caution ? 1.3 : 0.9;
  const band = (i: 0 | 1 | 2, fill: string, opacity = 1) => (
    <svg className="pointer-events-none absolute left-0 h-[30px] w-full" style={{ top: -14 }} viewBox={`0 0 ${Math.max(1, size.w)} 30`} preserveAspectRatio="none" aria-hidden>
      <path ref={refs.waves[i]} fill={fill} opacity={opacity} />
    </svg>
  );

  return (
    <div ref={box} role="group" aria-label={ariaLabel} className={`relative isolate overflow-hidden ${className}`}>
      <div className="pointer-events-none absolute inset-0" style={{ background: th.sky }} />
      <Backdrop habitat={habitat} />

      {/* water body: starts at the surface, the engine translates it to the sprung level */}
      <div ref={refs.back} className="pointer-events-none absolute inset-x-0 top-0 h-full will-change-transform" style={{ transform: "translate3d(0,100%,0)" }}>
        {band(0, th.wave[0])}
        {band(1, th.wave[1], 0.9)}
        <div className="absolute inset-x-0 top-[14px] bottom-0" style={{ background: th.water }}>
          {/* soft caustic light pools, drifting on the compositor */}
          {habitat !== "aurora_lagoon" &&
            [12, 48, 78].map((left, i) => (
              <span
                key={left}
                className="caustic absolute h-24 w-40 rounded-full"
                style={{ left: `${left - 10}%`, top: `${8 + i * 14}%`, background: "radial-gradient(closest-side, rgba(255,255,255,0.28), transparent)", mixBlendMode: "screen", animationDelay: `${-i * 2.3}s` }}
              />
            ))}
          <WaterLife habitat={habitat} />
        </div>
      </div>

      <Seabed habitat={habitat} />

      {size.w > 0 && (
        <svg className="absolute inset-0 h-full w-full touch-manipulation" viewBox={`0 0 ${size.w} ${size.h}`} onPointerDown={onPointerDown} aria-hidden>
          {paired && (
            <g ref={refs.mate} transform={`translate(${size.w / 2 - 60} ${size.h * 0.7})`}>
              <SwimPet species={species} mood={mood} pose={pose === "gulp" ? "swim" : pose} mate paddle={paddle} headRef={refs.mateHead} bubbles={false} />
            </g>
          )}
          <g ref={refs.leader} transform={`translate(${size.w / 2} ${size.h * 0.7})`} className="cursor-pointer">
            <SwimPet species={species} accessory={accessory} mood={mood} pose={pose} joy={joy} paddle={paddle} headRef={refs.leaderHead} />
          </g>
          <g ref={refs.label}>
            <SpeechBubble text={speech} />
          </g>
          {splash && <SplashBurst key={splash.key} x={splash.x} y={splash.y} />}
          {hearts && <Hearts key={hearts.key} x={hearts.x} y={hearts.y} />}
        </svg>
      )}

      {/* translucent front water: pets below the surface look genuinely submerged */}
      <div ref={refs.front} className="pointer-events-none absolute inset-x-0 top-0 h-full will-change-transform" style={{ transform: "translate3d(0,100%,0)" }}>
        {band(2, th.surface, 0.55)}
        <div className="absolute inset-x-0 top-[14px] bottom-0 opacity-50" style={{ background: th.over }} />
        <div className="absolute inset-x-0 top-[4px]">
          <SurfaceFloats habitat={habitat} />
        </div>
      </div>

      {onPet && (
        <button type="button" onClick={pet} className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:rounded-full focus:bg-white focus:px-3 focus:py-1 focus:text-xs">
          {petLabel ?? "Pet"}
        </button>
      )}
      {children}
    </div>
  );
}
