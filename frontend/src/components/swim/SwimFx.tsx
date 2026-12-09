"use client";

/** One-shot lagoon effects drawn in the pets' SVG (px coordinates): splash burst, ripple ring, hearts, speech bubble. */
import { AnimatePresence, motion } from "framer-motion";

const drops = (n: number, boost: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + ((i - (n - 1) / 2) / ((n - 1) / 2)) * 1.15; // fan upwards
    const v = (34 + ((i * 7) % 3) * 9) * boost;
    return { dx: Math.cos(a) * v, dy: Math.sin(a) * v, r: (2.2 + (i % 3) * 0.9) * Math.sqrt(boost) };
  });
const DROPS = drops(9, 1);
const BIG_DROPS = drops(12, 1.45);

/** Droplets on ballistic arcs + expanding rings where the pet breaks the surface (`big`: 12-drop dock-leap burst). */
export function SplashBurst({ x, y, big = false, color = "#E6FBF8" }: { x: number; y: number; big?: boolean; color?: string }) {
  const fan = big ? BIG_DROPS : DROPS;
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <motion.ellipse
        rx="10"
        ry="3"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        initial={{ scale: 0.4, opacity: 0.95 }}
        animate={{ scale: big ? 6.5 : 4.2, opacity: 0 }}
        transition={{ duration: 0.9, ease: "easeOut" }}
      />
      <motion.ellipse
        rx="10"
        ry="3"
        fill="none"
        stroke="#fff"
        strokeWidth="1.4"
        initial={{ scale: 0.2, opacity: 0.8 }}
        animate={{ scale: 2.8, opacity: 0 }}
        transition={{ duration: 0.9, delay: 0.18, ease: "easeOut" }}
      />
      {fan.map((d, i) => (
        <motion.circle
          key={i}
          r={d.r}
          fill={color}
          stroke="#fff"
          strokeWidth="0.6"
          initial={{ x: 0, y: 0, opacity: 1 }}
          animate={{ x: [0, d.dx * 0.6, d.dx], y: [0, d.dy, d.dy + 46], opacity: [1, 1, 0] }}
          transition={{ duration: 0.75, ease: "easeOut", times: [0, 0.45, 1] }}
        />
      ))}
    </g>
  );
}

/** Petted: two blush hearts float up from Otti. */
export function Hearts({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      {[-14, 12].map((dx, i) => (
        <motion.path
          key={dx}
          d="M0 3 C-6 -3 -6 -9 0 -6 C6 -9 6 -3 0 3Z"
          fill={i ? "#F9A8B8" : "#F472B6"}
          initial={{ x: dx, y: -18, scale: 0.4, opacity: 0 }}
          animate={{ x: dx * 1.4, y: -62, scale: 1.3, opacity: [0, 1, 0] }}
          transition={{ duration: 1.3, delay: i * 0.15, ease: "easeOut" }}
        />
      ))}
    </g>
  );
}

/** Speech bubble anchored above the pet (the engine moves the parent <g>, which never flips). */
export function SpeechBubble({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.g key={text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} pointerEvents="none">
          <foreignObject x="-90" y="-34" width="180" height="34" overflow="visible">
            <div className="flex justify-center">
              <span className="whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#1F2A33] shadow-sm ring-1 ring-black/5">{text}</span>
            </div>
          </foreignObject>
        </motion.g>
      )}
    </AnimatePresence>
  );
}
