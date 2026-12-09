"use client";

/**
 * Full-bleed living water lagoon: habitat sky → back/mid waves + water body (caustics, fish, bubbles)
 * → seabed → sand shore (left) + wooden dock (right) riding the waterline → Retina pet canvas
 * → translucent front water + front wave → speech / splash / hearts overlay.
 * The water level is a spring driven by `useSwimEngine`, so every logged drink visibly raises it.
 */
import { useEffect, useRef, useState } from "react";
import { levelY } from "@/lib/ottisip/swim-math";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";
import { Backdrop, HABITAT_THEME, Seabed, SurfaceFloats, WaterLife } from "../companion/Tank";
import { LivePetCanvas } from "./LivePetCanvas";
import { Hearts, SpeechBubble, SplashBurst } from "./SwimFx";
import { propWidth, useSwimEngine, type LagoonAction } from "./useSwimEngine";

export type { LagoonAction };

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
  /** One-tap behaviour: pet · glide · backstroke · shore · dock (a new key replays it). */
  action?: { kind: LagoonAction; key: number } | null;
  caution?: boolean;
  speech?: string | null;
  /** Tap / keyboard pet (the caller plays the SFX). */
  onPet?: () => void;
  petLabel?: string;
  ariaLabel?: string;
  /** Pet size multiplier (1 ≈ 104 px long). */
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
  action = null,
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
  const { refs, splash, size, leaderAt, hop } = useSwimEngine(box, { pct, mood, species, accessory, paired, gulpKey, celebrateKey, action, caution, scale });
  const [hearts, setHearts] = useState<{ key: number; x: number; y: number } | null>(null);

  const pet = () => {
    const at = leaderAt();
    setHearts({ key: Date.now(), x: at.x, y: at.y - 20 * scale });
    hop();
    onPet?.();
  };
  const petRef = useRef(pet);
  petRef.current = pet;
  const petKey = action?.kind === "pet" ? action.key : 0;
  useEffect(() => {
    if (petKey) petRef.current();
  }, [petKey]);
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const at = leaderAt();
    if (Math.hypot(e.clientX - r.left - at.x, e.clientY - r.top - at.y) < 60 * scale) pet();
  };

  const propW = propWidth(size.w || 390);
  const band = (i: 0 | 1 | 2, fill: string, opacity = 1) => (
    <svg className="pointer-events-none absolute left-0 h-[30px] w-full" style={{ top: -14 }} viewBox={`0 0 ${Math.max(1, size.w)} 30`} preserveAspectRatio="none" aria-hidden>
      <path ref={refs.waves[i]} fill={fill} opacity={opacity} />
    </svg>
  );
  const sandTop = `M0 14 Q${propW * 0.3} 8 ${propW * 0.55} 16 Q${propW * 0.8} 24 ${propW} 60`;
  const deepEnough = pct >= 20;
  const darkSky = habitat === "aurora_lagoon";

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

      {/* cozy sand shore (left) + wooden jumping dock (right): appear smoothly once water reaches 20% */}
      <div
        ref={refs.shore}
        className={`pointer-events-none absolute left-0 top-0 transition-opacity duration-500 will-change-transform ${deepEnough ? "opacity-100" : "opacity-0"}`}
        style={{ width: propW, transform: "translate3d(0,100%,0)" }}
      >
        <svg className="absolute left-0 top-[-34px] h-[130px] w-full" viewBox={`0 0 ${propW} 130`} preserveAspectRatio="none" aria-hidden>
          <path d={`${sandTop} V130 H0Z`} fill={th.sand[0]} />
          <path d={`M0 30 Q${propW * 0.4} 24 ${propW * 0.75} 40 L${propW * 0.9} 130 H0Z`} fill={th.sand[1]} opacity="0.6" />
          <path d={sandTop} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx={propW * 0.22} cy="19" r="2.4" fill="#F9A8B8" />
          <circle cx={propW * 0.4} cy="17" r="1.6" fill="#fff" opacity="0.8" />
        </svg>
      </div>
      <div
        ref={refs.dock}
        className={`pointer-events-none absolute right-0 top-0 transition-opacity duration-500 will-change-transform ${deepEnough ? "opacity-100" : "opacity-0"}`}
        style={{ width: propW, transform: "translate3d(0,100%,0)" }}
      >
        <svg className="absolute left-0 top-[-34px] h-[140px] w-full" viewBox={`0 0 ${propW} 140`} aria-hidden>
          {[0.12, 0.5, 0.88].map((f) => (
            <rect key={f} x={propW * f - 4.5} y="10" width="9" height="130" rx="3" fill="#7A4E2D" />
          ))}
          <rect x="0" y="8" width={propW} height="10" rx="2.5" fill="#C8915A" stroke="#7A4E2D" strokeWidth="1.2" />
          {Array.from({ length: Math.floor(propW / 20) }, (_, i) => (
            <line key={i} x1={(i + 1) * 20} y1="9" x2={(i + 1) * 20} y2="17" stroke="#7A4E2D" strokeOpacity="0.55" />
          ))}
          <rect x="6" y="-3" width="8" height="15" rx="3" fill="#A86F42" stroke="#7A4E2D" />
        </svg>
      </div>

      {/* subtle Waterllama-style glass fill gauge ticks along the right edge */}
      {size.h >= 240 && (
        <div className="pointer-events-none absolute inset-y-0 right-2.5 z-[2] sm:right-4" aria-hidden>
          {[25, 50, 75, 100].map((mark) => {
            const reached = pct >= mark;
            return (
              <div
                key={mark}
                className="absolute right-0 flex -translate-y-1/2 items-center gap-1.5 transition-opacity duration-300"
                style={{ top: `${levelY(100, mark).toFixed(1)}%`, opacity: reached ? 0.85 : 0.36 }}
              >
                <span className={`text-[10px] font-bold tabular-nums ${darkSky ? "text-white" : reached ? "text-[#0B5563]" : "text-[#10343B]"}`}>{mark}%</span>
                <span className={`h-[1.5px] rounded-full ${reached ? "w-3.5 bg-[#0E8A9D]" : darkSky ? "w-2.5 bg-white/60" : "w-2.5 bg-[#10343B]/45"}`} />
              </div>
            );
          })}
        </div>
      )}

      <LivePetCanvas canvasRef={refs.canvas} />

      {/* translucent front water: pets below the surface look genuinely submerged */}
      <div ref={refs.front} className="pointer-events-none absolute inset-x-0 top-0 h-full will-change-transform" style={{ transform: "translate3d(0,100%,0)" }}>
        {band(2, th.surface, 0.55)}
        <div className="absolute inset-x-0 top-[14px] bottom-0 opacity-50" style={{ background: th.over }} />
        <div className="absolute inset-x-0 top-[4px]">
          <SurfaceFloats habitat={habitat} />
        </div>
      </div>

      {size.w > 0 && (
        <svg className="absolute inset-0 h-full w-full cursor-pointer touch-manipulation" viewBox={`0 0 ${size.w} ${size.h}`} onPointerDown={onPointerDown} aria-hidden>
          <g ref={refs.label}>
            <SpeechBubble text={speech} />
          </g>
          {splash && <SplashBurst key={splash.key} x={splash.x} y={splash.y} big={splash.big} />}
          {hearts && <Hearts key={hearts.key} x={hearts.x} y={hearts.y} />}
        </svg>
      )}

      {onPet && (
        <button type="button" onClick={pet} className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:rounded-full focus:bg-white focus:px-3 focus:py-1 focus:text-xs">
          {petLabel ?? "Pet"}
        </button>
      )}
      {children}
    </div>
  );
}
