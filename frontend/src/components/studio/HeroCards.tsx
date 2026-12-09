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
import { DreamButton, STATE_COLOR, type LogFn } from "./StudioHeader";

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

const pad2 = (n: number) => String(n).padStart(2, "0");
const nowHHMM = () => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
/** Today at HH:MM, local time. */
function todayAt(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

/* ---------------- Other drink: catalog + custom serving + drink time ---------------- */

function DrinkPicker({ dash, busy, onLog, onClose }: { dash: DashboardViewModel; busy: boolean; onLog: LogFn; onClose: () => void }) {
  const { t, drink, lang } = useLanguage();
  const [sel, setSel] = useState<DrinkCatalogItem | null>(null);
  const [vol, setVol] = useState("");
  const [mg, setMg] = useState("");
  const [sugar, setSugar] = useState("");
  const [openedAt] = useState(nowHHMM);
  const [time, setTime] = useState(openedAt);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const groups = (lang === "vi" ? (["vn", "global"] as const) : (["global", "vn"] as const))
    .map((region) => ({ region, items: dash.drinkCatalog.filter((d) => (d.region ?? "global") === region) }))
    .filter((g) => g.items.length);

  const pick = (d: DrinkCatalogItem) => {
    setSel(d);
    setVol(String(d.defaultVolumeMl));
    setMg(d.defaultCaffeineMg ? String(d.defaultCaffeineMg) : "");
    setSugar(d.defaultSugarG ? String(d.defaultSugarG) : "");
  };
  const volN = Number(vol);
  const mgN = mg.trim() === "" ? undefined : Number(mg);
  const sugarN = sugar.trim() === "" ? undefined : Number(sugar);
  const future = !!time && todayAt(time).getTime() > Date.now() + 60_000;
  const valid =
    !!sel &&
    !!time &&
    !future &&
    Number.isFinite(volN) &&
    volN >= 10 &&
    volN <= 2000 &&
    (mgN === undefined || (Number.isFinite(mgN) && mgN >= 0 && mgN <= 1000)) &&
    (sugarN === undefined || (Number.isFinite(sugarN) && sugarN >= 0 && sugarN <= 150));
  const input = "mt-1 w-full rounded-lg bg-card px-3 py-2 text-sm tabular-nums text-ink outline-none ring-1 ring-line focus:ring-2 focus:ring-teal";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel || !valid) return;
    // Untouched time = "now": let the server stamp it.
    const loggedAt = time === openedAt ? undefined : todayAt(time).toISOString();
    if (await onLog(sel.type, volN, mgN, sugarN, loggedAt)) onClose();
  };

  return (
    <motion.div
      id="drink-picker"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="overflow-hidden md:col-span-2"
    >
      <div className="rounded-3xl bg-sand p-4 ring-1 ring-line sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-base font-semibold text-ink">+ {t.quick.other}</p>
            <p className="text-xs text-ink-2">{t.quick.otherSub}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t.quick.close} className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-card text-ink-2 ring-1 ring-line hover:text-ink">
            <X size={15} />
          </button>
        </div>
        {groups.map((g) => (
          <div key={g.region} className="mt-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.region === "vn" ? `🇻🇳 ${t.quick.vn}` : `🌍 ${t.quick.global}`}</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
              {g.items.map((d) => {
                const active = sel?.type === d.type;
                return (
                  <button
                    key={d.type}
                    type="button"
                    onClick={() => pick(d)}
                    aria-pressed={active}
                    className={`relative rounded-2xl px-2.5 py-2 text-left transition ${active ? "bg-card ring-2 ring-teal" : "bg-card ring-1 ring-line hover:ring-ink-2/40"}`}
                  >
                    <span className="absolute left-0 top-2.5 h-5 w-1 rounded-r" style={{ background: d.accentColor }} />
                    <span className="block text-[12.5px] font-semibold leading-tight text-ink">{drink(d.type, d.label)}</span>
                    <span className="mt-0.5 block text-[10.5px] tabular-nums text-ink-2">
                      {d.defaultVolumeMl}ml{d.defaultCaffeineMg > 0 && <span className="text-terra-ink"> · ~{d.defaultCaffeineMg}mg</span>}
                      {(d.defaultSugarG ?? 0) > 0 && <span className="text-coral-ink"> · {d.defaultSugarG}g</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <form className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]" onSubmit={submit}>
          <label className="text-[11px] font-medium text-ink-2">
            {t.quick.volume}
            <input type="number" inputMode="numeric" min={10} max={2000} value={vol} disabled={!sel} onChange={(e) => setVol(e.target.value)} className={input} />
          </label>
          <label className="text-[11px] font-medium text-ink-2">
            {t.quick.mg}
            <input type="number" inputMode="numeric" min={0} max={1000} value={mg} disabled={!sel} onChange={(e) => setMg(e.target.value)} className={input} />
          </label>
          <label className="text-[11px] font-medium text-ink-2">
            {t.desk.sugarInput}
            <input type="number" inputMode="numeric" min={0} max={150} value={sugar} disabled={!sel} onChange={(e) => setSugar(e.target.value)} className={input} />
          </label>
          <label className="text-[11px] font-medium text-ink-2">
            {t.quick.time}
            <input type="time" required value={time} max={nowHHMM()} onChange={(e) => setTime(e.target.value)} className={input} aria-invalid={future} />
          </label>
          <button type="submit" disabled={busy || !valid} className="flex h-[38px] items-center justify-center gap-1 rounded-lg bg-teal px-5 text-sm font-semibold text-white transition hover:bg-teal-deep disabled:opacity-40">
            <Plus size={14} /> {t.quick.log}
          </button>
          {!sel && <p className="text-[11px] text-muted sm:col-span-5">{t.quick.pick}</p>}
          {future && <p className="text-[11px] font-medium text-coral-ink sm:col-span-5">{t.quick.futureTime}</p>}
          {sel?.caffeineRangeMg && sel.caffeineRangeMg[1] > 0 && (
            <p className="text-[11px] text-muted sm:col-span-5">{t.quick.mgHint(sel.caffeineRangeMg[0], sel.caffeineRangeMg[1])}</p>
          )}
          {sel?.sugarRangeG && sel.sugarRangeG[1] > 0 && <p className="text-[11px] text-muted sm:col-span-5">{t.desk.sugarHint(sel.sugarRangeG[0], sel.sugarRangeG[1])}</p>}
        </form>
      </div>
    </motion.div>
  );
}
