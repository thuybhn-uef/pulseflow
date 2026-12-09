"use client";

/** Home: the full-bleed living lagoon with today's water %, safety banner, check-in pill and the pour dock. */
import { AnimatePresence, motion } from "framer-motion";
import { CalendarCheck, Lock } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel } from "@/lib/types";
import { FALLBACK_COMPANION, PAIR_INFO, speciesName, type OttiDisplayMood } from "../otti";
import { HABITAT_THEME } from "../companion/Tank";
import { Lagoon, type LagoonAction } from "../swim/Lagoon";
import { DrinkPicker, type LogFn } from "./DrinkPicker";
import { PourDock } from "./PourDock";
import { SafetyNotice, hydrationSafety } from "./SafetyNotice";

const ACTIONS: Array<[LagoonAction, string]> = [
  ["pet", "🤲"],
  ["glide", "🌊"],
  ["backstroke", "🐚"],
  ["shore", "🏖️"],
  ["dock", "🤸"],
];

export function HomeLagoon({
  dash,
  isGuest,
  busy,
  justDrankKey,
  celebrateKey,
  onLog,
  onPet,
  onCheckIn,
}: {
  dash: DashboardViewModel;
  isGuest: boolean;
  busy: boolean;
  justDrankKey: number;
  celebrateKey: number;
  onLog: LogFn;
  onPet: () => void;
  onCheckIn: () => void;
}) {
  const { t, locale } = useLanguage();
  const h = t.os.home;
  const [picker, setPicker] = useState(false);
  const [action, setAction] = useState<{ kind: LagoonAction; key: number } | null>(null);
  const c = dash.companion ?? FALLBACK_COMPANION;
  const species = c.species ?? "sea_otter";
  const habitat = c.activeHabitat ?? "sunlit_cove";
  const hyd = dash.hydration;
  const caution = hydrationSafety(hyd).status !== "ok";
  const pct = Math.max(0, Math.round(hyd.percent));
  // Safety first: under caution there is no "hydrated" celebration mood, Otti just swims slow and low.
  const mood: OttiDisplayMood = caution ? "chill" : c.mood === "chill" && pct < 30 ? "thirsty" : c.mood;
  const speech = caution ? h.slowDown : pct >= 100 ? h.goalReached : mood === "thirsty" ? h.thirsty : null;
  const name = speciesName(species);
  const paired = c.pairedSpecies?.includes(species) ?? false;
  const mate = c.pairCatalog?.find((x) => x.species === species)?.mateName ?? PAIR_INFO[species].mate;
  const dark = habitat === "aurora_lagoon";
  const p = dash.progression;
  const fmt = (n: number) => Math.round(n).toLocaleString(locale);

  return (
    <section
      aria-label={t.os.nav.home}
      className="relative flex h-[calc(100dvh-120px-env(safe-area-inset-bottom))] min-h-[560px] flex-col overflow-hidden lg:h-[min(80dvh,780px)] lg:rounded-[36px] lg:shadow-[0_30px_60px_-30px_rgba(11,85,99,0.45)]"
    >
      <Lagoon
        species={species}
        accessory={c.equippedAccessory}
        mood={mood}
        habitat={habitat}
        pct={pct}
        paired={paired}
        gulpKey={justDrankKey}
        celebrateKey={celebrateKey}
        caution={caution}
        action={action}
        speech={speech}
        onPet={onPet}
        petLabel={h.tapPet(name)}
        ariaLabel={h.lagoonAria(paired ? `${name} & ${mate}` : name, pct)}
        scale={1.38}
        className="min-h-0 flex-1"
      >
        {/* today's numbers, top centre */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-4 pt-4 text-center sm:pt-6">
          <motion.p
            key={pct}
            initial={{ scale: 0.9, opacity: 0.4 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`font-display text-5xl font-bold tabular-nums tracking-tight drop-shadow-sm sm:text-6xl ${dark ? "text-white" : "text-[#10343B]"}`}
          >
            {pct}%
          </motion.p>
          <p className={`mt-1 text-sm font-semibold tabular-nums ${dark ? "text-white/85" : "text-[#10343B]/80"}`}>{h.ofGoal(fmt(hyd.effectiveHydrationMl), fmt(hyd.goalMl))}</p>
          <p className={`text-[11px] ${dark ? "text-white/70" : "text-[#10343B]/60"}`}>{h.effective}</p>
          <SafetyNotice h={hyd} className="pointer-events-auto mt-3 max-w-sm text-left" />
        </div>

        {/* check-in pill, top right */}
        {p && (
          <button
            type="button"
            onClick={onCheckIn}
            disabled={busy || p.checkedInToday}
            className="absolute right-3 top-3 flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/85 px-3 text-xs font-bold text-[#8A5D0B] shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white disabled:opacity-80 sm:right-5 sm:top-5"
          >
            {isGuest ? <Lock size={13} /> : <CalendarCheck size={14} />}
            {p.checkedInToday ? h.checkedIn(Math.max(1, p.checkinDayInCycle)) : h.checkIn}
          </button>
        )}

      </Lagoon>

      {/* pour dock on a sand band that continues the seabed, so it never hides the pets */}
      <div className="px-3 pb-3 pt-2 sm:px-5 sm:pb-5" style={{ background: (HABITAT_THEME[habitat] ?? HABITAT_THEME.sunlit_cove).sand[1] }}>
        <div className="mx-auto max-w-xl">
          {/* one-tap play pills: 5 equal columns, so 390 px never scrolls sideways */}
          <div role="group" aria-label={h.actionsAria} className="mb-2 grid grid-cols-5 gap-1.5">
            {ACTIONS.map(([kind, emoji]) => (
              <button
                key={kind}
                type="button"
                onClick={() => setAction({ kind, key: Date.now() })}
                className="flex min-h-[44px] min-w-0 flex-col items-center justify-center rounded-2xl bg-white/70 px-1 py-1 text-[11px] font-semibold leading-tight text-[#10343B] shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:bg-white active:scale-95"
              >
                <span aria-hidden className="text-base leading-none">{emoji}</span>
                <span className="mt-0.5 max-w-full truncate">{h.actions[kind]}</span>
              </button>
            ))}
          </div>
          <PourDock busy={busy} onPour={(type, ml) => onLog(type, ml)} onMore={() => setPicker(true)} />
        </div>
      </div>

      <AnimatePresence>
        {picker && (
          <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/30 p-2 backdrop-blur-[2px] sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPicker(false)}>
            <div role="dialog" aria-modal="true" aria-label={h.moreAria} className="max-h-[88dvh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-paper shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <DrinkPicker dash={dash} busy={busy} onLog={onLog} onClose={() => setPicker(false)} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
