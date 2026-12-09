"use client";

/**
 * Step 3 Feature Section 1: Real hydration multipliers + bedtime caffeine estimator + honest safety guardrails.
 */
import { motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { LANDING_COPY } from "@/lib/i18n/landing";
import type { DrinkCatalogItem, DrinkType } from "@/lib/types";
import { OttiAvatar, type OttiDisplayMood } from "../otti";

const HALF_LIVES = [3.5, 5, 7] as const;
const fmtHour = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;

export function HydrationMath({ catalog }: { catalog: DrinkCatalogItem[] }) {
  const { lang, drink } = useLanguage();
  const c = LANDING_COPY[lang].math;

  const caffeinated = catalog
    .filter((d) => d.defaultCaffeineMg > 0)
    .sort((a, b) => (a.region === b.region ? 0 : (a.region === "vn") === (lang === "vi") ? -1 : 1));
  const [type, setType] = useState<DrinkType>("ca_phe_sua_da");
  const [cups, setCups] = useState(1);
  const [drinkAt, setDrinkAt] = useState(15);
  const [bed, setBed] = useState(23);

  const selected = caffeinated.find((x) => x.type === type) ?? caffeinated[0];
  const mg0 = (selected?.defaultCaffeineMg ?? 150) * cups;
  const dt = Math.max(0, bed - drinkAt);
  const [lo, mid, hi] = HALF_LIVES.map((h) => Math.round(mg0 * 0.5 ** (dt / h)));
  const verdict = mid <= 30 ? "ok" : mid <= 50 ? "mid" : "high";
  const mood: OttiDisplayMood = verdict === "ok" ? "hydrated" : verdict === "mid" ? "zoomies" : "overcaffeinated";
  const accent = verdict === "ok" ? "#2E7D5B" : verdict === "mid" ? "#D96B38" : "#D1495B";
  const scale = Math.max(100, hi * 1.2);
  const barPct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;

  const featuredDrinks = catalog.slice(0, 7);

  return (
    <section id="math" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-ink">{c.eyebrow}</p>
        <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">{c.h2}</h2>
        <p className="mt-3 text-base leading-relaxed text-ink-2">{c.lead}</p>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-12">
        {/* Left: Real hydration factor bars + transparent safety box */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="rounded-[28px] border border-black/5 bg-white/85 p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-ink">{c.factorTitle}</h3>
            <p className="mt-1 text-xs text-ink-2">{c.factorNote}</p>
            <div className="mt-5 space-y-2.5">
              {featuredDrinks.map((d, i) => (
                <div key={d.type} className="flex items-center gap-3 text-xs sm:text-sm">
                  <span className="w-36 shrink-0 truncate font-medium text-ink">{drink(d.type, d.label)}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sand">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: d.accentColor }}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(d.hydrationFactor / 1.08) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.05, duration: 0.6 }}
                    />
                  </div>
                  <span className="w-11 text-right font-mono text-xs font-semibold tabular-nums text-ink-2">
                    x{d.hydrationFactor.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-amber-500/20 bg-amber-50/75 p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-800">
                <ShieldAlert size={18} />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-amber-950">{c.safetyTitle}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-900/85">{c.safetyBody}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {c.safetyPills.map((p) => (
                <div key={p.k} className="rounded-2xl bg-white/80 px-3.5 py-2.5 text-xs">
                  <p className="font-bold text-amber-950">{p.k}</p>
                  <p className="mt-0.5 text-amber-900/80">{p.v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Interactive Bedtime Caffeine Estimator */}
        <div className="rounded-[28px] border border-black/5 bg-white/85 p-6 shadow-sm lg:col-span-7 sm:p-7">
          <h3 className="font-display text-xl font-bold text-ink">{c.caffTitle}</h3>
          <p className="mt-1 text-sm text-ink-2">{c.caffSub}</p>

          <div className="mt-5 grid gap-6 md:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-2">{c.drinkLabel}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {caffeinated.map((x) => (
                    <button
                      key={x.type}
                      type="button"
                      onClick={() => setType(x.type)}
                      className={`rounded-full px-3 py-1.5 text-xs transition ${
                        x.type === selected?.type ? "font-semibold text-white shadow-sm" : "bg-sand text-ink-2 hover:bg-sand-2"
                      }`}
                      style={x.type === selected?.type ? { background: x.accentColor } : undefined}
                    >
                      {drink(x.type, x.label)} · {x.defaultCaffeineMg}mg
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-2">{c.cupsLabel}</p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCups(n)}
                      className={`h-8 w-8 rounded-full text-xs font-bold transition ${cups === n ? "bg-teal text-white" : "bg-sand text-ink-2"}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="flex justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-ink-2">{c.whenLabel}</span>
                  <span className="font-mono font-semibold text-terra-ink">{fmtHour(drinkAt)}</span>
                </span>
                <input type="range" min={6} max={22} step={0.5} value={drinkAt} onChange={(e) => setDrinkAt(Number(e.target.value))} className="mt-1.5 w-full accent-teal" />
              </label>

              <label className="block">
                <span className="flex justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-ink-2">{c.bedLabel}</span>
                  <span className="font-mono font-semibold text-sage-ink">{fmtHour(bed)}</span>
                </span>
                <input type="range" min={20} max={26} step={0.5} value={bed} onChange={(e) => setBed(Number(e.target.value))} className="mt-1.5 w-full accent-teal" />
              </label>
            </div>

            <div className="flex flex-col justify-between rounded-3xl bg-sand/70 p-5">
              <div className="flex items-center gap-3.5">
                <OttiAvatar mood={mood} accessory="none" size={58} ring={accent} />
                <div>
                  <p className="text-xs font-medium text-ink-2">{c.leftAtBed}</p>
                  <p className="font-display text-4xl font-bold tabular-nums text-ink" aria-live="polite">
                    ~{mid}
                    <span className="text-sm font-medium text-ink-2"> mg</span>
                  </p>
                  <p className="text-[11px] text-muted">{c.rangeNote(lo, hi)}</p>
                </div>
              </div>

              <div className="relative my-6 h-3 rounded-full bg-white/80">
                <motion.div className="absolute h-full rounded-full" style={{ background: `${accent}55` }} animate={{ left: barPct(lo), width: `calc(${barPct(hi)} - ${barPct(lo)})` }} />
                <motion.span className="absolute -top-1 h-5 w-1.5 rounded-full" style={{ background: accent }} animate={{ left: barPct(mid) }} />
                <span className="absolute -top-2 h-7 w-px bg-sage" style={{ left: barPct(50) }} />
                <span className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-sage-ink" style={{ left: barPct(50) }}>
                  50 mg
                </span>
              </div>

              <div>
                <p className="text-sm font-semibold leading-snug" style={{ color: accent }}>
                  {c.verdicts[verdict]}
                </p>
                <p className="mt-2.5 text-[11px] leading-snug text-muted">{c.disclaimer}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
