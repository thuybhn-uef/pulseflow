"use client";

/** OttiSvg: 2D vector artwork for all 5 species + accessories, and the tiny OttiAvatar. */
import { MotionConfig, motion, type TargetAndTransition, type Transition } from "framer-motion";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "./catalog";
import { Accessory, Citrus, Eyes, type OttiLook, INK, LOOKS, Mug, SipCup, SpeciesBackHead, SpeciesFace, SpeciesTail, fill } from "./PetParts";

const MOTION_BY_MOOD: Record<OttiDisplayMood, { animate: TargetAndTransition; transition: Transition }> = {
  chill: { animate: { y: [0, -3, 0], rotate: [-2, 2, -2] }, transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
  hydrated: { animate: { y: [0, -6, 0], rotate: [-5, 5, -5] }, transition: { duration: 1.6, repeat: Infinity, ease: "easeInOut" } },
  zoomies: { animate: { y: [0, -12, 0], scaleY: [1, 0.92, 1] }, transition: { duration: 0.5, repeat: Infinity, ease: "easeOut" } },
  overcaffeinated: {
    animate: { x: [-1.5, 1.5, -1.2, 1.2], rotate: [-1.2, 1.2, -0.8, 0.8] },
    transition: { duration: 0.18, repeat: Infinity, repeatType: "mirror" },
  },
  // ~80 bpm lo-fi nod
  focusing: { animate: { y: [0, 1.8, 0], rotate: [0, 3.5, 0] }, transition: { duration: 0.75, repeat: Infinity, ease: "easeInOut" } },
  resting: {
    animate: { y: [0, -2, 0], rotate: -78, scale: [1, 1.035, 1] },
    transition: { y: { duration: 4, repeat: Infinity, ease: "easeInOut" }, scale: { duration: 4, repeat: Infinity, ease: "easeInOut" }, rotate: { type: "spring", stiffness: 60 } },
  },
  thirsty: { animate: { y: [0, 2, 0], rotate: [-1.5, 1.5, -1.5] }, transition: { duration: 5, repeat: Infinity, ease: "easeInOut" } },
};

/** Pure SVG Otti with a living rig: blink, ears, whiskers, paws, breathing. Caller controls size. */
export function OttiSvg({
  mood,
  accessory = "none",
  size = 120,
  crop = false,
  className,
  look,
  joy = false,
  waving = false,
  drinking = false,
  species = "sea_otter",
}: {
  mood: OttiDisplayMood;
  accessory?: AccessoryId;
  /** V8 companion species; every species shares the same head rig so all accessories fit. */
  species?: CompanionSpecies;
  size?: number;
  /** Head-and-shoulders crop for tiny avatars. */
  crop?: boolean;
  className?: string;
  /** Pointer-tracking pupil offsets. */
  look?: OttiLook;
  /** Petted: happy squint + paws up. */
  joy?: boolean;
  /** Waving hello with the right paw. */
  waving?: boolean;
  /** Sipping from a shell cup after a logged drink. */
  drinking?: boolean;
}) {
  const m = MOTION_BY_MOOD[mood];
  const holdingMug = mood === "overcaffeinated" && !drinking;
  const beaming = joy || drinking || mood === "hydrated";
  // Focus mode always wears the dev headphones; body accessories (boba float) stay.
  const headAccessory = mood === "focusing" ? "headphones" : accessory;
  const breath = mood === "resting" ? 4 : 3;
  const L = LOOKS[species] ?? LOOKS.sea_otter;
  const zen = species === "capybara" && !beaming && mood !== "resting" && mood !== "focusing" && mood !== "thirsty";
  const rosy = species === "seal" || species === "penguin" || species === "axolotl";
  const paws: Array<[number, number]> = drinking
    ? [[52, 68], [68, 68]]
    : joy
      ? [[37, 52], [83, 52]]
      : waving
        ? [[49, 70], [86, 46]]
        : holdingMug
        ? [[47, 80], [73, 80]]
        : mood === "hydrated"
          ? [[49, 70], [83, 55]]
          : [[49, 70], [71, 70]];
  const idlePaws = !joy && !waving && !drinking && !holdingMug && mood !== "hydrated";
  const pawMotion = (i: number): { animate: TargetAndTransition; transition: Transition } =>
    joy || (waving && i === 1)
      ? { animate: { rotate: [-24, 24] }, transition: { duration: 0.2, repeat: Infinity, repeatType: "mirror" } }
      : mood === "hydrated" && i === 1 && !drinking
        ? { animate: { rotate: [-22, 22] }, transition: { duration: 0.45, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } }
        : drinking || holdingMug
          ? { animate: { y: 0 }, transition: { duration: 0.2 } }
          : { animate: { y: 0 }, transition: { duration: 0.2 } };

  return (
    <svg viewBox={crop ? "18 4 84 84" : "0 0 120 120"} width={size} height={size} className={className} aria-hidden overflow="visible">
      <motion.g style={{ ...fill, transformOrigin: "50% 60%" }} animate={m.animate} transition={m.transition}>
        <SpeciesTail species={species} L={L} />
        {/* body + breathing belly */}
        <ellipse cx="60" cy="80" rx="30" ry="31" fill={L.fur} />
        <motion.ellipse
          cx="60"
          cy="84"
          rx={species === "penguin" ? 23 : 20}
          ry={species === "penguin" ? 26 : 22}
          fill={L.belly}
          style={fill}
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: breath, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* ears (with the occasional twitch) or gill fronds */}
        <SpeciesBackHead species={species} L={L} />
        {/* head */}
        <circle cx="60" cy="42" r="26" fill={L.fur} />
        <SpeciesFace species={species} L={L} />
        <Eyes mood={mood} look={look} joy={joy || drinking} big={species === "axolotl"} />
        {/* capybara's half-closed zen lids */}
        {zen && (
          <g fill={L.fur}>
            <path d="M45.5 42.4 A5.5 5.5 0 0 1 56.5 42.4 Z" />
            <path d="M63.5 42.4 A5.5 5.5 0 0 1 74.5 42.4 Z" />
          </g>
        )}
        {/* cheeks */}
        <ellipse cx="44" cy="52" rx="4.5" ry="2.8" fill="#F08A7E" opacity={beaming || rosy ? 0.75 : 0.35} />
        <ellipse cx="76" cy="52" rx="4.5" ry="2.8" fill="#F08A7E" opacity={beaming || rosy ? 0.75 : 0.35} />
        {/* mouth */}
        {species === "axolotl" && !beaming && mood !== "thirsty" && mood !== "overcaffeinated" ? (
          <path d="M47 54 Q60 63 73 54" stroke="#9B3A55" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        ) : mood === "overcaffeinated" && !beaming ? (
          <path d="M55 56 q2.5 -2 5 0 q2.5 2 5 0" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        ) : beaming || mood === "zoomies" ? (
          <path d="M54 54 Q60 62.5 66 54 Z" fill="#B4374A" stroke={INK} strokeWidth="1" />
        ) : mood === "thirsty" ? (
          <ellipse cx="60" cy="56" rx="2" ry="1.6" fill="#7A2E3A" />
        ) : (
          <path d="M56 54 Q58 56.5 60 54 Q62 56.5 64 54" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        )}
        {/* whiskers, gently wiggling */}
        {L.whisker && <g stroke={L.whisker} strokeWidth="0.9" opacity="0.9" strokeLinecap="round">
          <motion.path
            d="M42 50 L32 48 M42 53 L32 54"
            style={{ transformBox: "fill-box", transformOrigin: "100% 50%" }}
            animate={{ rotate: [-5, 5, -5] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M78 50 L88 48 M78 53 L88 54"
            style={{ transformBox: "fill-box", transformOrigin: "0% 50%" }}
            animate={{ rotate: [5, -5, 5] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
          />
        </g>}
        {holdingMug && <Mug />}
        {drinking && <SipCup />}
        {/* paws */}
        {paws.map(([cx, cy], i) => {
          const pm = pawMotion(i);
          const paw = (
            <motion.g style={fill} animate={pm.animate} transition={pm.transition}>
              {L.flipper ? (
                <ellipse cx={cx} cy={cy} rx="4.6" ry="7.5" fill={L.dark} transform={`rotate(${i ? -25 : 25} ${cx} ${cy})`} />
              ) : (
                <>
                  <ellipse cx={cx} cy={cy} rx="6" ry="5" fill={L.dark} />
                  <ellipse cx={cx} cy={cy + 1.4} rx="3" ry="1.8" fill={L.belly} opacity="0.55" />
                </>
              )}
            </motion.g>
          );
          if (!idlePaws) return <g key={`${i}-${cx}-${cy}`}>{paw}</g>;
          // An invisible arm stretches the group's box up to the shoulder, so the paw paddles in an arc around it.
          return (
            <g key={`${i}-${cx}-${cy}`} className={i ? "otti-paw-r" : "otti-paw-l"} style={{ transformBox: "fill-box", transformOrigin: "50% 0%" }}>
              <rect x={cx - 1} y={cy - 16} width="2" height="16" opacity={0} />
              {paw}
            </g>
          );
        })}
        {/* Capi's signature tangerine, lifted above any hat */}
        {species === "capybara" && (
          <g className="habitat-bob" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            <Citrus x={60} y={headAccessory === "none" || headAccessory === "sunglasses" ? 12 : -3} />
          </g>
        )}
        <Accessory id={headAccessory} layer="head" />
        <Accessory id={accessory} layer="body" />
        {mood === "overcaffeinated" && <path d="M85 30 q3 5 0 8 q-3 -3 0 -8Z" fill="#7FCBD6" />}
      </motion.g>
    </svg>
  );
}

/** Tiny round avatar for the Dynamic Island, Lock Screen and widget. */
export function OttiAvatar({
  mood,
  accessory,
  size = 24,
  ring,
  species,
}: {
  mood: OttiDisplayMood;
  accessory: AccessoryId;
  size?: number;
  ring?: string;
  species?: CompanionSpecies;
}) {
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-b from-[#D8EEF1] to-[#7FCBD6]"
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 1.5px ${ring}` : undefined }}
    >
      <MotionConfig reducedMotion="user">
        <OttiSvg mood={mood} accessory={accessory} size={size * 1.15} crop species={species} />
      </MotionConfig>
    </span>
  );
}
