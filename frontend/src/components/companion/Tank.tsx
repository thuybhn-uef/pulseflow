"use client";

/** 2D tank scenery for the 5 habitats: backdrop, fish, kelp, seabed, surface floats, TankScene. */
import { motion } from "framer-motion";
import type { HabitatId } from "@/lib/types";
import { Citrus } from "./PetParts";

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

export const HABITAT_THEME: Record<HabitatId, HabitatTheme> = {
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
export function Backdrop({ habitat }: { habitat: HabitatId }) {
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

export function Seabed({ habitat }: { habitat: HabitatId }) {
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
export function SurfaceFloats({ habitat }: { habitat: HabitatId }) {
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

/** Life inside the water body: caustic light, fish and rising bubbles (glowing motes in the aurora lagoon). */
export function WaterLife({ habitat }: { habitat: HabitatId }) {
  const th = HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove;
  const glow = habitat === "aurora_lagoon";
  return (
    <>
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
    </>
  );
}

/**
 * The whole tank minus the pet: sky, water body, wildlife, seabed, then `children`
 * (the pet) and finally a translucent foreground water layer drawn OVER the pet.
 */
export function TankScene({ habitat, level, children }: { habitat: HabitatId; level: number; children?: React.ReactNode }) {
  const th = HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove;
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
        <WaterLife habitat={habitat} />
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
