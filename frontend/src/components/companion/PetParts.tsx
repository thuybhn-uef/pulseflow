"use client";

/** SVG building blocks for the 2D pets: palette, tails, ears, faces, accessories, eyes, cups. */
import { motion, type MotionValue } from "framer-motion";
import type { AccessoryId, CompanionSpecies } from "@/lib/types";
import type { OttiDisplayMood } from "./catalog";

const FUR = "#8A5A3B";
const FUR_DARK = "#6B4329";
const CREAM = "#F4E2C6";
export const INK = "#2B1A10";
export const fill = { transformBox: "fill-box", transformOrigin: "center" } as const;

type Look = { fur: string; dark: string; belly: string; muzzle: string; whisker?: string; flipper?: boolean };
export const LOOKS: Record<CompanionSpecies, Look> = {
  sea_otter: { fur: FUR, dark: FUR_DARK, belly: "#C99A72", muzzle: CREAM, whisker: "#FFF7ED" },
  capybara: { fur: "#B9824F", dark: "#8E5E35", belly: "#CFA06E", muzzle: "#A06C40" },
  axolotl: { fur: "#F7B8C8", dark: "#EC8FA8", belly: "#FCD9E2", muzzle: "#FCD9E2" },
  seal: { fur: "#F1EDE4", dark: "#B9BEC6", belly: "#FFFFFF", muzzle: "#FFFFFF", whisker: "#9AA1AA", flipper: true },
  penguin: { fur: "#2F3A52", dark: "#222B3F", belly: "#FBFBF8", muzzle: "#FBFBF8", flipper: true },
};

/** Tangerine / yuzu with a leaf, centred on (x, y). */
export function Citrus({ x, y, r = 7 }: { x: number; y: number; r?: number }) {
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

export function SpeciesTail({ species, L }: { species: CompanionSpecies; L: Look }) {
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
export function SpeciesBackHead({ species, L }: { species: CompanionSpecies; L: Look }) {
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
export function SpeciesFace({ species, L }: { species: CompanionSpecies; L: Look }) {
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

export function Accessory({ id, layer }: { id: AccessoryId; layer: "head" | "body" }) {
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

export function Eyes({ mood, look, joy, big = false }: { mood: OttiDisplayMood; look?: OttiLook; joy: boolean; big?: boolean }) {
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

export function Mug() {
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
export function SipCup() {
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
