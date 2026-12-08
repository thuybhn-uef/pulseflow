"use client";

/** Log tab cards: Timeline (inline wake/sleep), hydration, caffeine curve, weekly streak. */
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Coffee,
  Droplet,
  Flame,
  Info,
  Plus,
  Undo2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, UserSettings } from "@/lib/types";
import { SugarPill } from "../desk";
import { ACCENT, caffeineTone, fmtMl } from "../ui";

/* ---------------- Timeline: editable wake / sleep pills ---------------- */

function TimePill({
  icon,
  value,
  label,
  className,
  busy,
  onSave,
  align = "left",
}: {
  icon: string;
  value: string;
  label: string;
  className: string;
  busy: boolean;
  onSave: (v: string) => Promise<unknown>;
  align?: "left" | "right";
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(value);
  useEffect(() => {
    if (open) setV(value);
  }, [open, value]);
  return (
    <span className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${label}: ${value}`}
        title={label}
        className={`rounded-full px-2.5 py-1 font-semibold underline decoration-dotted decoration-1 underline-offset-[3px] ring-1 ring-transparent transition hover:ring-current ${className}`}
      >
        {icon} {value}
      </button>
      <AnimatePresence>
        {open && (
          <motion.form
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            onSubmit={async (e) => {
              e.preventDefault();
              if (v === value || (await onSave(v))) setOpen(false);
            }}
            className={`absolute top-full z-30 mt-2 flex items-center gap-2 rounded-2xl bg-card p-2 shadow-lg ring-1 ring-line ${align === "right" ? "right-0" : "left-0"}`}
          >
            <input
              type="time"
              required
              autoFocus
              aria-label={label}
              value={v}
              onChange={(e) => setV(e.target.value)}
              className="rounded-lg bg-sand px-2 py-1 text-sm tabular-nums text-ink outline-none ring-1 ring-line focus:ring-2 focus:ring-teal"
            />
            <button type="submit" disabled={busy || !v} className="rounded-lg bg-teal px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-deep disabled:opacity-50">
              {t.quick.save}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ---------------- Pillar cards ---------------- */

export function Card({ children, accent }: { children: React.ReactNode; accent: string }) {
  return (
    <div className="glass relative overflow-hidden rounded-[26px] p-5">
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl" style={{ background: `${accent}22` }} />
      <div className="relative">{children}</div>
    </div>
  );
}

export function HydrationCard({ dash }: { dash: DashboardViewModel }) {
  const h = dash.hydration;
  const { t } = useLanguage();
  const expectedPct = h.goalMl ? Math.min(100, ((h.expectedByNowMl ?? 0) / h.goalMl) * 100) : 0;
  return (
    <Card accent={ACCENT.hydra}>
      <p className="flex items-center gap-2 text-sm font-medium text-teal-ink"><Droplet size={16} /> {t.studio.hydration}</p>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-ink">
        ≈{fmtMl(h.effectiveHydrationMl)}
        <span className="text-base font-normal text-ink-2"> / {fmtMl(h.goalMl)} ml</span>
      </p>
      <div className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-sand">
        <motion.div className="h-full rounded-full bg-teal" initial={false} animate={{ width: `${Math.min(100, h.percent)}%` }} transition={{ type: "spring", stiffness: 70, damping: 16 }} />
        {expectedPct > 0 && <span className="absolute top-0 h-full w-0.5 bg-ink/40" style={{ left: `${expectedPct}%` }} />}
      </div>
      {h.expectedByNowMl != null && <p className="mt-1.5 text-[11px] text-muted">{t.studio.expectedByNow(h.expectedByNowMl)}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-muted">{t.studio.poured}</dt><dd className="tabular-nums text-ink">{fmtMl(h.rawVolumeMl)} ml</dd></div>
        <div><dt className="text-muted">{t.studio.stillToGo}</dt><dd className="tabular-nums text-ink">{fmtMl(h.remainingMl)} ml</dd></div>
        <div className="col-span-2"><dt className="text-muted">{t.studio.nextSip}</dt><dd className="text-ink">{t.studio.inMin(h.nextReminderInMin)}</dd></div>
      </dl>
    </Card>
  );
}

function DecayCurve({ points, limit, band }: { points: DashboardViewModel["caffeine"]["decayCurve"]; limit: number; band: boolean }) {
  const w = 240;
  const h = 70;
  const max = Math.max(50, limit * 0.5, ...points.map((p) => Math.max(p.mg, p.highMg ?? p.mg)));
  const x = (i: number) => (i / Math.max(1, points.length - 1)) * w;
  const y = (mg: number) => h - (mg / max) * (h - 6) - 2;
  const line = (sel: (p: (typeof points)[number]) => number) => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(sel(p)).toFixed(1)}`).join(" ");
  const d = line((p) => p.mg);
  const hi = line((p) => p.highMg ?? p.mg);
  const lo = points
    .map((p, i) => [x(i), y(p.lowMg ?? p.mg)] as const)
    .reverse()
    .map(([px, py]) => `L${px.toFixed(1)} ${py.toFixed(1)}`)
    .join(" ");
  const safeY = y(50);
  const { t, tr } = useLanguage();
  return (
    <svg viewBox={`0 0 ${w} ${h + 14}`} className="w-full" role="img" aria-label={t.studio.decayAria}>
      <defs>
        <linearGradient id="decay" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#D96B38" stopOpacity="0.3" />
          <stop offset="1" stopColor="#D96B38" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={safeY} y2={safeY} stroke="#2E7D5B" strokeOpacity="0.6" strokeDasharray="3 3" />
      {points.length > 1 && (
        <>
          <AnimatePresence>
            {band && <motion.path key="band" d={`${hi} ${lo} Z`} fill="#F2B48F" initial={{ opacity: 0 }} animate={{ opacity: 0.22 }} exit={{ opacity: 0 }} />}
          </AnimatePresence>
          <motion.path d={`${d} L${w} ${h} L0 ${h}Z`} fill="url(#decay)" initial={false} animate={{ d: `${d} L${w} ${h} L0 ${h}Z` }} />
          <motion.path d={d} fill="none" stroke="#D96B38" strokeWidth="2.5" strokeLinecap="round" initial={false} animate={{ d }} />
        </>
      )}
      {points.map((p, i) => (
        <text key={p.hourOffset} x={x(i)} y={h + 12} fontSize="9" fill="#6F7871" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>
          {tr(p.label)}
        </text>
      ))}
    </svg>
  );
}

export function CaffeineCard({ dash }: { dash: DashboardViewModel }) {
  const c = dash.caffeine;
  const tone = caffeineTone[c.status];
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  return (
    <Card accent={ACCENT.caff}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-terra-ink"><Coffee size={16} /> {t.studio.activeCaffeine}</p>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${tone.color}22`, color: tone.color }}>{t.caffeine[c.status]}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-ink">
        ~{c.activeCaffeineMg}
        <span className="text-base font-normal text-ink-2"> mg</span>
      </p>
      <div className="mt-2" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
        <DecayCurve points={c.decayCurve} limit={c.limitMg} band={open || hover} />
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-muted">{t.studio.atTime(c.sleepTime)}</dt><dd className="tabular-nums text-ink">~{c.projectedAtBedtimeMg} mg</dd></div>
        <div>
          <dt className="text-muted">{t.studio.lastSafe}</dt>
          <dd className={`tabular-nums ${c.cutoffPassed ? "text-coral-ink" : "text-ink"}`}>
            {c.safeCutoffTime}
            {c.cutoffPassed && <span className="block text-[10px] leading-tight">{t.studio.cutoffPassed}</span>}
          </dd>
        </div>
        <div className="col-span-2"><dt className="text-muted">{t.studio.loggedToday}</dt><dd className="tabular-nums text-ink">{c.totalLoggedMg} / {c.limitMg} mg</dd></div>
      </dl>
      <SugarPill dash={dash} />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-terra-ink hover:text-terra-ink"
      >
        <Info size={12} /> {open ? t.studio.hideBand : t.studio.showBand}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-1 rounded-xl bg-sand p-3 text-[11px] text-ink-2">
              {c.activeRangeMg && <p className="tabular-nums">{t.studio.bandNow(c.activeRangeMg[0], c.activeRangeMg[1])}</p>}
              {c.projectedRangeAtBedtimeMg && <p className="tabular-nums">{t.studio.bandBed(c.projectedRangeAtBedtimeMg[0], c.projectedRangeAtBedtimeMg[1])}</p>}
              <p className="text-muted">{t.studio.bandLegend}</p>
              <p className="pt-1 leading-snug text-muted">{t.studio.disclaimer}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/* ---------------- Timeline & streak ---------------- */

function toMinOfDay(hhmm: string, fallback: number) {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
}

export function Timeline({
  dash,
  busy,
  onUndo,
  onSaveSettings,
  onLogNow,
}: {
  dash: DashboardViewModel;
  busy: boolean;
  onUndo: (id: string) => void;
  onSaveSettings: (patch: Partial<UserSettings>) => Promise<unknown>;
  onLogNow: () => void;
}) {
  const { t, drink, locale, lang } = useLanguage();
  const isVi = lang === "vi";
  const wakeMin = toMinOfDay(dash.settings.wakeTime ?? "07:30", 450);
  const sleepRaw = toMinOfDay(dash.settings.sleepTime ?? "23:00", 1380);
  const sleepMin = sleepRaw <= wakeMin ? sleepRaw + 1440 : sleepRaw;
  const span = Math.max(60, sleepMin - wakeMin);
  const posFor = (mins: number) => {
    const adj = mins < wakeMin ? mins + 1440 : mins;
    return Math.max(2, Math.min(98, ((adj - wakeMin) / span) * 100));
  };
  const nowDate = new Date();
  const nowPct = posFor(nowDate.getHours() * 60 + nowDate.getMinutes());
  const cutoffPct = posFor(toMinOfDay(dash.caffeine.safeCutoffTime, 990));

  return (
    <div className="glass relative rounded-[26px] p-5">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-lg font-semibold text-ink">{t.studio.timeline}</p>
          <p className="text-xs text-ink-2">
            {isVi
              ? `${dash.recentIntakes.length} lượt hôm nay · Tổng rót ${fmtMl(dash.hydration.rawVolumeMl)} ml`
              : `${dash.recentIntakes.length} logs today · ${fmtMl(dash.hydration.rawVolumeMl)} ml poured`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:gap-2">
          <TimePill
            icon="☀"
            value={dash.settings.wakeTime ?? "07:30"}
            label={t.quick.editWake}
            className="bg-teal-soft text-teal-ink"
            busy={busy}
            onSave={(wakeTime) => onSaveSettings({ wakeTime })}
          />
          <span className="rounded-full bg-terra-soft px-2.5 py-1 font-medium text-terra-ink">
            ☕ {isVi ? "Cắt" : "Cut"} {dash.caffeine.safeCutoffTime}
          </span>
          <TimePill
            icon="🌙"
            value={dash.settings.sleepTime ?? "23:00"}
            label={t.quick.editSleep}
            className="bg-sage-soft text-sage-ink"
            busy={busy}
            align="right"
            onSave={(sleepTime) => onSaveSettings({ sleepTime })}
          />
        </div>
      </div>

      {/* Visual 24h Day-Rhythm Strip */}
      <div className="relative mt-4 rounded-2xl bg-sand px-4 py-3 ring-1 ring-line">
        <div className="relative h-7">
          {/* base gradient track */}
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-sand-2" />
          {/* elapsed day fill */}
          <div
            className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-teal/50"
            style={{ width: `${nowPct}%` }}
          />
          {/* cutoff marker */}
          <div
            className="absolute top-0.5 h-6 w-px border-l border-dashed border-terra/30"
            style={{ left: `${cutoffPct}%` }}
            title={`${isVi ? "Mốc cắt caffeine" : "Caffeine cutoff"} ${dash.caffeine.safeCutoffTime}`}
          />
          {/* now pulsing indicator */}
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${nowPct}%` }}>
            <span className="block h-3.5 w-3.5 rounded-full bg-teal ring-2 ring-card shadow-sm" />
          </div>
          {/* plotted intake dots */}
          {dash.recentIntakes.map((it) => {
            const d = new Date(it.loggedAt);
            const left = posFor(d.getHours() * 60 + d.getMinutes());
            return (
              <span
                key={`dot-${it.id}`}
                title={`${d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} · ${drink(it.drinkType, it.label)} (${it.volumeMl}ml)`}
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card"
                style={{ left: `${left}%`, background: it.accentColor, boxShadow: `0 0 10px ${it.accentColor}` }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted">
          <span>{isVi ? "Sáng" : "Morning"}</span>
          <span>{isVi ? "Trưa" : "Noon"}</span>
          <span>{isVi ? "Chiều" : "Afternoon"}</span>
          <span>{isVi ? "Tối" : "Night"}</span>
        </div>
      </div>

      {dash.recentIntakes.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-teal/30 bg-teal-soft p-6 text-center">
          <Droplet size={22} className="text-teal-ink" />
          <p className="text-sm text-ink-2">{t.studio.empty}</p>
          <button
            type="button"
            onClick={onLogNow}
            className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-teal px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-deep"
          >
            <Plus size={13} /> {t.quick.logNow}
          </button>
        </div>
      ) : (
        <div className="relative mt-4">
          {/* Glowing vertical rail */}
          <span className="pointer-events-none absolute bottom-4 left-[19px] top-4 w-0.5 rounded-full bg-line" />
          <ul className="relative space-y-2.5">
            <AnimatePresence initial={false}>
              {dash.recentIntakes.map((it) => {
                const timeStr = new Date(it.loggedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
                const isCaff = it.caffeineMg > 0;
                return (
                  <motion.li
                    key={it.id}
                    layout
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24, height: 0, marginTop: 0 }}
                    className="group relative flex items-center gap-3 rounded-2xl border border-line bg-card px-3 py-2.5 transition hover:border-line hover:bg-sand"
                  >
                    {/* Glowing icon node on the vertical timeline */}
                    <span
                      className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ring-2 ring-card"
                      style={{ background: `${it.accentColor}26`, color: it.accentColor, boxShadow: `0 0 14px ${it.accentColor}40` }}
                    >
                      {isCaff ? <Coffee size={14} /> : <Droplet size={14} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-sand-2 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink">{timeStr}</span>
                        <p className="truncate text-sm font-semibold text-ink">{drink(it.drinkType, it.label)}</p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="rounded-full bg-teal-soft px-2 py-0.5 font-medium text-teal-ink">
                          +{it.volumeMl}ml <span className="text-teal-ink">(≈{it.effectiveHydrationMl}ml)</span>
                        </span>
                        {isCaff && (
                          <span className="rounded-full bg-terra-soft px-2 py-0.5 font-medium text-terra-ink">
                            ⚡ ~{it.caffeineMg}mg caffeine
                          </span>
                        )}
                        {(it.sugarG ?? 0) > 0 && (
                          <span className="rounded-full bg-coral-soft px-2 py-0.5 font-medium text-coral-ink">🍬 {t.desk.sugarG(it.sugarG ?? 0)}</span>
                        )}
                        <span className="rounded-full bg-honey-soft px-2 py-0.5 text-honey-ink">+5 🐚</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUndo(it.id)}
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-sand px-2.5 py-1.5 text-xs text-ink-2 transition hover:bg-coral-soft hover:text-coral-ink disabled:opacity-50"
                      aria-label={t.studio.undoAria(drink(it.drinkType, it.label))}
                    >
                      <Undo2 size={13} /> {t.studio.undo}
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}
    </div>
  );
}

export function WeeklyStreak({ dash }: { dash: DashboardViewModel }) {
  const days = dash.weeklyStreak;
  const { t } = useLanguage();
  const streak = (() => {
    let n = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].goalMet) n++;
      else if (!days[i].isToday) break;
    }
    return n;
  })();
  return (
    <div className="glass rounded-[26px] p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-semibold text-ink">{t.studio.weekly}</p>
        <span className="flex items-center gap-1 rounded-full bg-terra-soft px-2 py-0.5 text-xs font-semibold text-terra-ink">
          <Flame size={13} /> {t.studio.streak(streak)}
        </span>
      </div>
      <div className="mt-5 flex h-36 items-end justify-between gap-2">
        {days.map((d) => (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="relative flex h-24 w-full items-end overflow-hidden rounded-xl bg-sand">
              <motion.div
                className="w-full rounded-xl"
                style={{ background: d.goalMet ? "linear-gradient(to top, #0B7485, #3FB3C3)" : "linear-gradient(to top, #D9CFBC, #E9E1D1)" }}
                initial={false}
                animate={{ height: `${Math.min(100, d.hydrationPct)}%` }}
              />
              {d.goalMet && <Check size={12} className="absolute left-1/2 top-1.5 -translate-x-1/2 text-teal-ink" />}
            </div>
            <span className={`text-[11px] ${d.isToday ? "font-bold text-teal-ink" : "text-muted"}`}>{t.days[d.dayLabel] ?? d.dayLabel}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
