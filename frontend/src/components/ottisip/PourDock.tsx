"use client";

/** Bottom pour dock on the lagoon: one big +250 ml water button, two quick drinks and "More". */
import { Coffee, Droplet, Plus, Zap } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { DrinkType } from "@/lib/types";

/** Quick pours (contract §2.1 defaults): water, phin iced coffee, electrolyte. */
export const QUICK_POURS: Array<{ type: DrinkType; ml: number; key: "water" | "coffee" | "electrolyte" }> = [
  { type: "water", ml: 250, key: "water" },
  { type: "ca_phe_sua_da", ml: 200, key: "coffee" },
  { type: "electrolyte", ml: 350, key: "electrolyte" },
];

export function PourDock({ busy, onPour, onMore }: { busy: boolean; onPour: (type: DrinkType, ml: number) => void; onMore: () => void }) {
  const { t } = useLanguage();
  const h = t.os.home;
  const [water, coffee, electro] = QUICK_POURS;
  const chip =
    "flex min-h-[48px] min-w-0 flex-col items-center justify-center rounded-2xl bg-white/80 px-1.5 text-[11px] font-semibold leading-tight text-[#1F2A33] shadow-sm ring-1 ring-black/5 backdrop-blur transition active:scale-95 hover:bg-white disabled:opacity-50";
  return (
    <div className="grid grid-cols-[1.6fr_1fr_1fr_1fr] gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => onPour(water.type, water.ml)}
        aria-label={h.pourAria(water.ml, h.water)}
        className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#0E8A9D] px-3 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(14,138,157,0.8)] transition active:scale-95 hover:bg-[#0B7485] disabled:opacity-50"
      >
        <Droplet size={17} fill="currentColor" /> +{water.ml} ml
      </button>
      <button type="button" disabled={busy} onClick={() => onPour(coffee.type, coffee.ml)} aria-label={h.pourAria(coffee.ml, h.coffee)} className={chip}>
        <Coffee size={15} className="text-[#A94B20]" />
        <span className="tabular-nums">+{coffee.ml}</span>
      </button>
      <button type="button" disabled={busy} onClick={() => onPour(electro.type, electro.ml)} aria-label={h.pourAria(electro.ml, h.electrolyte)} className={chip}>
        <Zap size={15} className="text-[#2E7D5B]" />
        <span className="tabular-nums">+{electro.ml}</span>
      </button>
      <button type="button" disabled={busy} onClick={onMore} aria-label={h.moreAria} className={chip}>
        <Plus size={15} />
        <span>{h.more}</span>
      </button>
    </div>
  );
}
