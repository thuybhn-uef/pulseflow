"use client";

import { AnimatePresence, MotionConfig, motion, type TargetAndTransition, type Transition } from "framer-motion";
import { Check, Heart, Lock, Shell, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionViewModel, OttiMood } from "@/lib/types";

/** UI-only moods: `resting` while an eye/stretch break runs, `focusing` while a deep-work timer runs. */
export type OttiDisplayMood = OttiMood | "resting" | "focusing";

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

/* ---------------- Accessories (drawn in Otti's 120×120 space) ---------------- */

function Accessory({ id, layer }: { id: AccessoryId; layer: "head" | "body" }) {
  if (layer === "body") {
    if (id !== "boba_float") return null;
    return (
      <g>
        <ellipse cx="60" cy="92" rx="40" ry="11" fill="none" stroke="#F472B6" strokeWidth="9" />
        {[-30, -12, 8, 26].map((dx) => (
          <rect key={dx} x={60 + dx} y="85" width="5" height="14" rx="2" fill="#FDF2F8" opacity="0.9" />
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
          <rect x="41" y="37" width="16" height="10" rx="4" fill="#0F172A" />
          <rect x="63" y="37" width="16" height="10" rx="4" fill="#0F172A" />
          <path d="M57 41 Q60 39 63 41" stroke="#0F172A" strokeWidth="2" fill="none" />
          <path d="M44 39 L49 39" stroke="#7DD3FC" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M66 39 L71 39" stroke="#7DD3FC" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M33 40 Q33 10 60 10 Q87 10 87 40" stroke="#A78BFA" strokeWidth="5" fill="none" strokeLinecap="round" />
          <rect x="27" y="34" width="11" height="17" rx="5" fill="#7C3AED" />
          <rect x="82" y="34" width="11" height="17" rx="5" fill="#7C3AED" />
          <circle cx="32.5" cy="42.5" r="2.4" fill="#22D3EE" />
          <circle cx="87.5" cy="42.5" r="2.4" fill="#22D3EE" />
        </g>
      );
    case "bucket_hat":
      return (
        <g>
          <ellipse cx="60" cy="26" rx="33" ry="7" fill="#FBBF24" />
          <path d="M40 26 Q42 6 60 6 Q78 6 80 26 Z" fill="#FCD34D" />
          <path d="M41 21 Q60 25 79 21" stroke="#0EA5E9" strokeWidth="3" fill="none" />
          <circle cx="52" cy="13" r="1.6" fill="#F97316" />
          <circle cx="66" cy="12" r="1.6" fill="#F97316" />
        </g>
      );
    case "leaf_crown":
      return (
        <g>
          {[-28, -14, 14, 28].map((a) => (
            <ellipse key={a} cx="60" cy="10" rx="5" ry="10" fill={a % 28 === 0 ? "#22C55E" : "#4ADE80"} transform={`rotate(${a} 60 30)`} />
          ))}
          <g transform="translate(60 14)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-4.5" rx="3" ry="5" fill="#F9A8D4" transform={`rotate(${a})`} />
            ))}
            <circle r="2.6" fill="#FDE047" />
          </g>
        </g>
      );
    default:
      return null;
  }
}

/* ---------------- Otti herself ---------------- */

function Eyes({ mood }: { mood: OttiDisplayMood }) {
  if (mood === "resting")
    return (
      <g>
        {/* seashell eye mask */}
        <path d="M40 44 Q60 36 80 44" stroke="#FDA4AF" strokeWidth="1.6" fill="none" />
        {[50, 70].map((x) => (
          <g key={x} transform={`translate(${x} 43)`}>
            <path d="M-8 2 Q0 -10 8 2 Z" fill="#FBCFE8" stroke="#F472B6" strokeWidth="1" />
            {[-5, -2.5, 0, 2.5, 5].map((dx) => (
              <line key={dx} x1="0" y1="2" x2={dx} y2="-5" stroke="#F472B6" strokeWidth="0.7" />
            ))}
          </g>
        ))}
      </g>
    );
  if (mood === "focusing")
    return (
      <g stroke={INK} strokeLinecap="round" fill="none">
        {/* determined brows + calm, narrowed eyes */}
        <path d="M45 35.5 L55 37.5 M75 35.5 L65 37.5" strokeWidth="2" />
        <path d="M47 43 Q51 45 55 43" strokeWidth="2.6" />
        <path d="M65 43 Q69 45 73 43" strokeWidth="2.6" />
      </g>
    );
  if (mood === "hydrated")
    return (
      <g stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M47 43 Q51 38 55 43" />
        <path d="M65 43 Q69 38 73 43" />
      </g>
    );
  const wide = mood === "overcaffeinated" || mood === "zoomies";
  return (
    <g>
      {mood === "overcaffeinated" && (
        <g stroke="#7C3AED" strokeOpacity="0.55" strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M46 47.5 Q51 50.5 56 47.5" />
          <path d="M64 47.5 Q69 50.5 74 47.5" />
        </g>
      )}
      <motion.g style={fill} animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, times: [0, 0.92, 0.96, 1], repeat: Infinity }}>
        {[51, 69].map((x) => (
          <g key={x}>
            {wide && <circle cx={x} cy="42" r="5" fill="#fff" />}
            <circle cx={x} cy="42" r={wide ? 2.6 : 3.3} fill={INK} />
            <circle cx={x + 1} cy="41" r="1" fill="#fff" />
          </g>
        ))}
      </motion.g>
    </g>
  );
}

