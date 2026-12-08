"use client";

import { AnimatePresence, MotionConfig, motion, useSpring, type MotionValue, type TargetAndTransition, type Transition } from "framer-motion";
import { Check, Heart, Lock, Maximize2, Shell, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionSpecies, CompanionViewModel, HabitatId, OttiMood } from "@/lib/types";
import Aquarium3D, { type Aquarium3DAction } from "./aquarium3d";

/** UI-only moods: `resting` during an eye/stretch break, `focusing` during deep work, `thirsty` when the glass is low. */
export type OttiDisplayMood = OttiMood | "resting" | "focusing" | "thirsty";

export const FALLBACK_COMPANION: CompanionViewModel = {
  name: "Otti",
  species: "sea_otter",
  mood: "chill",
  level: 1,
  xp: 0,
  nextLevelXp: 40,
  shells: 20,
  equippedAccessory: "none",
  unlockedAccessories: ["none"],
  accessories: [],
  speechBubble: "",
};

const FUR = "#8A5A3B";
const FUR_DARK = "#6B4329";
const CREAM = "#F4E2C6";
const INK = "#2B1A10";
const fill = { transformBox: "fill-box", transformOrigin: "center" } as const;

/* ---------------- V8 catalog: 5 companions + 5 habitats ---------------- */

type Bi = { vi: string; en: string };
export const SPECIES_ORDER: CompanionSpecies[] = ["sea_otter", "capybara", "axolotl", "seal", "penguin"];
export const SPECIES_INFO: Record<CompanionSpecies, { name: string; kind: Bi; tagline: Bi; cost: number }> = {
  sea_otter: { name: "Otti", kind: { vi: "Rái cá biển", en: "Sea otter" }, tagline: { vi: "Mê lặn ngụp · khăn thủy thủ xanh ngọc, mặt sò vàng", en: "Playful diver · teal sailor neckerchief & gold scallop" }, cost: 0 },
  capybara: { name: "Capi", kind: { vi: "Chuột lang nước", en: "Capybara" }, tagline: { vi: "Chill suối nóng · khăn tắm Onsen, quả yuzu, khăn cổ xanh lá", en: "Zen onsen · towel & yuzu hat, sage neck wrap" }, cost: 45 },
  axolotl: { name: "Loti", kind: { vi: "Kỳ nhông nước hồng", en: "Axolotl" }, tagline: { vi: "Cười tươi · vương miện sao biển, chuỗi ngọc trai", en: "Big smile · starfish tiara & pearl necklace" }, cost: 60 },
  seal: { name: "Mochi", kind: { vi: "Hải cẩu tròn", en: "Baby seal" }, tagline: { vi: "Tròn ủm · mũ len xanh pom-pom, khăn len sọc", en: "Round & rosy · pom-pom beanie & striped scarf" }, cost: 75 },
  penguin: { name: "Pino", kind: { vi: "Chim cánh cụt nhỏ", en: "Baby penguin" }, tagline: { vi: "Lạch bạch · nơ đỏ, mũ nồi thủy thủ mỏ neo vàng", en: "Waddly · crimson bow tie & anchor sailor beret" }, cost: 90 },
};
export const HABITAT_ORDER: HabitatId[] = ["sunlit_cove", "onsen_bamboo", "coral_reef", "koi_pond", "aurora_lagoon"];
export const HABITAT_INFO: Record<HabitatId, { name: Bi; tagline: Bi; cost: number }> = {
  sunlit_cove: { name: { vi: "Vịnh nắng trong", en: "Sunlit Cove" }, tagline: { vi: "Rong biển, cá hề, cát vàng", en: "Kelp, clownfish, golden sand" }, cost: 0 },
  onsen_bamboo: { name: { vi: "Suối nóng Onsen", en: "Bamboo Onsen" }, tagline: { vi: "Hơi ấm, tre xanh, quýt nổi", en: "Steam, bamboo, floating yuzu" }, cost: 50 },
  coral_reef: { name: { vi: "Rạn san hô", en: "Coral Reef" }, tagline: { vi: "San hô rực rỡ, cá đuôi xanh", en: "Bright corals & blue tangs" }, cost: 65 },
  koi_pond: { name: { vi: "Hồ sen cá Koi", en: "Koi Lotus Pond" }, tagline: { vi: "Lá sen, hoa sen, cá Koi", en: "Lily pads, lotus & koi" }, cost: 80 },
  aurora_lagoon: { name: { vi: "Đầm cực quang", en: "Aurora Lagoon" }, tagline: { vi: "Sao đêm, cực quang, bọt phát sáng", en: "Stars, aurora & glowing bubbles" }, cost: 100 },
};
export const speciesName = (s?: CompanionSpecies) => SPECIES_INFO[s ?? "sea_otter"]?.name ?? "Otti";

type Look = { fur: string; dark: string; belly: string; muzzle: string; whisker?: string; flipper?: boolean };
const LOOKS: Record<CompanionSpecies, Look> = {
  sea_otter: { fur: FUR, dark: FUR_DARK, belly: "#C99A72", muzzle: CREAM, whisker: "#FFF7ED" },
  capybara: { fur: "#B9824F", dark: "#8E5E35", belly: "#CFA06E", muzzle: "#A06C40" },
  axolotl: { fur: "#F7B8C8", dark: "#EC8FA8", belly: "#FCD9E2", muzzle: "#FCD9E2" },
  seal: { fur: "#F1EDE4", dark: "#B9BEC6", belly: "#FFFFFF", muzzle: "#FFFFFF", whisker: "#9AA1AA", flipper: true },
  penguin: { fur: "#2F3A52", dark: "#222B3F", belly: "#FBFBF8", muzzle: "#FBFBF8", flipper: true },
};

/** Tangerine / yuzu with a leaf, centred on (x, y). */
function Citrus({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#F7931E" />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill="#FFC56B" opacity="0.8" />
      <path d={`M${x} ${y - r} q1 -3 3 -4`} stroke="#5C7A2E" strokeWidth="1.2" fill="none" />
      <ellipse cx={x + r * 0.6} cy={y - r - 2} rx={r * 0.55} ry={r * 0.28} fill="#4E9A3F" transform={`rotate(-25 ${x + r * 0.6} ${y - r - 2})`} />
    </g>
  );
}

const TAIL_STYLE = { transformBox: "fill-box", transformOrigin: "0% 50%" } as const;

function SpeciesTail({ species, L }: { species: CompanionSpecies; L: Look }) {
  switch (species) {
    case "sea_otter":
      return <ellipse cx="88" cy="100" rx="16" ry="6" fill={L.dark} className="otti-tail" style={TAIL_STYLE} />;
    case "axolotl":
      return (
        <g className="otti-tail" style={TAIL_STYLE}>
          <ellipse cx="90" cy="99" rx="19" ry="6.5" fill={L.dark} />
          <path d="M76 95 Q92 86 108 97 Q92 92 76 95Z" fill="#FCD9E2" opacity="0.9" />
        </g>
      );
    case "seal":
      return (
        <g className="otti-tail" style={TAIL_STYLE}>
          <ellipse cx="88" cy="102" rx="9" ry="5" fill={L.dark} transform="rotate(-20 88 102)" />
          <ellipse cx="94" cy="106" rx="9" ry="4.5" fill={L.dark} transform="rotate(18 94 106)" />
        </g>
      );
    case "penguin":
      return (
        <g>
          <path d="M82 104 L98 108 L84 98Z" fill={L.dark} className="otti-tail" style={TAIL_STYLE} />
          <ellipse cx="50" cy="110" rx="7" ry="3.2" fill="#F7931E" />
          <ellipse cx="70" cy="110" rx="7" ry="3.2" fill="#F7931E" />
        </g>
      );
    default:
      return null; // capybaras are (almost) tailless
  }
}

