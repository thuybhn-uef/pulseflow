"use client";

/** Favourite pick for Step 2 (Expo + Swift): one island design, one lock screen, one widget. Saved locally, copyable as JSON. */
import { Check, Copy, Star } from "lucide-react";
import { useState } from "react";
import type { OttiSipDict } from "@/lib/i18n/ottisip.en";
import type { CompanionSpecies } from "@/lib/types";
import type { IslandDesign, LockStyle, WidgetStyle } from "./geometry";
import { label, panel } from "./SimControls";

export type Pick = { island: IslandDesign; lock: LockStyle; widget: WidgetStyle };
export const PICK_KEY = "ottisip-studio-pick";
export const DEFAULT_PICK: Pick = { island: "A", lock: "glass", widget: "wave" };

const ISLANDS: IslandDesign[] = ["A", "B", "C"];
const LOCKS: LockStyle[] = ["glass", "ocean", "cream"];
const WIDGETS: WidgetStyle[] = ["wave", "ring", "pour"];

/** Reads the saved pick, ignoring anything malformed (it's user-editable storage). */
export function loadPick(): Pick {
  try {
    const raw = JSON.parse(localStorage.getItem(PICK_KEY) ?? "null") as Partial<Pick> | null;
    return {
      island: ISLANDS.includes(raw?.island as IslandDesign) ? (raw!.island as IslandDesign) : DEFAULT_PICK.island,
      lock: LOCKS.includes(raw?.lock as LockStyle) ? (raw!.lock as LockStyle) : DEFAULT_PICK.lock,
      widget: WIDGETS.includes(raw?.widget as WidgetStyle) ? (raw!.widget as WidgetStyle) : DEFAULT_PICK.widget,
    };
  } catch {
    return DEFAULT_PICK;
  }
}

export function PickSummary({ pick, onChange, t, species, paired }: { pick: Pick; onChange: (p: Pick) => void; t: OttiSipDict["studio"]; species: CompanionSpecies; paired: boolean }) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const json = JSON.stringify({ step: 2, island: pick.island, lockScreen: pick.lock, widget: pick.widget, species, pairMate: paired }, null, 2);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2200);
  };
  const row = <K extends keyof Pick>(key: K, title: string, ids: Pick[K][], name: (id: Pick[K]) => string) => (
    <div>
      <p className="mb-1 text-[11px] font-semibold text-[#10343B]/60">{title}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {ids.map((id) => {
          const on = pick[key] === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...pick, [key]: id })}
              className={`min-h-[40px] rounded-xl px-1.5 text-[11.5px] font-semibold leading-tight transition ${on ? "bg-[#10343B] text-white" : "bg-[#10343B]/5 text-[#10343B]/80 hover:bg-[#10343B]/10"}`}
            >
              {name(id)}
            </button>
          );
        })}
      </div>
    </div>
  );
  return (
    <section className={`${panel} ring-2 ring-[#FBBF24]/60`} aria-label={t.favorite}>
      <p className={`${label} flex items-center gap-1.5 text-[#B45309]`}>
        <Star size={13} fill="currentColor" /> {t.favorite}
      </p>
      <p className="-mt-1 mb-3 text-[12px] text-[#10343B]/70">{t.favoriteSub}</p>
      <div className="space-y-2.5">
        {row("island", t.island, ISLANDS, (id) => `${id} · ${t.designs[id].name}`)}
        {row("lock", t.lock, LOCKS, (id) => t.locks[id].name)}
        {row("widget", t.widget, WIDGETS, (id) => t.widgets[id].name)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 text-[13px] font-bold text-white transition hover:bg-[#D97706] active:scale-95"
        >
          {copied === "ok" ? <Check size={15} /> : <Copy size={15} />} {copied === "ok" ? t.copied : t.copy}
        </button>
        <span className="text-[11px] text-[#10343B]/55">{t.saved}</span>
      </div>
      {copied === "fail" && <p className="mt-2 text-[11px] font-medium text-[#B45309]">{t.copyFailed}</p>}
      <pre className="mt-2 max-h-28 overflow-auto rounded-xl bg-[#10343B]/5 p-2 text-[10.5px] leading-snug text-[#10343B]/75 select-all">{json}</pre>
    </section>
  );
}
