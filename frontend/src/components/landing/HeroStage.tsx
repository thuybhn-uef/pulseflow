"use client";

/**
 * Step 3 Hero: value proposition + live interactive Lagoon preview.
 * Starts on the dry beach (12%) so visitors can pour +250 ml right on the homepage and watch Otti leap in.
 */
import { motion } from "framer-motion";
import { ArrowRight, Coffee, Droplet, RotateCcw, Smartphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { LANDING_COPY } from "@/lib/i18n/landing";
import { pet as playPet, pour as playPour } from "@/lib/audio";
import { Lagoon } from "../swim/Lagoon";

const GOAL_ML = 2200;

export function HeroStage() {
  const { lang, locale } = useLanguage();
  const c = LANDING_COPY[lang].hero;

  // Start at 220 ml (10%) on the golden dry beach so one click (+250 ml → 21%) triggers Otti's splash leap!
  const [effectiveMl, setEffectiveMl] = useState(220);
  const [recentMl, setRecentMl] = useState(0);
  const [gulpKey, setGulpKey] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);

  const pct = Math.min(125, Math.round((effectiveMl / GOAL_ML) * 100));
  const caution = recentMl > 1000 || effectiveMl >= 3500;
  const speech = caution ? c.cautionSpeech : pct >= 100 ? c.goalSpeech : pct < 20 ? c.drySpeech : c.swimSpeech;

  const pour = (rawMl: number, factor: number) => {
    const prevPct = Math.round((effectiveMl / GOAL_ML) * 100);
    const nextMl = effectiveMl + Math.round(rawMl * factor);
    const nextPct = Math.round((nextMl / GOAL_ML) * 100);
    setEffectiveMl(nextMl);
    setRecentMl((r) => r + rawMl);
    setGulpKey((k) => k + 1);
    if (prevPct < 100 && nextPct >= 100 && recentMl + rawMl <= 1000) setCelebrateKey((k) => k + 1);
    playPour();
  };

  const reset = () => {
    setEffectiveMl(0);
    setRecentMl(0);
  };

  return (
    <section id="preview" className="relative overflow-hidden pt-24 pb-16 sm:pt-32 sm:pb-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[540px]"
        style={{
          background:
            "radial-gradient(65% 60% at 15% 15%, rgba(14,138,157,0.12), transparent 70%), radial-gradient(50% 50% at 88% 20%, rgba(217,107,56,0.09), transparent 70%)",
        }}
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        {/* Left: CRO-focused headline, concrete subhead, single clear CTA hierarchy */}
        <div>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-teal/5 px-3.5 py-1.5 text-xs font-semibold text-teal-ink"
          >
            <Droplet size={13} className="fill-current" />
            {c.eyebrow}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[56px]"
          >
            {c.h1}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="mt-5 max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg"
          >
            {c.sub}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Link
              href="/app"
              className="group inline-flex min-h-[50px] items-center gap-2.5 rounded-2xl bg-teal px-6 py-3 text-base font-semibold text-white shadow-[0_14px_28px_-10px_rgba(14,138,157,0.6)] transition hover:bg-teal-deep active:scale-[0.98]"
            >
              {c.ctaPrimary}
              <ArrowRight size={18} className="transition group-hover:translate-x-1" />
            </Link>
            <Link
              href="/studio"
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border border-line bg-white/80 px-5 py-3 text-sm font-semibold text-ink transition hover:bg-sand"
            >
              <Smartphone size={16} className="text-teal-ink" />
              {c.ctaSecondary}
            </Link>
          </motion.div>

          <p className="mt-3.5 text-xs font-medium text-muted">{c.micro}</p>
        </div>

        {/* Right: Real interactive OttiSip Lagoon card (zero static mockups) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.14, duration: 0.5 }}
          className="relative"
        >
          <div className="overflow-hidden rounded-[34px] border border-black/10 bg-[#FFFDF8] shadow-[0_32px_70px_-28px_rgba(11,85,99,0.38)]">
            <div className="relative h-[370px] sm:h-[420px]">
              <Lagoon
                species="sea_otter"
                habitat="sunlit_cove"
                pct={pct}
                mood={pct >= 100 ? "hydrated" : pct < 20 ? "thirsty" : "chill"}
                gulpKey={gulpKey}
                celebrateKey={celebrateKey}
                caution={caution}
                speech={speech}
                onPet={() => playPet()}
                scale={1.26}
                className="h-full w-full"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center pt-4 text-center">
                  <p className="font-display text-4xl font-bold tabular-nums tracking-tight text-[#10343B] sm:text-5xl">{pct}%</p>
                  <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#10343B]/75">
                    {effectiveMl.toLocaleString(locale)} / {GOAL_ML.toLocaleString(locale)} ml
                  </p>
                </div>
              </Lagoon>
            </div>

            {/* Interactive pour strip right on the sand edge */}
            <div className="border-t border-black/5 bg-[#E9D1A9] px-4 py-3.5">
              <p className="mb-2.5 text-center text-xs font-semibold text-[#5C4524]">{c.tryHint}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => pour(250, 1)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-teal px-4 text-xs font-bold text-white shadow-sm transition hover:bg-teal-deep active:scale-95 sm:text-sm"
                >
                  <Droplet size={15} className="fill-current" />
                  {c.waterBtn}
                </button>
                <button
                  type="button"
                  onClick={() => pour(200, 0.85)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#FFFDF8] px-3.5 text-xs font-bold text-[#9A4A20] shadow-sm ring-1 ring-black/5 transition hover:bg-white active:scale-95 sm:text-sm"
                >
                  <Coffee size={14} />
                  {c.coffeeBtn}
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-white/65 px-3 text-xs font-semibold text-[#4B5563] transition hover:bg-white active:scale-95"
                >
                  <RotateCcw size={13} />
                  {c.resetBtn}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
