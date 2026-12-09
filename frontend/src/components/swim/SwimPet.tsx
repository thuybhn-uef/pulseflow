/**
 * The swimming companion: horizontal body + per-species limbs, with the SAME head rig as the
 * shop art (PetParts) so faces & accessories match everywhere. Local space: faces +x, torso at 0,0.
 * The engine owns the outer transform; `headRef` lets it counter-rotate the head so the face stays readable.
 */
import type { Ref } from "react";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "../companion/catalog";
import { Accessory, Citrus, Eyes, INK, LOOKS, SpeciesBackHead, SpeciesFace } from "../companion/PetParts";
import { SwimLimbs, type SwimPose } from "./SwimLimbs";

export type PetPose = SwimPose | "glide" | "gulp";

function Mouth({ mood, open }: { mood: OttiDisplayMood; open: boolean }) {
  if (open || mood === "hydrated" || mood === "zoomies") return <path d="M54 54 Q60 62.5 66 54 Z" fill="#B4374A" stroke={INK} strokeWidth="1" />;
  if (mood === "thirsty") return <ellipse cx="60" cy="56" rx="2" ry="1.6" fill="#7A2E3A" />;
  return <path d="M56 54 Q58 56.5 60 54 Q62 56.5 64 54" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />;
}

/** Head in PetParts' 120×120 space (centre 60,42, r 26), placed at (hx, hy) and scaled by k. */
function Head({ species, accessory, mood, joy, mate, gulping, hx, hy, k, tilt, headRef }: {
  species: CompanionSpecies; accessory: AccessoryId; mood: OttiDisplayMood; joy: boolean; mate: boolean; gulping: boolean;
  hx: number; hy: number; k: number; tilt: number; headRef?: Ref<SVGGElement>;
}) {
  const L = LOOKS[species] ?? LOOKS.sea_otter;
  const rosy = joy || species !== "sea_otter";
  return (
    <g transform={`translate(${hx} ${hy})`}>
      <g ref={headRef}>
        <g transform={`rotate(${tilt}) scale(${k}) translate(-60 -42)`}>
          <g className={gulping ? "swim-gulp" : undefined}>
            <SpeciesBackHead species={species} L={L} />
            <circle cx="60" cy="42" r="26" fill={L.fur} />
            <SpeciesFace species={species} L={L} />
            <Eyes mood={mood === "focusing" ? "chill" : mood} joy={joy} big={species === "axolotl"} />
            <ellipse cx="44" cy="52" rx="4.5" ry="2.8" fill="#F08A7E" opacity={rosy ? 0.75 : 0.4} />
            <ellipse cx="76" cy="52" rx="4.5" ry="2.8" fill="#F08A7E" opacity={rosy ? 0.75 : 0.4} />
            <Mouth mood={mood} open={joy || gulping} />
            {L.whisker && (
              <g stroke={L.whisker} strokeWidth="0.9" opacity="0.9" strokeLinecap="round">
                <path d="M42 50 L32 48 M42 53 L32 54 M78 50 L88 48 M78 53 L88 54" />
              </g>
            )}
            {species === "capybara" && (accessory === "none" || accessory === "sunglasses") && <Citrus x={60} y={12} />}
            {mate ? (
              // the mate wears a little pink flower so the pair reads at a glance
              <g transform="translate(80 20)">
                {[0, 72, 144, 216, 288].map((a) => (
                  <ellipse key={a} cy="-4" rx="3" ry="4.6" fill="#F9A8C4" transform={`rotate(${a})`} />
                ))}
                <circle r="2.4" fill="#FDE68A" />
              </g>
            ) : (
              <Accessory id={accessory} layer="head" />
            )}
          </g>
        </g>
      </g>
    </g>
  );
}

function Shell({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-6 3 Q0 -9 6 3 Z" fill="#FBD9CF" stroke="#E07F73" strokeWidth="0.9" />
      {[-3.5, -1.2, 1.2, 3.5].map((dx) => (
        <line key={dx} x1="0" y1="3" x2={dx} y2="-3.5" stroke="#E07F73" strokeWidth="0.6" />
      ))}
    </g>
  );
}

export function SwimPet({
  species,
  accessory = "none",
  mood = "chill",
  pose = "swim",
  mate = false,
  joy = false,
  paddle = 0.9,
  headRef,
  bubbles = true,
}: {
  species: CompanionSpecies;
  accessory?: AccessoryId;
  mood?: OttiDisplayMood;
  pose?: PetPose;
  mate?: boolean;
  /** Petted / celebrating: happy squint + open smile. */
  joy?: boolean;
  /** Stroke period in seconds (lower = faster paddling). */
  paddle?: number;
  headRef?: Ref<SVGGElement>;
  bubbles?: boolean;
}) {
  const L = LOOKS[species] ?? LOOKS.sea_otter;
  const floating = pose === "float";
  const body = floating ? "float" : "swim";
  const penguin = species === "penguin";
  const style = { ["--paddle" as string]: `${paddle}s` } as React.CSSProperties;
  const boba = accessory === "boba_float" && !mate;

  if (floating)
    return (
      <g style={style} className="swim-bob">
        <SwimLimbs species={species} layer="front" pose="float" />
        <ellipse cx="0" cy="0" rx="32" ry="15" fill={L.fur} />
        <ellipse cx="0" cy="-5" rx={penguin ? 27 : 24} ry={penguin ? 10 : 8} fill={L.belly} />
        {boba && <ellipse cx="0" cy="2" rx="38" ry="11" fill="none" stroke="#F2A7A0" strokeWidth="6" />}
        {/* paws on the chest, cradling a shell (otters really do this) */}
        <Shell x={16} y={-19} />
        <ellipse cx="11" cy="-14" rx="4.5" ry="3.6" fill={L.dark} />
        <ellipse cx="21" cy="-15" rx="4.5" ry="3.6" fill={L.dark} />
        <Head species={species} accessory={accessory} mood={mood} joy={joy || mood === "hydrated"} mate={mate} gulping={false} hx={32} hy={-12} k={0.72} tilt={-18} headRef={headRef} />
      </g>
    );

  return (
    <g style={style} className={pose === "glide" ? "swim-glide" : undefined}>
      <SwimLimbs species={species} layer="back" pose={body} />
      <g className="swim-undulate">
        <ellipse cx="0" cy="0" rx="32" ry="17" fill={L.fur} />
        <ellipse cx="4" cy={penguin ? 4 : 7} rx={penguin ? 27 : 24} ry={penguin ? 11 : 9} fill={L.belly} />
        <ellipse cx="-6" cy="-9" rx="16" ry="4" fill="#fff" opacity="0.14" />
      </g>
      <SwimLimbs species={species} layer="front" pose={body} />
      {boba && <ellipse cx="0" cy="2" rx="38" ry="12" fill="none" stroke="#F2A7A0" strokeWidth="6" opacity="0.95" />}
      <Head species={species} accessory={accessory} mood={mood} joy={joy} mate={mate} gulping={pose === "gulp"} hx={30} hy={-10} k={0.74} tilt={0} headRef={headRef} />
      {bubbles &&
        [0, 0.8, 1.6].map((d) => (
          <circle key={d} className="swim-bubble" cx="50" cy="-4" r={1.6 + d} fill="#fff" fillOpacity="0.35" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.7" style={{ animationDelay: `${-d}s` }} />
        ))}
    </g>
  );
}
