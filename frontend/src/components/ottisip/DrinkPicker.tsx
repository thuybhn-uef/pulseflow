"use client";

/** "More drinks" sheet: full catalog, custom serving (ml / caffeine / sugar) and back-dated drink time. */
import { motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, DrinkCatalogItem, DrinkType } from "@/lib/types";

export type LogFn = (type: DrinkType, ml: number, mg?: number, sugarG?: number, loggedAt?: string) => Promise<unknown>;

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

export function DrinkPicker({ dash, busy, onLog, onClose }: { dash: DashboardViewModel; busy: boolean; onLog: LogFn; onClose: () => void }) {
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