/** Ears or gill fronds drawn BEHIND the head circle. */
function SpeciesBackHead({ species, L }: { species: CompanionSpecies; L: Look }) {
  if (species === "sea_otter" || species === "capybara") {
    const otter = species === "sea_otter";
    return (
      <>
        {(otter ? [38, 82] : [40, 80]).map((x, i) => (
          <g key={x} className={i ? "otti-ear-r" : "otti-ear-l"} style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
            {otter ? (
              <>
                <circle cx={x} cy="24" r="6.5" fill={L.fur} />
                <circle cx={x} cy="24.5" r="3.2" fill="#E8B4A0" />
              </>
            ) : (
              <ellipse cx={x} cy="21" rx="5" ry="4.2" fill={L.dark} />
            )}
          </g>
        ))}
      </>
    );
  }
  if (species === "axolotl")
    // 3 feathery gill fronds per side, each wiggling from its root.
    return (
      <>
        {[-1, 1].map((side) =>
          [0, 1, 2].map((k) => {
            const rx = 60 + side * 23;
            const ry = 30 + k * 7;
            const ang = side * (30 + k * 32); // fan outward: top frond up, bottom one sideways
            return (
              <g key={`${side}${k}`} transform={`rotate(${ang} ${rx} ${ry})`}>
                <g className="otti-gill" style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animationDelay: `${-k * 0.4 - (side > 0 ? 0.2 : 0)}s` }}>
                  <path d={`M${rx} ${ry} q-4.5 -9 0 -18 q4.5 9 0 18Z`} fill="#F27C9B" />
                  {[-5, -9, -13].map((dy) => (
                    <path key={dy} d={`M${rx} ${ry + dy} l-3.4 -2.4 M${rx} ${ry + dy} l3.4 -2.4`} stroke="#E25D80" strokeWidth="1.1" strokeLinecap="round" />
                  ))}
                </g>
              </g>
            );
          }),
        )}
      </>
    );
  return null;
}

/** Muzzle + nose (or beak) drawn on the head. */
function SpeciesFace({ species, L }: { species: CompanionSpecies; L: Look }) {
  switch (species) {
    case "capybara":
      return (
        <>
          <rect x="43" y="41" width="34" height="23" rx="11" fill={L.muzzle} />
          <ellipse cx="55" cy="47.5" rx="1.8" ry="2.6" fill={INK} />
          <ellipse cx="65" cy="47.5" rx="1.8" ry="2.6" fill={INK} />
        </>
      );
    case "axolotl":
      return (
        <>
          <ellipse cx="60" cy="50" rx="19" ry="12" fill={L.muzzle} opacity="0.7" />
          <circle cx="57" cy="48" r="0.9" fill="#B4566E" />
          <circle cx="63" cy="48" r="0.9" fill="#B4566E" />
        </>
      );
    case "seal":
      return (
        <>
          <ellipse cx="54" cy="51" rx="7" ry="5.5" fill={L.muzzle} />
          <ellipse cx="66" cy="51" rx="7" ry="5.5" fill={L.muzzle} />
          {[[52, 50], [55, 52.5], [65, 52.5], [68, 50]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.6" fill="#9AA1AA" />
          ))}
          <path d="M57 47 Q60 45.5 63 47 Q60 50.5 57 47Z" fill={INK} />
        </>
      );
    case "penguin":
      return (
        <>
          <circle cx="51" cy="44" r="12" fill={L.muzzle} />
          <circle cx="69" cy="44" r="12" fill={L.muzzle} />
          <ellipse cx="60" cy="53" rx="11" ry="8" fill={L.muzzle} />
          <path d="M55 49 Q60 46 65 49 Q60 55 55 49Z" fill="#F7931E" stroke="#D9740A" strokeWidth="0.6" />
        </>
      );
    default:
      return (
        <>
          <ellipse cx="60" cy="49" rx="20" ry="15" fill={L.muzzle} />
          <ellipse cx="60" cy="31" rx="10" ry="5" fill="#9C6B4A" opacity="0.5" />
          <ellipse cx="60" cy="49" rx="4.6" ry="3.2" fill={INK} />
          <ellipse cx="58.8" cy="48" rx="1.3" ry="0.8" fill="#fff" opacity="0.6" />
        </>
      );
  }
}

/* ---------------- Accessories (drawn in Otti's 120×120 space) ---------------- */

function Accessory({ id, layer }: { id: AccessoryId; layer: "head" | "body" }) {
  if (layer === "body") {
    if (id !== "boba_float") return null;
    return (
      <g>
        <ellipse cx="60" cy="92" rx="40" ry="11" fill="none" stroke="#F2A7A0" strokeWidth="9" />
        {[-30, -12, 8, 26].map((dx) => (
          <rect key={dx} x={60 + dx} y="85" width="5" height="14" rx="2" fill="#FFF7F2" opacity="0.9" />
        ))}
        <ellipse cx="60" cy="88" rx="38" ry="5" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
        {[[44, 104], [52, 106], [70, 105], [78, 103]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2.6" fill="#3B2418" />
        ))}
      </g>
    );
  }
  switch (id) {
    case "sunglasses":
      return (
        <g>
          <rect x="41" y="37" width="16" height="10" rx="4" fill="#1F2421" />
          <rect x="63" y="37" width="16" height="10" rx="4" fill="#1F2421" />
          <path d="M57 41 Q60 39 63 41" stroke="#1F2421" strokeWidth="2" fill="none" />
          <path d="M44 39 L49 39" stroke="#9ED8E0" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M66 39 L71 39" stroke="#9ED8E0" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M33 40 Q33 10 60 10 Q87 10 87 40" stroke="#0E8A9D" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="27" y="34" width="11" height="17" rx="5" fill="#D96B38" />
          <rect x="82" y="34" width="11" height="17" rx="5" fill="#D96B38" />
          <circle cx="32.5" cy="42.5" r="2.4" fill="#FEF7E4" />
          <circle cx="87.5" cy="42.5" r="2.4" fill="#FEF7E4" />
        </g>
      );
    case "bucket_hat":
      return (
        <g>
          <ellipse cx="60" cy="26" rx="33" ry="7" fill="#E9B949" />
          <path d="M40 26 Q42 6 60 6 Q78 6 80 26 Z" fill="#F3CD6B" />
          <path d="M41 21 Q60 25 79 21" stroke="#0E8A9D" strokeWidth="3" fill="none" />
          <circle cx="52" cy="13" r="1.6" fill="#D96B38" />
          <circle cx="66" cy="12" r="1.6" fill="#D96B38" />
        </g>
      );
    case "leaf_crown":
      return (
        <g>
          {[-28, -14, 14, 28].map((a) => (
            <ellipse key={a} cx="60" cy="10" rx="5" ry="10" fill={a % 28 === 0 ? "#2E7D5B" : "#5FA67F"} transform={`rotate(${a} 60 30)`} />
          ))}
          <g transform="translate(60 14)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-4.5" rx="3" ry="5" fill="#F4B6B0" transform={`rotate(${a})`} />
            ))}
            <circle r="2.6" fill="#F3CD6B" />
          </g>
        </g>
      );
    default:
      return null;
  }
}

/* ---------------- Otti herself ---------------- */

/** Pupil offset (SVG units) driven by the pointer inside the aquarium. */
export type OttiLook = { x: MotionValue<number>; y: MotionValue<number> };

