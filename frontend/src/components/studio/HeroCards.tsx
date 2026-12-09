"use client";

/** Otti hero: aquarium + Today's Rhythm card, quick pours, custom drink picker. */
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Coffee,
  Droplet,
  Hourglass,
  Plus,
  Shell,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, DrinkCatalogItem, HydrationSafety } from "@/lib/types";
import { FALLBACK_COMPANION, OttiAquarium, type OttiDisplayMood } from "../otti";
import { ACCENT, fmtMl } from "../ui";
import { TankRest } from "./FocusStage";
import { DreamButton, STATE_COLOR } from "./StudioHeader";
import { DrinkPicker, type LogFn } from "../ottisip/DrinkPicker";

export function OttiHero({
  dash,
  mood,
  busy,
  onLog,
  justDrankKey,
  pickerOpen,
  onPickerChange,
  onOpenDream,
  tankHeight,
  live3d = true,
}: {
  dash: DashboardViewModel;
  mood: OttiDisplayMood;
  busy: boolean;
  onLog: LogFn;
  justDrankKey: number;
  pickerOpen: boolean;
  onPickerChange: (open: boolean) => void;
  onOpenDream: () => void;
  tankHeight: number;
  /** false while the fullscreen Dream World is open: keep only one WebGL context alive. */
  live3d?: boolean;
}) {
  const h = dash.hydration;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const { t, tr, lang } = useLanguage();
  const isVi = lang === "vi";
  const pour = "flex flex-col items-center justify-center rounded-2xl px-1.5 py-2.5 transition disabled:opacity-50";
  return (
    <div id="otti-hero" className="glass min-w-0 scroll-mt-24 space-y-4 rounded-[32px] p-4 sm:p-5">
      {live3d ? (
        <OttiAquarium
          mood={mood}
          accessory={c.equippedAccessory}
          species={c.species}
          habitat={c.activeHabitat}
          waterPct={h.percent}
          speech={c.speechBubble ? tr(c.speechBubble) : undefined}
          height={tankHeight}
          justDrankKey={justDrankKey}
          onExpand={onOpenDream}
          paired={c.pairedSpecies?.includes(c.species) ?? false}
          soundEnabled={dash.settings.soundEnabled}
        />
      ) : (
        <TankRest height={tankHeight} />
      )}

      {/* 1-tap pours + any other drink, above the fold */}
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-teal-ink">
          {isVi ? "Rót nước ngay cho Otti" : "Pour right now for Otti"}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-1.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            disabled={busy}
            onClick={() => onLog("water", 250)}
            className={`${pour} bg-teal text-white shadow-[0_6px_16px_-8px_rgba(14,138,157,0.6)] hover:bg-teal-deep`}
          >
            <span className="flex items-center gap-1 text-xs font-bold"><Droplet size={13} /> 250ml</span>
            <span className="mt-0.5 text-[10px] font-semibold text-white/90">{isVi ? "Nước lọc" : "Water"}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            disabled={busy}
            onClick={() => onLog("electrolyte", 350)}
            className={`${pour} bg-sage-soft text-sage-ink ring-1 ring-sage/30 hover:bg-sage/15`}
          >
            <span className="flex items-center gap-1 text-xs font-bold"><Plus size={12} /> 350ml</span>
            <span className="mt-0.5 text-[10px]">{isVi ? "Điện giải" : "Electrolyte"}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            disabled={busy}
            onClick={() => onLog(isVi ? "ca_phe_sua_da" : "espresso", isVi ? 200 : 60)}
            className={`${pour} bg-terra-soft text-terra-ink ring-1 ring-terra/30 hover:bg-terra/15`}
          >
            <span className="flex items-center gap-1 text-xs font-bold"><Coffee size={12} /> {isVi ? "200ml" : "60ml"}</span>
            <span className="mt-0.5 text-[10px]">{isVi ? "Cà phê sữa" : "Espresso"}</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            aria-expanded={pickerOpen}
            aria-controls="drink-picker"
            onClick={() => onPickerChange(!pickerOpen)}
            className={`${pour} border border-dashed ${pickerOpen ? "border-ink bg-ink text-white" : "border-ink-2/40 bg-card text-ink hover:border-ink-2 hover:bg-sand"}`}
          >
            <span className="flex items-center gap-0.5 text-center text-xs font-bold leading-tight">
              {pickerOpen ? <X size={12} className="shrink-0" /> : <Plus size={12} className="shrink-0" />} {t.quick.other}
            </span>
            <span className={`mt-0.5 text-[10px] ${pickerOpen ? "text-white/85" : "text-ink-2"}`}>{isVi ? "ml · giờ" : "ml · time"}</span>
          </motion.button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {pickerOpen && <DrinkPicker dash={dash} busy={busy} onLog={onLog} onClose={() => onPickerChange(false)} />}
      </AnimatePresence>
      <DreamButton onClick={onOpenDream} label={isVi ? "Mở Thế giới ảo 3D" : "Open the 3D Dream World"} size="block" />
    </div>
  );
}

