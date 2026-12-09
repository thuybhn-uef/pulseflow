"use client";

/** OttiAquarium: 3D tank (2D fallback) with the 5 one-tap behaviour pills. */
import { AnimatePresence, motion, useSpring, type TargetAndTransition } from "framer-motion";
import { Heart, Maximize2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pet as petSfx } from "@/lib/audio";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import Aquarium3D, { type Aquarium3DAction } from "../aquarium3d";
import { BEHAVIOR_ACTIONS, PAIR_INFO, SPECIES_INFO, speciesName, type OttiDisplayMood } from "./catalog";
import { OttiSvg } from "./PetSvg";
import { TankScene } from "./Tank";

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
  soundEnabled = false,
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
  /** settings.soundEnabled: play the gentle pet SFX when petting (same as the Dream World). */
  soundEnabled?: boolean;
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
  const pet = () => {
    play("pet");
    if (soundEnabled) petSfx();
  };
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
