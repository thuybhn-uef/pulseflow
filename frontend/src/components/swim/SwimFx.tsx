"use client";

/** One-shot lagoon effects drawn in the pets' SVG (px coordinates): splash burst, ripple ring, hearts, speech bubble. */
import { AnimatePresence, motion } from "framer-motion";

const DROPS = Array.from({ length: 9 }, (_, i) => {
  const a = -Math.PI / 2 + ((i - 4) / 4) * 1.15; // fan upwards
  const v = 34 + ((i * 7) % 3) * 9;
  return { dx: Math.cos(a) * v, dy: Math.sin(a) * v, r: 2.2 + (i % 3) * 0.9 };
});

/** Drink logged: droplets on ballistic arcs + an expanding ring where Otti breaks the surface. */
export function SplashBurst({ x, y, color = "#E6FBF8" }: { x: number; y: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <motion.ellipse
        rx="10"
        ry="3"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        initial={{ scale: 0.4, opacity: 0.95 }}
        animate={{ scale: 4.2, opacity: 0 }}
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
      {DROPS.map((d, i) => (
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