function Eyes({ mood, look, joy, big = false }: { mood: OttiDisplayMood; look?: OttiLook; joy: boolean; big?: boolean }) {
  if (mood === "resting")
    return (
      <g>
        {/* seashell eye mask */}
        <path d="M40 44 Q60 36 80 44" stroke="#E8A49B" strokeWidth="1.6" fill="none" />
        {[50, 70].map((x) => (
          <g key={x} transform={`translate(${x} 43)`}>
            <path d="M-8 2 Q0 -10 8 2 Z" fill="#FBD9CF" stroke="#E07F73" strokeWidth="1" />
            {[-5, -2.5, 0, 2.5, 5].map((dx) => (
              <line key={dx} x1="0" y1="2" x2={dx} y2="-5" stroke="#E07F73" strokeWidth="0.7" />
            ))}
          </g>
        ))}
      </g>
    );
  if (joy || mood === "hydrated")
    return (
      <g stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M47 43 Q51 38 55 43" />
        <path d="M65 43 Q69 38 73 43" />
      </g>
    );
  if (mood === "focusing")
    return (
      <g stroke={INK} strokeLinecap="round" fill="none">
        <path d="M45 35.5 L55 37.5 M75 35.5 L65 37.5" strokeWidth="2" />
        <g className="otti-blink" style={fill}>
          <path d="M47 43 Q51 45 55 43" strokeWidth="2.6" />
          <path d="M65 43 Q69 45 73 43" strokeWidth="2.6" />
        </g>
      </g>
    );
  const wide = mood === "overcaffeinated" || mood === "zoomies";
  const thirsty = mood === "thirsty";
  return (
    <g>
      {mood === "overcaffeinated" && (
        <g stroke="#8A5D0B" strokeOpacity="0.5" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M46 47.5 Q51 50.5 56 47.5" />
          <path d="M64 47.5 Q69 50.5 74 47.5" />
        </g>
      )}
      {thirsty && (
        <g stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M45 37 Q50 36 55 33.5" />
          <path d="M75 37 Q70 36 65 33.5" />
        </g>
      )}
      <g className="otti-blink" style={fill}>
        {[51, 69].map((x) => (
          <g key={x}>
            {(wide || thirsty) && <circle cx={x} cy="42" r={thirsty ? 4.6 : 5} fill="#fff" />}
            <motion.g style={look ? { x: look.x, y: look.y } : undefined}>
              <circle cx={x} cy={thirsty ? 40.4 : 42} r={big ? 4.6 : wide ? 2.6 : 3.3} fill={INK} />
              <circle cx={x + (big ? 1.6 : 1)} cy={thirsty ? 39.4 : big ? 40.4 : 41} r={big ? 1.6 : 1} fill="#fff" />
            </motion.g>
          </g>
        ))}
      </g>
    </g>
  );
}