/** "Nhịp hôm nay": energy score + live water progress, beside the big tank on desktop. */
export function RhythmCard({ dash, onOpenWardrobe }: { dash: DashboardViewModel; onOpenWardrobe: () => void }) {
  const e = dash.energy;
  const h = dash.hydration;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const color = STATE_COLOR[e.state] ?? ACCENT.hydra;
  const { t, tr, locale } = useLanguage();
  const safety = hydrationSafety(h);
  const ml = (n: number) => n.toLocaleString(locale);
  return (
    <div className="glass rounded-[28px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-2">{t.studio.scoreLabel}</p>
        <button
          type="button"
          onClick={onOpenWardrobe}
          className="flex items-center gap-1 rounded-full bg-honey-soft px-2.5 py-1 text-xs font-semibold text-honey-ink ring-1 ring-honey/30 transition hover:bg-honey/20"
        >
          <Shell size={12} /> {c.shells} {t.otti.shells} · {t.otti.level(c.level)}
        </button>
      </div>
      <div className="mt-2 flex items-end gap-3">
        <motion.span key={e.score} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-5xl font-bold tabular-nums text-ink">
          {e.isInsufficientData ? "–" : e.score}
        </motion.span>
        <motion.span key={e.state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mb-1.5 font-display text-lg font-semibold" style={{ color }}>
          {tr(e.state)}
        </motion.span>
      </div>
      <div className="mt-3 rounded-2xl bg-teal-soft p-3 ring-1 ring-teal/20">
        <div className="flex items-baseline justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-teal-ink">
            <Droplet size={14} /> {t.studio.hydration}
          </span>
          <span className="font-display text-sm font-bold tabular-nums text-ink">
            ≈{fmtMl(h.effectiveHydrationMl)} <span className="font-normal text-ink-2">/ {fmtMl(h.goalMl)} ml ({h.percent}%)</span>
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white">
          <motion.div
            className="h-full rounded-full bg-teal"
            initial={false}
            animate={{ width: `${Math.min(100, h.percent)}%` }}
            transition={{ type: "spring", stiffness: 70, damping: 16 }}
          />
        </div>
        <p className="mt-1 text-[10.5px] text-muted">{t.safety.guide}</p>
        <p className="mt-1.5 text-[11px] text-ink-2">{tr(e.nextActionTip)}</p>
      </div>
      {safety.status === "pacing_fast" && (
        <p role="status" className="mt-2 flex items-start gap-2 rounded-2xl bg-honey-soft p-3 text-xs leading-relaxed text-honey-ink ring-1 ring-honey/30">
          <Hourglass size={14} className="mt-0.5 shrink-0" /> {t.safety.pacing(ml(safety.lastHourVolumeMl))}
        </p>
      )}
      {(safety.status === "overhydration_caution" || safety.status === "overhydration_high") && (
        <p role="alert" className="mt-2 flex items-start gap-2 rounded-2xl bg-coral-soft p-3 text-xs leading-relaxed text-coral-ink ring-1 ring-coral/30">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {t.safety.over(ml(h.rawVolumeMl))}
        </p>
      )}
    </div>
  );
}

/** Contract §10.1; pre-V13 BFFs send no `safety`, so derive the daily tiers (no hourly data → no pacing). */
function hydrationSafety(h: DashboardViewModel["hydration"]): Pick<HydrationSafety, "status" | "lastHourVolumeMl"> {
  if (h.safety) return h.safety;
  const status =
    h.rawVolumeMl >= Math.max(4500, Math.round(h.goalMl * 2))
      ? "overhydration_high"
      : h.rawVolumeMl >= Math.max(3500, Math.round(h.goalMl * 1.5))
        ? "overhydration_caution"
        : "ok";
  return { status, lastHourVolumeMl: 0 };
}
