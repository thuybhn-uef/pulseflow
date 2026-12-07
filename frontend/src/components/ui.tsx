"use client";

import { motion } from "framer-motion";
import type { CaffeineStatus } from "@/lib/types";

export const ACCENT = { hydra: "#22D3EE", caff: "#F59E0B", eye: "#A78BFA" } as const;

export const caffeineTone: Record<CaffeineStatus, { color: string; label: string }> = {
  optimal: { color: "#34D399", label: "Sleep-safe" },
  moderate: { color: "#F59E0B", label: "Moderate" },
  caution: { color: "#F43F5E", label: "Caution" },
};

export function Ring({
  value,
  size = 36,
  stroke = 4,
  color = ACCENT.hydra,
  track = "rgb(255 255 255 / 0.12)",
  children,
}: {
  value: number; // 0..1
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: "spring", stiffness: 80, damping: 18 }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

export function SectionTitle({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300/80">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
      {sub && <p className="mt-4 text-base text-slate-400">{sub}</p>}
    </div>
  );
}

export function fmtMl(n: number) {
  return n.toLocaleString("en-US");
}