function Mug() {
  return (
    <g>
      <rect x="49" y="70" width="22" height="20" rx="4" fill="#F8FAFC" />
      <path d="M71 74 q8 0 8 6 q0 6 -8 6" stroke="#F8FAFC" strokeWidth="3" fill="none" />
      <rect x="49" y="70" width="22" height="5" rx="2" fill="#78350F" />
      <path d="M55 80 l3 0 m3 0 l3 0" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
      <motion.path
        d="M56 66 q-3 -4 0 -8 M64 66 q-3 -4 0 -8"
        stroke="#CBD5E1"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
        animate={{ opacity: [0.2, 0.8, 0.2], y: [0, -2, 0] }}
        transition={{ duration: 1.6, repeat: Infinity }}
      />
    </g>
  );
}

/** Pure SVG Otti. Animations are keyed off `mood`; caller controls size. */
export function OttiSvg({
  mood,
  accessory = "none",
  size = 120,
  crop = false,
  className,
}: {
  mood: OttiDisplayMood;
  accessory?: AccessoryId;
  size?: number;
  /** Head-and-shoulders crop for tiny avatars. */
  crop?: boolean;
  className?: string;
}) {
  const motionByMood: Record<OttiDisplayMood, { animate: TargetAndTransition; transition: Transition }> = {
    chill: { animate: { y: [0, -3, 0], rotate: [-2, 2, -2] }, transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
    hydrated: { animate: { y: [0, -6, 0], rotate: [-6, 6, -6] }, transition: { duration: 1.6, repeat: Infinity, ease: "easeInOut" } },
    zoomies: { animate: { y: [0, -12, 0], scaleY: [1, 0.92, 1] }, transition: { duration: 0.5, repeat: Infinity, ease: "easeOut" } },
    overcaffeinated: { animate: { x: [-1.2, 1.2, -1.2] }, transition: { duration: 0.12, repeat: Infinity } },
    focusing: { animate: { y: [0, -1.5, 0], rotate: [0, 1.5, 0] }, transition: { duration: 0.9, repeat: Infinity, ease: "easeInOut" } },
    resting: { animate: { y: [0, -2, 0], rotate: -78 }, transition: { y: { duration: 5, repeat: Infinity, ease: "easeInOut" }, rotate: { type: "spring", stiffness: 60 } } },
  };
  const m = motionByMood[mood];
  const holdingMug = mood === "overcaffeinated";
  // Focus mode always wears the dev headphones; body accessories (boba float) stay.
  const headAccessory = mood === "focusing" ? "headphones" : accessory;
  return (
    <svg viewBox={crop ? "18 4 84 84" : "0 0 120 120"} width={size} height={size} className={className} aria-hidden overflow="visible">
      <motion.g style={{ ...fill, transformOrigin: "50% 60%" }} animate={m.animate} transition={m.transition}>
        {/* tail */}
        <ellipse cx="88" cy="100" rx="16" ry="6" fill={FUR_DARK} transform="rotate(-25 88 100)" />
        {/* body */}
        <ellipse cx="60" cy="80" rx="30" ry="31" fill={FUR} />
        <ellipse cx="60" cy="84" rx="20" ry="22" fill="#C99A72" />
        {/* ears */}
        {[38, 82].map((x) => (
          <g key={x}>
            <circle cx={x} cy="24" r="6.5" fill={FUR} />
            <circle cx={x} cy="24.5" r="3.2" fill="#E8B4A0" />
          </g>
        ))}
        {/* head */}
        <circle cx="60" cy="42" r="26" fill={FUR} />
        <ellipse cx="60" cy="49" rx="20" ry="15" fill={CREAM} />
        <ellipse cx="60" cy="31" rx="10" ry="5" fill="#9C6B4A" opacity="0.5" />
        <Eyes mood={mood} />
        {/* cheeks */}
        <ellipse cx="44" cy="52" rx="4.5" ry="2.8" fill="#FB7185" opacity={mood === "hydrated" ? 0.6 : 0.35} />
        <ellipse cx="76" cy="52" rx="4.5" ry="2.8" fill="#FB7185" opacity={mood === "hydrated" ? 0.6 : 0.35} />
        {/* nose + mouth */}
        <ellipse cx="60" cy="49" rx="4.6" ry="3.2" fill={INK} />
        <ellipse cx="58.8" cy="48" rx="1.3" ry="0.8" fill="#fff" opacity="0.6" />
        {mood === "overcaffeinated" ? (
          <path d="M55 56 q2.5 -2 5 0 q2.5 2 5 0" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        ) : mood === "zoomies" || mood === "hydrated" ? (
          <path d="M55 54 Q60 61 65 54 Z" fill="#9F1239" stroke={INK} strokeWidth="1" />
        ) : (
          <path d="M56 54 Q58 56.5 60 54 Q62 56.5 64 54" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
        )}
        {/* whiskers */}
        <g stroke="#FFF7ED" strokeWidth="0.9" opacity="0.85" strokeLinecap="round">
          <path d="M42 50 L32 48 M42 53 L32 54" />
          <path d="M78 50 L88 48 M78 53 L88 54" />
        </g>
        {holdingMug && <Mug />}
        {/* paws */}
        <ellipse cx={holdingMug ? 47 : 49} cy={holdingMug ? 80 : 70} rx="6" ry="5" fill={FUR_DARK} />
        <ellipse cx={holdingMug ? 73 : 71} cy={holdingMug ? 80 : 70} rx="6" ry="5" fill={FUR_DARK} />
        <Accessory id={headAccessory} layer="head" />
        <Accessory id={accessory} layer="body" />
        {mood === "overcaffeinated" && <path d="M85 30 q3 5 0 8 q-3 -3 0 -8Z" fill="#7DD3FC" />}
      </motion.g>
    </svg>
  );
}

/** Tiny round avatar for the Dynamic Island, Lock Screen and widget. */
export function OttiAvatar({ mood, accessory, size = 24, ring }: { mood: OttiDisplayMood; accessory: AccessoryId; size?: number; ring?: string }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-b from-cyan-300/30 to-cyan-700/40"
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 1.5px ${ring}` : undefined }}
    >
      <MotionConfig reducedMotion="user">
        <OttiSvg mood={mood} accessory={accessory} size={size * 1.15} crop />
      </MotionConfig>
    </span>
  );
}

/* ---------------- Aquarium ---------------- */

const BUBBLES = Array.from({ length: 12 }, (_, i) => ({ left: (i * 37) % 95, size: 4 + ((i * 7) % 9), delay: (i * 0.73) % 6, dur: 5 + ((i * 3) % 5) }));

function MoodFx({ mood }: { mood: OttiDisplayMood }) {
  if (mood === "hydrated")
    return (
      <>
        {[[-60, -30], [58, -48], [-46, 26], [64, 14]].map(([x, y], i) => (
          <motion.span
            key={i}
            className="absolute text-cyan-100"
            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
            animate={{ scale: [0, 1, 0], rotate: [0, 90] }}
            transition={{ duration: 1.8, delay: i * 0.4, repeat: Infinity }}
          >
            <Sparkles size={16} />
          </motion.span>
        ))}
      </>
    );
  if (mood === "zoomies")
    return (
      <>
        {[[-64, -24], [60, -40], [70, 20]].map(([x, y], i) => (
          <motion.svg
            key={i}
            viewBox="0 0 24 24"
            width="20"
            height="20"
            className="absolute"
            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
            animate={{ opacity: [0, 1, 0], scale: [0.6, 1.2, 0.6] }}
            transition={{ duration: 0.7, delay: i * 0.2, repeat: Infinity }}
          >
            <path d="M13 2 L4 14 h7 l-1 8 9-12 h-7 z" fill="#FBBF24" stroke="#F59E0B" strokeWidth="1" />
          </motion.svg>
        ))}
      </>
    );
  if (mood === "focusing")
    return (
      <>
        <motion.span
          className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgb(167 139 250 / 0.35), rgb(34 211 238 / 0.12) 55%, transparent 70%)" }}
          animate={{ opacity: [0.5, 1, 0.5], scale: [0.92, 1.05, 0.92] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        />
        {["</>", "{ }", "♪"].map((g, i) => (
          <motion.span
            key={g}
            className="absolute font-mono text-[11px] font-bold text-violet-200"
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
            className="absolute font-display font-bold text-violet-200"
            style={{ left: "calc(50% + 40px)", top: "calc(50% - 30px)", fontSize: 12 + i * 4 }}
            animate={{ opacity: [0, 1, 0], x: [0, 14 + i * 6], y: [0, -30 - i * 10] }}
            transition={{ duration: 2.6, delay: i * 0.8, repeat: Infinity }}
          >
            {z}
          </motion.span>
        ))}
      </>
    );
  return null;
}

/**
 * Otti's glass tank. Water level follows hydration percent; Otti floats at the surface.
 * Click/tap (or Enter) to pet her: hearts + a playful line.
 */
export function OttiAquarium({
  mood,
  accessory,
  waterPct,
  speech,
  height = 300,
}: {
  mood: OttiDisplayMood;
  accessory: AccessoryId;
  waterPct: number;
  speech?: string;
  height?: number;
}) {
  const { t, lang } = useLanguage();
  const level = Math.max(16, Math.min(68, waterPct * 0.68));
  const [poke, setPoke] = useState(0);
  const [pokeLine, setPokeLine] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const pet = () => {
    setPoke((n) => n + 1);
    setPokeLine(t.otti.pokes[Math.floor(Math.random() * t.otti.pokes.length)]);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setPokeLine(null), 2600);
  };
  const bubble = pokeLine ?? (lang === "vi" ? t.otti.moodLine[mood] : mood === "resting" ? t.otti.moodLine.resting : speech || t.otti.moodLine[mood]);
  const ottiSize = Math.round(height * 0.46);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative w-full overflow-hidden rounded-[30px] ring-1 ring-cyan-200/20"
        style={{
          height,
          background: "linear-gradient(180deg, rgb(186 230 253 / 0.10) 0%, rgb(14 116 144 / 0.10) 100%)",
          boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.25), inset 0 0 60px rgb(34 211 238 / 0.08), 0 30px 80px -30px rgb(34 211 238 / 0.45)",
        }}
        role="img"
        aria-label={t.otti.tankAria(t.otti.moods[mood], Math.round(waterPct))}
      >
        {/* glass glare */}
        <div className="pointer-events-none absolute -left-10 top-0 h-full w-24 rotate-12 bg-gradient-to-r from-white/0 via-white/10 to-white/0" />

        {/* water */}
        <motion.div
          className="absolute inset-x-0 bottom-0"
          initial={false}
          animate={{ height: `${level}%` }}
          transition={{ type: "spring", stiffness: 35, damping: 14 }}
          style={{ background: "linear-gradient(180deg, rgb(34 211 238 / 0.55) 0%, rgb(8 145 178 / 0.55) 45%, rgb(12 74 110 / 0.75) 100%)" }}
        >
          {[
            { cls: "animate-wave-slow", c: "rgb(103 232 249 / 0.35)", top: -12 },
            { cls: "animate-wave", c: "rgb(34 211 238 / 0.6)", top: -8 },
          ].map((w) => (
            <svg key={w.cls} className={`${w.cls} absolute left-0 h-4 w-[200%]`} style={{ top: w.top }} viewBox="0 0 200 16" preserveAspectRatio="none">
              <path d="M0 8 Q 12.5 0 25 8 T 50 8 T 75 8 T 100 8 T 125 8 T 150 8 T 175 8 T 200 8 V16 H0Z" fill={w.c} />
            </svg>
          ))}
          {/* bubbles */}
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              className="otti-bubble absolute bottom-0 rounded-full border border-white/50 bg-white/15"
              style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s` }}
            />
          ))}
          {/* light rays */}
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(100deg,transparent_0_40px,rgb(255_255_255/0.04)_40px_60px)]" />
        </motion.div>

        {/* seabed */}
        <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-amber-900/50 to-transparent" />
        {[8, 18, 84, 92].map((x, i) => (
          <motion.span
            key={x}
            className="absolute bottom-2 w-2 origin-bottom rounded-full bg-gradient-to-t from-emerald-700 to-emerald-400"
            style={{ left: `${x}%`, height: 26 + (i % 2) * 18 }}
            animate={{ rotate: [-8, 8, -8] }}
            transition={{ duration: 3 + i, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
        {[22, 70, 78].map((x) => (
          <span key={x} className="absolute bottom-1.5 h-2.5 w-4 rounded-full bg-slate-400/40" style={{ left: `${x}%` }} />
        ))}

        {/* Otti at the water surface */}
        <motion.button
          type="button"
          onClick={pet}
          aria-label={t.otti.pokeAria}
          className="absolute left-1/2 cursor-pointer outline-none focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-cyan-200"
          style={{ x: "-50%" }}
          initial={false}
          animate={{ bottom: `calc(${level}% - ${ottiSize * 0.55}px)` }}
          transition={{ type: "spring", stiffness: 35, damping: 14 }}
        >
          <motion.div key={poke} animate={poke ? { scale: [1, 1.15, 0.92, 1], rotate: [0, -8, 8, 0] } : undefined} transition={{ duration: 0.5 }}>
            <OttiSvg mood={mood} accessory={accessory} size={ottiSize} />
          </motion.div>
          <div className="pointer-events-none absolute inset-0">
            <MoodFx mood={mood} />
            <AnimatePresence>
              {poke > 0 &&
                pokeLine &&
                [0, 1, 2, 3, 4].map((i) => (
                  <motion.span
                    key={`${poke}-${i}`}
                    className="absolute left-1/2 top-1/3 text-rose-400"
                    initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                    animate={{ opacity: 0, x: (i - 2) * 26, y: -70 - (i % 2) * 24, scale: 1.1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2, delay: i * 0.06 }}
                  >
                    <Heart size={16} fill="currentColor" />
                  </motion.span>
                ))}
            </AnimatePresence>
          </div>
        </motion.button>

        {/* speech bubble + mood pill */}
        <div className="pointer-events-none absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={bubble}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              className="min-w-0 flex-1 rounded-2xl rounded-bl-sm bg-white/90 px-3 py-2 text-[12.5px] font-medium leading-snug text-slate-900 shadow-lg"
              aria-live="polite"
            >
              {bubble}
            </motion.div>
          </AnimatePresence>
          <span className="shrink-0 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 backdrop-blur">
            {t.otti.moods[mood]}
          </span>
        </div>
      </div>
    </MotionConfig>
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
  onAction,
}: {
  companion: CompanionViewModel;
  busy: boolean;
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-white">{t.otti.wardrobe}</p>
          <p className="text-xs text-slate-400">{t.otti.wardrobeSub}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-full bg-pink-400/10 px-3 py-1 text-sm font-semibold tabular-nums text-pink-200">
            <Shell size={15} /> {companion.shells} <span className="text-xs font-normal text-pink-200/70">{t.otti.shells}</span>
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs">
        <span className="font-semibold text-cyan-200">{t.otti.level(companion.level)}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-pink-300" initial={false} animate={{ width: `${xpPct}%` }} />
        </div>
        <span className="tabular-nums text-slate-400">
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
                a.equipped ? "border-cyan-300/60 bg-cyan-300/10" : "border-white/5 bg-white/[0.03]"
              }`}
            >
              <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-cyan-300/15 to-cyan-700/25">
                <OttiSvg mood="chill" accessory={a.id} size={62} crop />
              </div>
              <p className="mt-1.5 line-clamp-1 text-[12px] font-medium text-white">{name}</p>
              {a.equipped ? (
                <span className="mt-1.5 flex items-center gap-1 rounded-lg bg-cyan-300 px-2 py-1 text-[11px] font-bold text-slate-950">
                  <Check size={12} /> {t.otti.equipped}
                </span>
              ) : a.unlocked ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction("equip", a.id)}
                  className="mt-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                >
                  {t.otti.equip}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !afford}
                  onClick={() => onAction("unlock", a.id)}
                  title={afford ? undefined : t.otti.notEnough}
                  className="mt-1.5 flex items-center gap-1 rounded-lg bg-pink-400/20 px-2 py-1 text-[11px] font-semibold text-pink-100 transition hover:bg-pink-400/30 disabled:opacity-40"
                >
                  {afford ? <Shell size={11} /> : <Lock size={11} />} {a.costShells}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{t.otti.earnHint}</p>
    </div>
  );
}
