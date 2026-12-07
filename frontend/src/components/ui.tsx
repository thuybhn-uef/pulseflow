"use client";

import { motion } from "framer-motion";
import { useLanguage, type Lang } from "@/lib/i18n";
import type { CaffeineStatus } from "@/lib/types";

export const ACCENT = { hydra: "#22D3EE", caff: "#F59E0B", eye: "#A78BFA" } as const;

/** Labels live in i18n (`t.caffeine[status]`). */
export const caffeineTone: Record<CaffeineStatus, { color: string }> = {
  optimal: { color: "#34D399" },
  moderate: { color: "#F59E0B" },
  caution: { color: "#F43F5E" },
};

/** EN | VI segmented switch for the top navigation bars. */
export function LangSwitch() {
  const { lang, setLang, t } = useLanguage();
  return (
    <div role="radiogroup" aria-label={t.langLabel} className="relative inline-flex rounded-full bg-white/5 p-0.5 ring-1 ring-white/10">
      {(["en", "vi"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          onClick={() => setLang(l)}
          className={`relative rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${lang === l ? "text-slate-950" : "text-slate-400 hover:text-white"}`}
        >
          {lang === l && <motion.span layoutId="lang-pill" className="absolute inset-0 rounded-full bg-cyan-300" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
          <span className="relative">{l.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
}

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
