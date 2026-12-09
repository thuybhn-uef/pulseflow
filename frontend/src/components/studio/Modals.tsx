"use client";

/** Overlays: settings drawer, toasts. */
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Download, Loader2, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { DeleteAccount } from "../auth/DeleteAccount";
import type { UserSettings } from "@/lib/types";
import { LegalLinks, fmtMl } from "../ui";

export type Toast = { id: number; text: string; tone: "ok" | "err" };

/* ---------------- Settings ---------------- */

type SettingsCopy = ReturnType<typeof useLanguage>["t"]["settings"];
const NUMERIC: Array<{ key: keyof UserSettings; label: keyof SettingsCopy; min: number; max: number; step: number; unit: "ml" | "mg" | "min" }> = [
  { key: "dailyWaterGoalMl", label: "goal", min: 500, max: 6000, step: 100, unit: "ml" },
  { key: "caffeineLimitMg", label: "cafLimit", min: 50, max: 600, step: 10, unit: "mg" },
  { key: "reminderIntervalMin", label: "reminder", min: 15, max: 180, step: 5, unit: "min" },
];

export function Toggle({
  checked,
  onChange,
  label,
  sub,
  disabled,
  icon,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  sub: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-sand p-4">
      <span>
        <span className="flex items-center gap-1.5 text-sm font-medium text-ink">{icon}{label}</span>
        <span className="block text-xs text-ink-2">{sub}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-teal" : "bg-sand-2"} disabled:opacity-50`}
      >
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${checked ? "right-1" : "left-1"}`} />
      </button>
    </div>
  );
}

export function SettingsDrawer({
  open,
  onClose,
  settings,
  busy,
  onSave,
  onDeleteAccount,
  onExportData,
}: {
  open: boolean;
  onClose: () => void;
  settings: UserSettings;
  busy: boolean;
  onSave: (patch: Partial<UserSettings>) => Promise<unknown>;
  /** Members only: shows the account danger zone. Resolves true once deleted. */
  onDeleteAccount?: () => Promise<boolean>;
  /** Members only: downloads the personal-data JSON. */
  onExportData?: () => Promise<unknown>;
}) {
  const [draft, setDraft] = useState(settings);
  const [exporting, setExporting] = useState(false);
  const { t } = useLanguage();
  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const changed = (Object.keys(draft) as Array<keyof UserSettings>).filter((k) => draft[k] !== settings[k]);
  const save = async () => {
    const patch = Object.fromEntries(changed.map((k) => [k, draft[k]])) as Partial<UserSettings>;
    const r = await onSave(patch);
    if (r) onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t.settings.title}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-paper shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <p className="font-display text-lg font-semibold text-ink">{t.settings.title}</p>
              <button type="button" onClick={onClose} aria-label={t.settings.close} className="grid h-9 w-9 place-items-center rounded-xl bg-sand text-ink-2 hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <Toggle
                label={t.settings.liveT}
                sub={t.settings.liveSub}
                checked={settings.liveActivityEnabled}
                disabled={busy}
                onChange={(v) => onSave({ liveActivityEnabled: v })}
              />
              <Toggle label={t.settings.soundT} sub={t.settings.soundSub} checked={draft.soundEnabled} onChange={(v) => setDraft({ ...draft, soundEnabled: v })} />
              {NUMERIC.map((f) => (
                <div key={f.key} className="rounded-2xl bg-sand p-4">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor={f.key} className="font-medium text-ink">{t.settings[f.label] as string}</label>
                    <span className="tabular-nums text-teal-ink">{fmtMl(draft[f.key] as number)} {f.unit === "min" ? t.settings.minUnit : f.unit}</span>
                  </div>
                  <input
                    id={f.key}
                    type="range"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={draft[f.key] as number}
                    onChange={(e) => setDraft({ ...draft, [f.key]: Number(e.target.value) })}
                    className="mt-3 w-full"
                  />
                  {f.key === "dailyWaterGoalMl" && (
                    <p className={`mt-1.5 text-[11px] ${draft.dailyWaterGoalMl < 1500 || draft.dailyWaterGoalMl > 3500 ? "font-medium text-honey-ink" : "text-muted"}`}>
                      {draft.dailyWaterGoalMl < 1500 ? t.settings.goalLow : draft.dailyWaterGoalMl > 3500 ? t.settings.goalHigh : t.settings.goalNote}
                    </p>
                  )}
                </div>
              ))}
              {(["wakeTime", "sleepTime"] as const).map((k) => (
                <div key={k} className="flex items-center justify-between rounded-2xl bg-sand p-4">
                  <label htmlFor={k} className="text-sm font-medium text-ink">{k === "wakeTime" ? t.settings.wake : t.settings.bedtime}</label>
                  <input
                    id={k}
                    type="time"
                    value={draft[k] ?? ""}
                    onChange={(e) => e.target.value && setDraft({ ...draft, [k]: e.target.value })}
                    className="rounded-lg bg-sand px-3 py-1.5 text-sm text-ink outline-none ring-1 ring-line focus:ring-teal"
                  />
                </div>
              ))}
              <p className="flex items-start gap-2 text-xs text-muted">
                <Zap size={13} className="mt-0.5 shrink-0 text-teal-ink" /> {t.settings.bedtimeNote}
              </p>
              {onDeleteAccount && (
                <section className="border-t border-line pt-4">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{t.settings.account}</p>
                  {onExportData && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={async () => {
                        setExporting(true);
                        try {
                          await onExportData();
                        } finally {
                          setExporting(false);
                        }
                      }}
                      className="mb-2 flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-sand text-xs font-semibold text-ink ring-1 ring-line transition hover:bg-sand-2 disabled:opacity-60"
                    >
                      {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                      {exporting ? t.settings.exporting : t.settings.exportData}
                    </button>
                  )}
                  <DeleteAccount onDelete={async () => (await onDeleteAccount()) && onClose()} />
                </section>
              )}
              <LegalLinks />
            </div>
            <div className="border-t border-line px-6 py-4">
              <button
                type="button"
                disabled={busy || changed.filter((k) => k !== "liveActivityEnabled").length === 0}
                onClick={save}
                className="w-full rounded-xl bg-teal py-3 text-sm font-semibold text-white transition hover:bg-teal-deep disabled:opacity-40"
              >
                {busy ? t.settings.saving : t.settings.save}
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Toasts ---------------- */

export function Toasts({ toasts, raised }: { toasts: Toast[]; raised?: boolean }) {
  return (
    <div className={`pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4 ${raised ? "bottom-36 sm:bottom-28" : "bottom-20 lg:bottom-5"}`} aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className={`glass flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm ${t.tone === "err" ? "text-coral-ink" : "text-ink"}`}
          >
            {t.tone === "err" ? <AlertTriangle size={15} className="text-coral-ink" /> : <Check size={15} className="text-sage-ink" />}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