function Mug() {
  return (
    <g>
      <rect x="49" y="70" width="22" height="20" rx="4" fill="#FFFDF9" />
      <path d="M71 74 q8 0 8 6 q0 6 -8 6" stroke="#FFFDF9" strokeWidth="3" fill="none" />
      <rect x="49" y="70" width="22" height="5" rx="2" fill="#78350F" />
      <path d="M55 80 l3 0 m3 0 l3 0" stroke="#D96B38" strokeWidth="2" strokeLinecap="round" />
      <motion.path
        d="M56 66 q-3 -4 0 -8 M64 66 q-3 -4 0 -8"
        stroke="#CBBFA8"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
        animate={{ opacity: [0.2, 0.8, 0.2], y: [0, -2, 0] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    </g>
  );
}

/** Little seashell cup with a straw, tilted up for a happy sip. */
function SipCup() {
  return (
    <motion.g
      style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
      initial={{ rotate: 0 }}
      animate={{ rotate: [0, -22, -22, -12, -22, 0] }}
      transition={{ duration: 2.4, times: [0, 0.18, 0.45, 0.6, 0.8, 1], ease: "easeInOut" }}
    >
      <path d="M64 58 L71 45" stroke="#D96B38" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M50 58 L70 58 L67 75 Q60 78.5 53 75 Z" fill="#E6F5F7" stroke="#0E8A9D" strokeWidth="1.4" />
      <path d="M51.6 62 L68.4 62 L66.3 73.4 Q60 76 53.7 73.4 Z" fill="#56C2D1" opacity="0.85" />
      <path d="M55 66 q2.5 -2 5 0" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </motion.g>
  );
}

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

/* ---------------- V8 Aquarium: 5 living habitats ---------------- */

const BUBBLES = Array.from({ length: 12 }, (_, i) => ({ left: (i * 37) % 95, size: 4 + ((i * 7) % 9), delay: (i * 0.73) % 6, dur: 5 + ((i * 3) % 5) }));
const CAUSTICS = [
  { top: "14%", left: "8%", w: 70, delay: 0 },
  { top: "26%", left: "52%", w: 90, delay: 1.6 },
  { top: "40%", left: "22%", w: 60, delay: 3.1 },
  { top: "55%", left: "66%", w: 76, delay: 0.9 },
  { top: "68%", left: "36%", w: 54, delay: 2.4 },
];
const STARS = Array.from({ length: 16 }, (_, i) => ({ left: (i * 41 + 7) % 96, top: 3 + ((i * 23) % 36), size: 2 + (i % 3), delay: (i * 0.37) % 2.6 }));

type FishSpec = { body: string; fin: string; stripe?: string; top: string; dur: number; delay: number; size: number };
type KelpSpec = { x: string; h: number; c: string; d: number };
type HabitatTheme = {
  sky: string;
  water: string;
  wave: [string, string];
  /** Translucent foreground water drawn OVER the pet, so a dive genuinely submerges it. */
  over: string;
  surface: string;
  sand: [string, string];
  fish: FishSpec[];
  kelp: KelpSpec[];
  sun?: string;
  caustics: boolean;
};

const HABITAT_THEME: Record<HabitatId, HabitatTheme> = {
  sunlit_cove: {
    sky: "linear-gradient(180deg, #EEF7F8 0%, #D8EEF1 100%)",
    water: "linear-gradient(180deg, rgba(86,194,209,0.82) 0%, rgba(42,163,181,0.88) 55%, rgba(30,138,153,0.95) 100%)",
    wave: ["rgba(86,194,209,0.55)", "rgba(140,216,226,0.95)"],
    over: "linear-gradient(180deg, rgba(120,208,220,0.42) 0%, rgba(42,163,181,0.5) 100%)",
    surface: "rgba(170,228,236,0.75)",
    sand: ["#E8D5B7", "#DCC6A2"],
    fish: [
      { body: "#F08A4B", fin: "#E06F35", stripe: "#FFFDF9", top: "22%", dur: 11, delay: 0, size: 30 },
      { body: "#F5C842", fin: "#E5A92F", top: "50%", dur: 14, delay: -7, size: 24 },
    ],
    kelp: [
      { x: "5%", h: 70, c: "#3E9A6E", d: 3.4 },
      { x: "11%", h: 48, c: "#5FB386", d: 4.2 },
      { x: "83%", h: 62, c: "#3E9A6E", d: 3.8 },
      { x: "90%", h: 86, c: "#2E7D5B", d: 4.6 },
    ],
    sun: "#FFF1C9",
    caustics: true,
  },
  onsen_bamboo: {
    sky: "repeating-linear-gradient(90deg, rgba(120,84,48,0.08) 0 2px, transparent 2px 22px), linear-gradient(180deg, #EBDDC4 0%, #D8C19B 100%)",
    water: "linear-gradient(180deg, rgba(132,204,178,0.86) 0%, rgba(84,168,144,0.9) 60%, rgba(56,132,114,0.95) 100%)",
    wave: ["rgba(140,206,182,0.55)", "rgba(184,230,210,0.95)"],
    over: "linear-gradient(180deg, rgba(150,214,190,0.44) 0%, rgba(70,150,128,0.5) 100%)",
    surface: "rgba(200,238,222,0.75)",
    sand: ["#6F736D", "#545A55"],
    fish: [],
    kelp: [],
    caustics: true,
  },
  coral_reef: {
    sky: "linear-gradient(180deg, #E6F8FF 0%, #B7E8F8 100%)",
    water: "linear-gradient(180deg, rgba(38,204,214,0.86) 0%, rgba(26,146,204,0.9) 55%, rgba(22,98,178,0.96) 100%)",
    wave: ["rgba(60,210,222,0.55)", "rgba(150,236,240,0.95)"],
    over: "linear-gradient(180deg, rgba(80,214,226,0.4) 0%, rgba(26,120,196,0.5) 100%)",
    surface: "rgba(170,240,244,0.75)",
    sand: ["#F4E4C3", "#EAD1A4"],
    fish: [
      { body: "#2E6FE0", fin: "#F5C842", top: "24%", dur: 10, delay: -2, size: 30 },
      { body: "#F08A4B", fin: "#E06F35", stripe: "#FFFDF9", top: "52%", dur: 13, delay: -8, size: 24 },
      { body: "#F5C842", fin: "#E5A92F", top: "38%", dur: 16, delay: -11, size: 20 },
    ],
    kelp: [],
    sun: "#FFF3B8",
    caustics: true,
  },
  koi_pond: {
    sky: "linear-gradient(180deg, #EFF6E7 0%, #D2E8D1 100%)",
    water: "linear-gradient(180deg, rgba(76,182,154,0.86) 0%, rgba(42,140,122,0.9) 55%, rgba(26,104,92,0.96) 100%)",
    wave: ["rgba(90,190,160,0.55)", "rgba(160,222,200,0.95)"],
    over: "linear-gradient(180deg, rgba(110,196,170,0.42) 0%, rgba(30,110,96,0.5) 100%)",
    surface: "rgba(184,230,212,0.75)",
    sand: ["#8D9070", "#6F7559"],
    fish: [
      { body: "#FFF6EE", fin: "#F4A26B", stripe: "#F07A3A", top: "30%", dur: 15, delay: 0, size: 38 },
      { body: "#F07A3A", fin: "#FFE3CC", stripe: "#FFF6EE", top: "56%", dur: 18, delay: -9, size: 32 },
    ],
    kelp: [
      { x: "6%", h: 56, c: "#6E9F4A", d: 4.4 },
      { x: "88%", h: 66, c: "#4F8A3C", d: 4.8 },
    ],
    sun: "#FFF6D8",
    caustics: true,
  },
  aurora_lagoon: {
    sky: "linear-gradient(180deg, #161A40 0%, #272A63 60%, #3B3780 100%)",
    water: "linear-gradient(180deg, rgba(64,116,196,0.86) 0%, rgba(38,72,152,0.92) 55%, rgba(22,40,100,0.97) 100%)",
    wave: ["rgba(80,130,210,0.55)", "rgba(150,190,240,0.9)"],
    over: "linear-gradient(180deg, rgba(90,140,220,0.36) 0%, rgba(24,44,110,0.5) 100%)",
    surface: "rgba(170,200,250,0.6)",
    sand: ["#3B4270", "#2B305C"],
    fish: [{ body: "#A8E6F0", fin: "#C6B8FF", top: "34%", dur: 16, delay: -4, size: 24 }],
    kelp: [
      { x: "7%", h: 58, c: "#3CC9B4", d: 4.2 },
      { x: "86%", h: 72, c: "#9B7CF0", d: 4.8 },
    ],
    caustics: false,
  },
};

function Fish({ body, fin, stripe, top, dur, delay, size }: FishSpec) {
  return (
    // Full-width lane slides across the tank (otti-fish-a); the fish turns and bobs inside it (otti-fish-b).
    <div
      className="otti-fish-a pointer-events-none absolute inset-x-0"
      style={{ top, ["--fish-dur" as string]: `${dur}s`, animationDelay: `${delay}s` } as React.CSSProperties}
    >
      <svg className="otti-fish-b block" style={{ animationDelay: `${delay}s` }} width={size} height={size * 0.64} viewBox="0 0 32 20" overflow="visible">
        <motion.path
          d="M8 10 L0 3 L1.8 10 L0 17 Z"
          fill={fin}
          style={{ transformBox: "fill-box", transformOrigin: "100% 50%" }}
          animate={{ rotate: [-20, 20] }}
          transition={{ duration: 0.26, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
        />
        <path d="M15 3 Q19 -1 23 3" fill={fin} />
        <ellipse cx="18" cy="10" rx="12" ry="7.4" fill={body} />
        {stripe && (
          <g fill={stripe} stroke="#1F2421" strokeOpacity="0.35" strokeWidth="0.6">
            <path d="M13 3.6 Q15.5 10 13 16.4 L15.6 16.9 Q18 10 15.6 3.1 Z" />
            <path d="M21 3.4 Q23 10 21 16.6 L23 16 Q25 10 23 4 Z" />
          </g>
        )}
        <circle cx="25.4" cy="8.6" r="1.7" fill="#1F2421" />
        <circle cx="25.9" cy="8.1" r="0.55" fill="#fff" />
      </svg>
    </div>
  );
}

/** Sky-side scenery behind the water. */
function Backdrop({ habitat }: { habitat: HabitatId }) {
  const th = HABITAT_THEME[habitat];
  if (habitat === "aurora_lagoon")
    return (
      <>
        <div className="habitat-aurora pointer-events-none absolute -left-[10%] top-[6%] h-10 w-[120%] rounded-full bg-gradient-to-r from-transparent via-[#5EEAD4]/60 to-transparent blur-xl" />
        <div
          className="habitat-aurora pointer-events-none absolute -left-[10%] top-[16%] h-8 w-[120%] rounded-full bg-gradient-to-r from-transparent via-[#A78BFA]/55 to-transparent blur-xl"
          style={{ animationDelay: "-4s", animationDuration: "11s" }}
        />
        <div className="pointer-events-none absolute right-6 top-14 h-8 w-8 rounded-full bg-[#FFF7D6] shadow-[0_0_24px_8px_rgba(255,247,214,0.35)]" />
        {STARS.map((s, i) => (
          <span
            key={i}
            className="habitat-twinkle pointer-events-none absolute rounded-full bg-white"
            style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
          />
        ))}
      </>
    );
  if (habitat === "onsen_bamboo")
    return (
      <>
        {[
          { left: "2%", w: 12, c: "#7FA35A" },
          { left: "9%", w: 9, c: "#93B86C" },
          { left: "88%", w: 12, c: "#7FA35A" },
          { left: "95%", w: 8, c: "#93B86C" },
        ].map((b) => (
          <div
            key={b.left}
            className="pointer-events-none absolute inset-y-0"
            style={{
              left: b.left,
              width: b.w,
              background: `repeating-linear-gradient(180deg, ${b.c} 0 46px, #5E7F3E 46px 49px)`,
              borderRadius: 4,
            }}
          />
        ))}
        <div className="pointer-events-none absolute -top-10 left-1/3 h-32 w-32 rounded-full bg-[#FFE2B0] opacity-60 blur-2xl" />
      </>
    );
  return (
    <>
      {th.sun && <div className="pointer-events-none absolute -top-12 right-4 h-36 w-36 rounded-full opacity-80 blur-2xl" style={{ background: th.sun }} />}
      <div className="pointer-events-none absolute -left-10 top-0 h-full w-24 rotate-12 bg-gradient-to-r from-white/0 via-white/40 to-white/0" />
    </>
  );
}

function Kelp({ list }: { list: KelpSpec[] }) {
  return (
    <>
      {list.map((k, i) => (
        <svg
          key={k.x}
          className="otti-kelp pointer-events-none absolute bottom-3"
          style={{ left: k.x, animationDuration: `${k.d}s`, animationDelay: `${-i * 0.7}s` }}
          width="22"
          height={k.h}
          viewBox={`0 0 22 ${k.h}`}
          aria-hidden
        >
          <path d={`M11 ${k.h} C 3 ${k.h * 0.72}, 19 ${k.h * 0.42}, 10 2`} stroke={k.c} strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d={`M12 ${k.h} C 18 ${k.h * 0.78}, 6 ${k.h * 0.55}, 15 ${k.h * 0.3}`} stroke={k.c} strokeOpacity="0.7" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      ))}
    </>
  );
}

function SeaFan({ left, color, h }: { left: string; color: string; h: number }) {
  return (
    <svg className="otti-kelp pointer-events-none absolute bottom-3" style={{ left, animationDuration: "5s" }} width={h} height={h} viewBox="0 0 40 40" aria-hidden>
      <g stroke={color} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M20 40 V22 M20 26 L10 14 M20 24 L30 12 M10 14 L6 6 M10 14 L14 5 M30 12 L26 4 M30 12 L35 6 M20 22 L20 8" />
      </g>
      {[[6, 6], [14, 5], [26, 4], [35, 6], [20, 8]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill={color} />
      ))}
    </svg>
  );
}

function Anemone({ left, color }: { left: string; color: string }) {
  return (
    <svg className="pointer-events-none absolute bottom-2" style={{ left }} width="30" height="22" viewBox="0 0 30 22" aria-hidden>
      {[-4, -2, 0, 2, 4].map((k) => (
        <motion.path
          key={k}
          d={`M15 21 Q${15 + k * 2} 12 ${15 + k * 3.2} 4`}
          stroke={color}
          strokeWidth="2.6"
          fill="none"
          strokeLinecap="round"
          style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
          animate={{ rotate: [-8, 8] }}
          transition={{ duration: 1.8 + Math.abs(k) * 0.2, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
        />
      ))}
      <ellipse cx="15" cy="20" rx="8" ry="3" fill="#B3364A" />
    </svg>
  );
}

function Seabed({ habitat }: { habitat: HabitatId }) {
  const th = HABITAT_THEME[habitat];
  return (
    <>
      <Kelp list={th.kelp} />
      {habitat === "coral_reef" && (
        <>
          <SeaFan left="3%" color="#F2779A" h={52} />
          <SeaFan left="80%" color="#FF8E6B" h={60} />
          <Anemone left="18%" color="#FF9DB5" />
          <Anemone left="66%" color="#F9C74F" />
        </>
      )}
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-9 w-full" viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden>
        <path d="M0 14 Q 25 6 50 12 T 100 11 T 150 13 T 200 9 V36 H0Z" fill={th.sand[0]} />
        <path d="M0 24 Q 40 18 80 23 T 160 22 T 200 20 V36 H0Z" fill={th.sand[1]} />
      </svg>
      {habitat === "onsen_bamboo" || habitat === "koi_pond" ? (
        <svg className="pointer-events-none absolute bottom-0.5 left-[14%] h-6 w-[72%]" viewBox="0 0 200 24" preserveAspectRatio="none" aria-hidden>
          {[[12, 16, 14], [40, 18, 10], [80, 15, 16], [124, 18, 11], [162, 16, 15], [188, 19, 8]].map(([x, y, r]) => (
            <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.55} fill={habitat === "onsen_bamboo" ? "#3E4340" : "#A3A58A"} opacity="0.9" />
          ))}
        </svg>
      ) : habitat === "sunlit_cove" ? (
        <>
          <svg className="pointer-events-none absolute bottom-1 left-[22%] h-5 w-14" viewBox="0 0 56 20" aria-hidden>
            <ellipse cx="10" cy="14" rx="8" ry="5" fill="#B9A78B" />
            <ellipse cx="22" cy="15" rx="5" ry="3.6" fill="#CDBFA6" />
            <path d="M38 16 Q44 4 50 16 Z" fill="#F6CDBE" stroke="#E0A08C" strokeWidth="0.8" />
            {[40, 42.5, 45, 47.5].map((x) => (
              <line key={x} x1="44" y1="16" x2={x} y2="9" stroke="#E0A08C" strokeWidth="0.6" />
            ))}
          </svg>
          <svg className="pointer-events-none absolute bottom-1.5 left-[64%] h-5 w-14" viewBox="0 0 56 20" aria-hidden>
            <ellipse cx="14" cy="15" rx="9" ry="4.6" fill="#C9B79C" />
            <path d="M34 17 l3 -9 l3 9 l-7 -5.5 h8 z" fill="#F2A65A" />
            <ellipse cx="48" cy="16" rx="4" ry="3" fill="#B9A78B" />
          </svg>
        </>
      ) : null}
    </>
  );
}

/** Things floating ON the surface (drawn in the foreground water layer). */
function SurfaceFloats({ habitat }: { habitat: HabitatId }) {
  if (habitat === "onsen_bamboo")
    return (
      <>
        {[{ left: "12%", d: 0 }, { left: "78%", d: -1.4 }].map((y) => (
          <svg key={y.left} className="habitat-bob absolute -top-3" style={{ left: y.left, animationDelay: `${y.d}s` }} width="22" height="22" viewBox="0 0 22 22" aria-hidden>
            <Citrus x={11} y={13} r={7} />
          </svg>
        ))}
        {[22, 48, 70].map((left, i) => (
          <span
            key={left}
            className="habitat-steam absolute -top-6 h-8 w-6 rounded-full bg-white/70 blur-md"
            style={{ left: `${left}%`, animationDelay: `${-i * 1.6}s` }}
          />
        ))}
      </>
    );
  if (habitat === "koi_pond")
    return (
      <>
        {[{ left: "6%", r: 10, d: 0 }, { left: "70%", r: 12, d: -1.2 }, { left: "84%", r: 8, d: -2 }].map((p) => (
          <svg key={p.left} className="habitat-bob absolute -top-2" style={{ left: p.left, animationDelay: `${p.d}s` }} width={p.r * 2.4} height={p.r} viewBox="0 0 24 10" aria-hidden>
            <path d="M12 5 L22 2 A11 4.6 0 1 1 22 8 Z" fill="#4E9A3F" />
            <path d="M12 5 L21 5" stroke="#2E6B2A" strokeWidth="0.6" />
          </svg>
        ))}
        <svg className="habitat-bob absolute -top-5 left-[18%]" style={{ animationDelay: "-0.6s" }} width="24" height="18" viewBox="0 0 24 18" aria-hidden>
          <ellipse cx="12" cy="15" rx="11" ry="3" fill="#4E9A3F" />
          {[-40, -15, 15, 40, 0].map((a) => (
            <ellipse key={a} cx="12" cy="7" rx="3.2" ry="7" fill={a === 0 ? "#F9A8C4" : "#F4BDD2"} stroke="#E07FA3" strokeWidth="0.5" transform={`rotate(${a} 12 14)`} />
          ))}
          <circle cx="12" cy="11" r="1.8" fill="#F7D774" />
        </svg>
      </>
    );
  return null;
}

/**
 * The whole tank minus the pet: sky, water body, wildlife, seabed, then `children`
 * (the pet) and finally a translucent foreground water layer drawn OVER the pet.
 */
function TankScene({ habitat, level, children }: { habitat: HabitatId; level: number; children?: React.ReactNode }) {
  const th = HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove;
  const glow = habitat === "aurora_lagoon";
  const spring = { type: "spring", stiffness: 35, damping: 14 } as const;
  return (
    <>
      <div className="pointer-events-none absolute inset-0" style={{ background: th.sky }} />
      <Backdrop habitat={habitat} />
      <motion.div className="absolute inset-x-0 bottom-0" initial={false} animate={{ height: `${level}%` }} transition={spring} style={{ background: th.water }}>
        {[
          { cls: "animate-wave-slow", c: th.wave[0], top: -12 },
          { cls: "animate-wave", c: th.wave[1], top: -8 },
        ].map((w) => (
          <svg key={w.cls} className={`${w.cls} absolute left-0 h-4 w-[200%]`} style={{ top: w.top }} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden>
            <path d="M0 8 Q 12.5 0 25 8 T 50 8 T 75 8 T 100 8 T 125 8 T 150 8 T 175 8 T 200 8 V16 H0Z" fill={w.c} />
          </svg>
        ))}
        {th.caustics && (
          <>
            <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(100deg,transparent_0_44px,rgb(255_255_255/0.07)_44px_64px)]" />
            {CAUSTICS.map((c) => (
              <span
                key={c.left + c.top}
                className="caustic pointer-events-none absolute h-[3px] rounded-full bg-white/50 blur-[0.5px]"
                style={{ top: c.top, left: c.left, width: c.w, animationDelay: `${c.delay}s` }}
              />
            ))}
          </>
        )}
        {th.fish.map((f) => (
          <Fish key={f.top} {...f} />
        ))}
        {BUBBLES.map((b, i) =>
          glow ? (
            <span
              key={i}
              className="habitat-glow pointer-events-none absolute bottom-0 rounded-full"
              style={{
                left: `${b.left}%`,
                width: b.size - 1,
                height: b.size - 1,
                animationDelay: `${-b.delay}s`,
                background: i % 2 ? "#7CF5E3" : "#C4B5FD",
                boxShadow: `0 0 8px 2px ${i % 2 ? "rgba(124,245,227,0.7)" : "rgba(196,181,253,0.7)"}`,
              }}
            />
          ) : (
            <span
              key={i}
              className="otti-bubble pointer-events-none absolute bottom-0 rounded-full border border-white/80 bg-white/30"
              style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` }}
            />
          ),
        )}
      </motion.div>
      <Seabed habitat={habitat} />
      {children}
      {/* foreground water surface: the pet submerges UNDER this when it dives */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 bottom-0"
        initial={false}
        animate={{ height: `${level}%` }}
        transition={spring}
        style={{ background: th.over }}
      >
        <svg className="animate-wave absolute left-0 -top-[5px] h-3 w-[200%]" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden>
          <path d="M0 6 Q 12.5 0 25 6 T 50 6 T 75 6 T 100 6 T 125 6 T 150 6 T 175 6 T 200 6 V12 H0Z" fill={th.surface} />
        </svg>
        <SurfaceFloats habitat={habitat} />
      </motion.div>
    </>
  );
}

/** Static-size scene card for the shop: the habitat with an optional pet bobbing at its surface. */
export function HabitatPreview({ habitat, height = 92, species }: { habitat: HabitatId; height?: number; species?: CompanionSpecies }) {
  const size = Math.round(height * 0.62);
  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ height }} aria-hidden>
      <TankScene habitat={habitat} level={52}>
        {species && (
          <div className="absolute left-1/2 -translate-x-1/2" style={{ bottom: `calc(52% - ${size * 0.5}px)` }}>
            <div className="otti-float">
              <OttiSvg mood="chill" species={species} size={size} />
            </div>
          </div>
        )}
      </TankScene>
    </div>
  );
}

function MoodFx({ mood }: { mood: OttiDisplayMood }) {
  if (mood === "hydrated")
    return (
      <>
        {[[-60, -30], [58, -48], [-46, 26], [64, 14]].map(([x, y], i) => (
          <motion.span
            key={i}
            className="absolute text-[#C98A1A]"
            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
            animate={{ scale: [0, 1, 0], rotate: [0, 90] }}
            transition={{ duration: 1.8, delay: i * 0.4, repeat: Infinity }}
          >
            <Sparkles size={16} />
          </motion.span>
        ))}
      </>
    );
  if (mood === "zoomies" || mood === "overcaffeinated")
    return (
      <>
        {[[-64, -24], [60, -40], [70, 20]].map(([x, y], i) => (
          <motion.svg
            key={i}
            viewBox="0 0 24 24"
            width="18"
            height="18"
            className="absolute"
            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
            animate={{ opacity: [0, 1, 0], scale: [0.6, 1.2, 0.6] }}
            transition={{ duration: mood === "zoomies" ? 0.7 : 1.1, delay: i * 0.2, repeat: Infinity }}
          >
            <path d="M13 2 L4 14 h7 l-1 8 9-12 h-7 z" fill="#F3CD6B" stroke="#C98A1A" strokeWidth="1" />
          </motion.svg>
        ))}
      </>
    );
  if (mood === "focusing")
    return (
      <>
        {["♪", "♫", "♪"].map((g, i) => (
          <motion.span
            key={i}
            className="absolute font-display text-[13px] font-bold text-[#26684B]"
            style={{ left: `calc(50% + ${[-70, 52, 60][i]}px)`, top: `calc(50% + ${[-20, -44, 10][i]}px)` }}
            animate={{ opacity: [0, 1, 0], y: [0, -16] }}
            transition={{ duration: 2.4, delay: i * 0.8, repeat: Infinity }}
          >
            {g}
          </motion.span>
        ))}
      </>
    );
  if (mood === "resting")
    return (
      <>
        {["z", "Z", "Z"].map((z, i) => (
          <motion.span
            key={i}
            className="absolute font-display font-bold text-[#0B6D7C]"
            style={{ left: "calc(50% + 40px)", top: "calc(50% - 30px)", fontSize: 12 + i * 4 }}
            animate={{ opacity: [0, 1, 0], x: [0, 14 + i * 6], y: [0, -30 - i * 10] }}
            transition={{ duration: 2.6, delay: i * 0.8, repeat: Infinity }}
          >
            {z}
          </motion.span>
        ))}
      </>
    );
  if (mood === "thirsty")
    return (
      <motion.span
        className="absolute text-[15px]"
        style={{ left: "calc(50% + 46px)", top: "calc(50% - 46px)" }}
        animate={{ opacity: [0, 1, 0], y: [4, -6, -10] }}
        transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.6 }}
      >
        💧
      </motion.span>
    );
  return null;
}

type OttiAction = Aquarium3DAction;
/** V11 one-tap behaviours, shared by the tank & the Dream World HUD (labels stay short so 390px phones wrap cleanly). */
export const BEHAVIOR_ACTIONS: Array<{ id: Aquarium3DAction; icon: string; vi: string; en: string }> = [
  { id: "pet", icon: "🤲", vi: "Vuốt ve", en: "Pet" },
  { id: "glide", icon: "🌊", vi: "Lượn sóng", en: "Glide" },
  { id: "backstroke", icon: "🐚", vi: "Bơi ngửa", en: "Float" },
  { id: "shore", icon: "🏖️", vi: "Lên bờ cát", en: "Shore" },
  { id: "dock", icon: "🤸", vi: "Nhảy cầu", en: "Dock jump" },
];
/** V11 companion mates (§8.1) — static fallback when the BFF sends no `pairCatalog`. */
export const PAIR_INFO: Record<CompanionSpecies, { mate: string; cost: number }> = {
  sea_otter: { mate: "Mây", cost: 50 },
  capybara: { mate: "Mít", cost: 55 },
  axolotl: { mate: "Bông", cost: 65 },
  seal: { mate: "Kem", cost: 75 },
  penguin: { mate: "Bi", cost: 85 },
};
const REACTION: Record<"pet" | "wave" | "splash" | "drink", TargetAndTransition> = {
  drink: { rotate: [0, -7, -7, -3, -7, 0], y: [0, -6, -6, -4, -6, 0] },
  pet: { y: [0, -30, 0, -12, 0], scale: [1, 1.1, 0.95, 1.04, 1] },
  wave: { rotate: [0, -12, 10, -12, 10, 0], y: [0, -6, -4, -6, -4, 0] },
  // Dramatic deep dive: tuck nose, plunge well under the surface, then breach.
  splash: { rotate: [0, 30, 12, -18, 0], y: [0, 58, 64, -28, 0], scale: [1, 0.94, 0.94, 1.06, 1] },
};
const ACTION_LINES: Record<Exclude<OttiAction, "pet">, { vi: string[]; en: string[] }> = {
  glide: {
    vi: ["Vèo~ lượn sóng rồi xoay một vòng nè 🌊", "Otti lướt êm như gió biển 💨"],
    en: ["Wheee~ gliding with a barrel roll 🌊", "Otti glides smooth as a sea breeze 💨"],
  },
  backstroke: {
    vi: ["Nằm ngửa thả trôi, gõ vỏ sò cốc cốc 🐚", "Bơi ngửa thư giãn chút nha~ 💛"],
    en: ["Floating belly-up, tap-tap on my clam 🐚", "Time for a lazy backstroke~ 💛"],
  },
  shore: {
    vi: ["Lên bờ cát ngồi hóng gió chút nè 🏖️", "Ngồi trên cát chải râu cho đẹp 😌"],
    en: ["Off to sit on the sandy shore 🏖️", "Sitting on the sand, grooming my whiskers 😌"],
  },
  dock: {
    vi: ["Leo lên cầu gỗ… 1, 2, 3, nhảy! 💦", "Xem Otti nhảy cầu nè! Ùm! 🤸"],
    en: ["Up the wooden dock… 1, 2, 3, jump! 💦", "Watch this dock dive! Splash! 🤸"],
  },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Otti's sunlit cove. Water level follows hydration percent; Otti floats at the surface,
 * watches the pointer, blinks, and sips from a shell cup whenever `justDrankKey` changes.
 * Click/tap (or Enter) to pet her: happy squint, paws up, hearts + ripples.
 */
export function OttiAquarium({
  mood,
  accessory,
  waterPct,
  speech,
  height = 300,
  justDrankKey,
  actions = true,
  species = "sea_otter",
  habitat = "sunlit_cove",
  onExpand,
  paired = false,
}: {
  mood: OttiDisplayMood;
  accessory: AccessoryId;
  waterPct: number;
  speech?: string;
  height?: number;
  /** Increment after each logged drink to play the drinking celebration. */
  justDrankKey?: number;
  /** Show the Pet / Wave / Dive buttons under the tank. */
  actions?: boolean;
  species?: CompanionSpecies;
  habitat?: HabitatId;
  /** Shows a corner button that opens the fullscreen 3D Dream World. */
  onExpand?: () => void;
  /** V11: the companion's mate swims along in the 3D tank. */
  paired?: boolean;
}) {
  const { t, lang } = useLanguage();
  const ottiSize = Math.round(height * 0.44);
  // The surface never rises so high that a bobbing head (or hat) reaches the speech bubble.
  const level = clamp(waterPct * 0.68, 16, Math.min(68, ((height - 86 - ottiSize * 0.5) / height) * 100));
  // Shallow water: sit on the sandy shore instead of hovering over a puddle.
  const shore = waterPct < 20;
  const diving = !shore && mood !== "resting";
  const name = speciesName(species);
  const [poke, setPoke] = useState(0);
  const [act, setAct] = useState<OttiAction | null>(null);
  // the 2D fallback tank only knows three moves
  const act2d = act === "glide" || act === "dock" ? "splash" : act === "pet" ? "pet" : act ? "wave" : null;
  const [pokeLine, setPokeLine] = useState<string | null>(null);
  const [joy, setJoy] = useState(false);
  const [drinking, setDrinking] = useState(false);
  // Real WebGL tank by default; flips to the 2D SVG tank if WebGL can't start or the context is lost.
  const [gl3d, setGl3d] = useState(true);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  const firstKey = useRef(justDrankKey);
  useEffect(() => {
    if (justDrankKey === undefined || justDrankKey === firstKey.current) return;
    setDrinking(true);
    const id = setTimeout(() => setDrinking(false), 2600);
    return () => clearTimeout(id);
  }, [justDrankKey]);

  const lookX = useSpring(0, { stiffness: 140, damping: 16 });
  const lookY = useSpring(0, { stiffness: 140, damping: 16 });
  const ottiRef = useRef<HTMLButtonElement>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    const r = ottiRef.current?.getBoundingClientRect();
    if (!r) return;
    lookX.set(clamp(((e.clientX - (r.left + r.width / 2)) / r.width) * 3, -1.8, 1.8));
    lookY.set(clamp(((e.clientY - (r.top + r.height * 0.35)) / r.height) * 3, -1.4, 1.4));
  };
  const onPointerLeave = () => {
    lookX.set(0);
    lookY.set(shore ? -1.3 : 0);
  };
  // On the shore the pet keeps peeking up, hoping for water.
  useEffect(() => lookY.set(shore ? -1.3 : 0), [shore, lookY]);

  const isVi = lang === "vi";
  const play = (kind: OttiAction) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPoke((n) => n + 1);
    setAct(kind);
    setJoy(kind === "pet");
    const lines = kind === "pet" ? t.otti.pokes : ACTION_LINES[kind][isVi ? "vi" : "en"];
    setPokeLine(lines[Math.floor(Math.random() * lines.length)]);
    later(() => {
      setJoy(false);
      setAct(null);
    }, 1600);
    later(() => setPokeLine(null), 2600);
  };
  const pet = () => play("pet");
  const sipLine = lang === "vi" ? "Ực ực… mát quá! Cảm ơn bạn nha 💧" : "Gulp gulp… so refreshing! Thank you 💧";
  const rawBubble = drinking
    ? sipLine
    : pokeLine ?? (lang === "vi" || mood === "resting" || mood === "thirsty" ? t.otti.moodLine[mood] : speech || t.otti.moodLine[mood]);
  // Lines are written for Otti; let the equipped companion speak as itself.
  const bubble = name === "Otti" ? rawBubble : rawBubble.replace(/Otti/g, name).replace(/rái cá|otter/gi, SPECIES_INFO[species].kind[isVi ? "vi" : "en"].toLowerCase());

  return (
    <div className="w-full">
      <div
        className="relative w-full select-none overflow-hidden rounded-[30px]"
        style={{
          height,
          boxShadow: "inset 0 0 0 1px #CFE3E6, inset 0 2px 0 rgb(255 255 255 / 0.9), 0 2px 10px rgba(45,35,20,0.04), 0 16px 36px -18px rgba(14,138,157,0.35)",
        }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        role="img"
        aria-label={t.otti.tankAria(t.otti.moods[mood], Math.round(waterPct))}
      >
        {gl3d ? (
          <>
            <Aquarium3D
              species={species}
              habitat={habitat}
              accessory={accessory}
              mood={mood}
              waterPct={waterPct}
              action={act ? { kind: act, key: poke } : null}
              drinking={drinking}
              paired={paired}
              onPet={pet}
              onFail={() => setGl3d(false)}
            />
            <button type="button" onClick={pet} aria-label={t.otti.pokeAria} className="sr-only">
              {t.otti.pokeAria}
            </button>
            <span className="pointer-events-none absolute bottom-2.5 left-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#0B6D7C] ring-1 ring-[#CFE3E6]">
              3D · {isVi ? "Kéo xoay" : "Drag to rotate"}
            </span>
            <AnimatePresence>
              {drinking && (
                <motion.span
                  key={`sip3d-${justDrankKey}`}
                  className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#8A5D0B] shadow-sm ring-1 ring-[#E6DEC8]"
                  initial={{ opacity: 0, y: 10, scale: 0.7 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [10, -18, -34, -52], scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.4, times: [0, 0.2, 0.7, 1] }}
                >
                  +5 🐚 <Heart size={11} className="inline text-[#D1495B]" fill="currentColor" />
                </motion.span>
              )}
            </AnimatePresence>
          </>
        ) : (
        <TankScene habitat={habitat} level={level}>
        {/* Otti at the water surface */}
        <motion.button
          ref={ottiRef}
          type="button"
          onClick={pet}
          aria-label={t.otti.pokeAria}
          className="absolute left-1/2 cursor-pointer outline-none focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-[#0E8A9D]"
          style={{ x: "-50%" }}
          initial={false}
          animate={{ bottom: shore ? "3%" : `calc(${level}% - ${ottiSize * 0.52}px)` }}
          transition={{ type: "spring", stiffness: 35, damping: 14 }}
        >
          {/* 11s dive-and-surface cycle (or shore breathing / sleepy float) */}
          <div className={shore ? "otti-shore" : diving ? "otti-dive-swim" : "otti-float"}>
            {diving &&
              [0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="otti-dive-bubble pointer-events-none absolute rounded-full border border-white/90 bg-white/40"
                  style={{ left: `${44 + (i % 3) * 8}%`, top: `${38 + (i % 2) * 10}%`, width: 5 + (i % 3) * 2, height: 5 + (i % 3) * 2, animationDelay: `${i * 0.18}s` }}
                />
              ))}
            <motion.div
              key={`${poke}-${drinking}`}
              animate={drinking ? REACTION.drink : act2d ? REACTION[act2d] : undefined}
              transition={{ duration: drinking ? 2.4 : act2d === "pet" ? 0.9 : act2d === "splash" ? 1.6 : 1.3, ease: "easeInOut" }}
            >
              <OttiSvg
                mood={mood}
                accessory={accessory}
                species={species}
                size={ottiSize}
                look={{ x: lookX, y: lookY }}
                joy={joy}
                waving={act2d === "wave"}
                drinking={drinking}
              />
            </motion.div>
          </div>
          <div className="pointer-events-none absolute inset-0">
            {diving && <span className="otti-breach-ring absolute left-[38%] top-[46%] h-6 w-24 rounded-[50%] border-2 border-white/85" />}
            <MoodFx mood={mood} />
            <AnimatePresence>
              {joy &&
                [0, 1, 2].map((i) => (
                  <motion.span
                    key={`ring-${poke}-${i}`}
                    className="absolute left-1/2 top-[62%] h-10 w-24 -translate-x-1/2 rounded-[50%] border-2 border-white/80"
                    initial={{ opacity: 0.9, scale: 0.3 }}
                    animate={{ opacity: 0, scale: 1.8 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.1, delay: i * 0.22 }}
                  />
                ))}
              {act2d === "splash" &&
                [-3, -2, -1, 1, 2, 3].map((d) => (
                  <motion.span
                    key={`splash-${poke}-${d}`}
                    className="absolute left-1/2 top-[55%] h-2.5 w-2 rounded-full bg-[#9ED8E0] ring-1 ring-white/70"
                    initial={{ opacity: 1, x: 0, y: 0 }}
                    animate={{ opacity: 0, x: d * 22, y: [0, -44 - Math.abs(d) * 8, 14] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.1, delay: 1.05 + Math.abs(d) * 0.04, ease: "easeOut" }}
                  />
                ))}
              {act2d === "splash" &&
                [0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={`sbub-${poke}-${i}`}
                    className="absolute top-[70%] rounded-full border border-white/90 bg-white/30"
                    style={{ left: `${30 + i * 10}%`, width: 6 + (i % 3) * 3, height: 6 + (i % 3) * 3 }}
                    initial={{ opacity: 0.9, y: 0 }}
                    animate={{ opacity: 0, y: -80 - i * 10 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.4, delay: 0.2 + i * 0.08, ease: "easeOut" }}
                  />
                ))}
              {act2d === "pet" &&
                [0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={`${poke}-${i}`}
                    className="absolute left-1/2 top-1/3 text-[#D1495B]"
                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                    animate={{ opacity: 0, x: (i - 2) * 26, y: -70 - (i % 2) * 24, scale: 1.1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2, delay: i * 0.06 }}
                  >
                    <Heart size={16} fill="currentColor" />
                  </motion.span>
                ))}
              {drinking && (
                <motion.span
                  key={`sip-${justDrankKey}`}
                  className="absolute left-1/2 top-[18%] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#8A5D0B] shadow-sm ring-1 ring-[#E6DEC8]"
                  initial={{ opacity: 0, y: 10, scale: 0.7 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [10, -18, -34, -52], scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.4, times: [0, 0.2, 0.7, 1] }}
                >
                  +5 🐚 <Heart size={11} className="inline text-[#D1495B]" fill="currentColor" />
                </motion.span>
              )}
              {drinking &&
                [-3, -2, -1, 1, 2, 3].map((d) => (
                  <motion.span
                    key={`drop-${justDrankKey}-${d}`}
                    className="absolute left-1/2 top-[68%] h-2 w-1.5 rounded-full bg-[#9ED8E0]"
                    initial={{ opacity: 1, x: 0, y: 0 }}
                    animate={{ opacity: 0, x: d * 14, y: [0, -26 - Math.abs(d) * 4, 8] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9, delay: 0.3 + Math.abs(d) * 0.04, ease: "easeOut" }}
                  />
                ))}
            </AnimatePresence>
          </div>
        </motion.button>
        </TankScene>
        )}

        {/* speech bubble + mood pill */}
        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={bubble}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              className="min-w-0 flex-1 rounded-2xl rounded-bl-sm bg-white/95 px-3 py-2 text-[12.5px] font-medium leading-snug text-[#1F2421] shadow-[0_4px_14px_-6px_rgba(45,35,20,0.25)] ring-1 ring-[#E6DEC8]"
              aria-live="polite"
            >
              <span className="line-clamp-2">{bubble}</span>
            </motion.div>
          </AnimatePresence>
          <span className="shrink-0 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-[#0B6D7C] ring-1 ring-[#CFE3E6]">
            {paired ? `${name} & ${PAIR_INFO[species].mate}` : name} · {t.otti.moods[mood]}
          </span>
        </div>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="absolute bottom-2.5 right-3 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#4B4FC9] shadow-sm ring-1 ring-[#D9DBF7] transition hover:bg-white active:scale-95"
            aria-label={isVi ? "Mở Thế giới ảo 3D toàn màn hình" : "Open the fullscreen 3D Dream World"}
          >
            <Maximize2 size={12} /> {isVi ? "Thế giới ảo" : "Dream World"}
          </button>
        )}
      </div>
      {actions && (
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {BEHAVIOR_ACTIONS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => play(b.id)}
              aria-pressed={act === b.id}
              className="flex items-center gap-1 whitespace-nowrap rounded-full bg-teal-soft px-3 py-1.5 text-xs font-bold text-teal-ink ring-1 ring-teal/20 transition hover:bg-teal/15 active:scale-95"
            >
              <span aria-hidden>{b.icon}</span>
              {isVi ? b.vi : b.en}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Shell Wardrobe ---------------- */

const ACCESSORY_ORDER: Array<{ id: AccessoryId; cost: number }> = [
  { id: "none", cost: 0 },
  { id: "sunglasses", cost: 15 },
  { id: "headphones", cost: 25 },
  { id: "bucket_hat", cost: 35 },
  { id: "leaf_crown", cost: 50 },
  { id: "boba_float", cost: 70 },
];

export function ShellWardrobe({
  companion,
  busy,
  guest = false,
  banner = true,
  onAction,
}: {
  companion: CompanionViewModel;
  busy: boolean;
  /** Guests can browse; Unlock/Equip still calls onAction, which opens sign-in. */
  guest?: boolean;
  /** Hide the guest banner when the Cove Shop already shows one. */
  banner?: boolean;
  onAction: (action: "unlock" | "equip", id: AccessoryId) => void;
}) {
  const { t, lang } = useLanguage();
  const items = companion.accessories.length
    ? companion.accessories
    : ACCESSORY_ORDER.map((a) => ({
        id: a.id,
        label: a.id,
        costShells: a.cost,
        unlocked: companion.unlockedAccessories.includes(a.id),
        equipped: companion.equippedAccessory === a.id,
      }));
  const xpPct = (companion.xp / Math.max(1, companion.nextLevelXp)) * 100;
  return (
    <div className="glass rounded-[26px] p-5">
      {guest && banner && (
        <p className="mb-3 flex items-start gap-2 rounded-2xl bg-terra-soft px-3 py-2.5 text-xs font-medium leading-snug text-terra-ink ring-1 ring-terra/25">
          <Lock size={14} className="mt-px shrink-0" />
          {lang === "vi"
            ? "Chế độ Khách: Đăng nhập miễn phí để mua & đeo phụ kiện (giữ nguyên vỏ sò)"
            : "Guest mode: sign in free to unlock & wear accessories (your shells are kept)"}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-ink">{t.otti.wardrobe}</p>
          <p className="text-xs text-ink-2">{t.otti.wardrobeSub}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-full bg-honey-soft px-3 py-1 text-sm font-semibold tabular-nums text-honey-ink">
            <Shell size={15} /> {companion.shells} <span className="text-xs font-normal text-honey-ink">{t.otti.shells}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs">
        <span className="font-semibold text-teal-ink">{t.otti.level(companion.level)}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
          <motion.div className="h-full rounded-full bg-honey" initial={false} animate={{ width: `${xpPct}%` }} />
        </div>
        <span className="tabular-nums text-ink-2">
          {companion.xp}/{companion.nextLevelXp} XP
        </span>
      </div>
      <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-6 sm:overflow-visible">
        {items.map((a) => {
          const name = t.otti.accessories[a.id] ?? a.label;
          const afford = companion.shells >= a.costShells;
          return (
            <div
              key={a.id}
              className={`flex w-28 shrink-0 flex-col items-center rounded-2xl border p-2.5 text-center sm:w-auto ${
                a.equipped ? "border-teal/30 bg-teal-soft" : "border-line bg-sand"
              }`}
            >
              <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-[#EEF7F8] to-[#BFE5EA]">
                <OttiSvg mood="chill" accessory={a.id} species={companion.species} size={62} crop />
              </div>
              <p className="mt-1.5 line-clamp-1 text-[12px] font-medium text-ink">{name}</p>
              {a.equipped ? (
                <span className="mt-1.5 flex items-center gap-1 rounded-lg bg-teal px-2 py-1 text-[11px] font-bold text-white">
                  <Check size={12} /> {t.otti.equipped}
                </span>
              ) : a.unlocked ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction("equip", a.id)}
                  className="mt-1.5 flex items-center gap-1 rounded-lg bg-sand-2 px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-line disabled:opacity-50"
                >
                  {guest && <Lock size={10} />} {t.otti.equip}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || (!afford && !guest)}
                  onClick={() => onAction("unlock", a.id)}
                  title={afford ? undefined : t.otti.notEnough}
                  className="mt-1.5 flex items-center gap-1 rounded-lg bg-honey-soft px-2 py-1 text-[11px] font-semibold text-honey-ink ring-1 ring-honey/30 transition hover:bg-honey/20 disabled:opacity-40"
                >
                  {afford && !guest ? <Shell size={11} /> : <Lock size={11} />} {a.costShells}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-muted">{t.otti.earnHint}</p>
    </div>
  );
}
