"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useLanguage, type Lang } from "@/lib/i18n";
import type { CaffeineStatus } from "@/lib/types";

export const ACCENT = { hydra: "#0E8A9D", caff: "#D96B38", eye: "#2E7D5B" } as const;

/** Labels live in i18n (`t.caffeine[status]`). */
export const caffeineTone: Record<CaffeineStatus, { color: string }> = {
  optimal: { color: "#2E7D5B" },
  moderate: { color: "#D96B38" },
  caution: { color: "#D1495B" },
};

/** EN | VI segmented switch for the top navigation bars. */
export function LangSwitch() {
  const { lang, setLang, t } = useLanguage();
  return (
    <div role="radiogroup" aria-label={t.langLabel} className="relative inline-flex rounded-full bg-sand p-0.5 ring-1 ring-line">
      {(["en", "vi"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          onClick={() => setLang(l)}
          className={`relative rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${lang === l ? "text-white" : "text-ink-2 hover:text-ink"}`}
        >
          {lang === l && <motion.span layoutId="lang-pill" className="absolute inset-0 rounded-full bg-teal" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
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
  track = "var(--color-sand-2)",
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={stroke} />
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
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-teal-ink">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h2>
      {sub && <p className="mt-4 text-base text-ink-2">{sub}</p>}
    </div>
  );
}

export function fmtMl(n: number) {
  return n.toLocaleString("en-US");
}

/** Discreet /privacy · /terms links (settings drawer + landing footer). */
export function LegalLinks({ className = "justify-center text-[11px]" }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <nav className={`flex flex-wrap gap-x-3 gap-y-1 text-muted ${className}`}>
      <Link href="/privacy" className="underline-offset-2 hover:text-ink hover:underline">{t.footer.privacy}</Link>
      <span aria-hidden>·</span>
      <Link href="/terms" className="underline-offset-2 hover:text-ink hover:underline">{t.footer.terms}</Link>
    </nav>
  );
}
