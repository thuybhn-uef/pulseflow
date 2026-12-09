/**
 * CSS-only lagoon for small surfaces (widgets, Dynamic Island, Lock Screen, shop preview, gallery thumbnails):
 * same habitat look and pet art as <Lagoon>, but no rAF loop, so a page can show many at once.
 * The pet rides the fish lane keyframes (travel + turn), the waves use the shared wave-x keyframes.
 */
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import { levelY } from "@/lib/ottisip/swim-math";
import type { OttiDisplayMood } from "../companion/catalog";
import { HABITAT_THEME } from "../companion/Tank";
import { SwimPet, type PetPose } from "./SwimPet";

const WAVE = "M0 8 Q 12.5 0 25 8 T 50 8 T 75 8 T 100 8 T 125 8 T 150 8 T 175 8 T 200 8 V16 H0Z";

export function MiniLagoon({
  species,
  accessory = "none",
  mood = "chill",
  habitat = "sunlit_cove",
  pct,
  paired = false,
  pose = "swim",
  petSize = 64,
  still = false,
  className = "",
  children,
}: {
  species: CompanionSpecies;
  accessory?: AccessoryId;
  mood?: OttiDisplayMood;
  habitat?: HabitatId;
  pct: number;
  paired?: boolean;
  pose?: PetPose;
  /** Pet width in px. */
  petSize?: number;
  /** Freeze every loop (gallery thumbnails, reduced cost). */
  still?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const th = HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove;
  const top = `${(levelY(100, pct)).toFixed(1)}%`;
  const petH = petSize * 0.7;
  const pet = (mate: boolean) => (
    <svg width={mate ? petSize * 0.86 : petSize} height={mate ? petH * 0.86 : petH} viewBox="-58 -40 116 80" overflow="visible" aria-hidden className="block">
      <SwimPet species={species} accessory={mate ? "none" : accessory} mood={mood} pose={pose} mate={mate} bubbles={!mate && petSize > 50} paddle={0.9} />
    </svg>
  );
  const floating = pose === "float";
  return (
    <div className={`relative isolate overflow-hidden ${still ? "lagoon-still" : ""} ${className}`} style={{ background: th.sky }}>
      <div className="absolute inset-x-0 bottom-0 transition-[top] duration-700 ease-out" style={{ top, background: th.water }}>
        {[
          { cls: "animate-wave-slow", c: th.wave[0], t: -9 },
          { cls: "animate-wave", c: th.wave[1], t: -6 },
        ].map((w) => (
          <svg key={w.cls} className={`${w.cls} absolute left-0 h-3 w-[200%]`} style={{ top: w.t }} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden>
            <path d={WAVE} fill={w.c} />
          </svg>
        ))}
        {th.caustics && <div className="absolute inset-0 bg-[repeating-linear-gradient(100deg,transparent_0_30px,rgb(255_255_255/0.08)_30px_44px)]" />}
      </div>
      {/* the pet lane: travels across (fish-a) while the pet turns & bobs (fish-b) */}
      <div
        className={`absolute left-0 ${floating ? "right-0" : "otti-fish-a"}`}
        style={{ right: floating ? 0 : petSize * (paired ? 1.9 : 1), top: floating ? `calc(${top} - ${petH * 0.55}px)` : `calc(${top} + (100% - ${top}) * 0.35 - ${petH * 0.3}px)`, ["--fish-dur" as string]: "14s" } as React.CSSProperties}
      >
        <div className={`flex w-max items-end gap-1 ${floating ? "mx-auto" : "otti-fish-b"}`}>
          {paired && <div className="translate-y-2">{pet(true)}</div>}
          {pet(false)}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 opacity-50" style={{ top, background: th.over }} />
      {children}
    </div>
  );
}
