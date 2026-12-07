"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Coffee,
  Droplet,
  Eye,
  Flame,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Undo2,
  Waves,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BFF_URL, BffError, bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, DrinkType, LiveActivityViewModel, Snapshots, UserSettings } from "@/lib/types";
import { PhoneStudio, Segmented, type IslandMode, type PhoneScreen } from "./phone";
import { ACCENT, LangSwitch, Ring, caffeineTone, fmtMl } from "./ui";

const VOLUMES = [150, 250, 350, 500];

const STATE_COLOR: Record<DashboardViewModel["energy"]["state"], string> = {
  "Peak Flow": "#22D3EE",
  "Steady Rhythm": "#A78BFA",
  "Recharge Soon": "#F59E0B",
  "Low Battery": "#F43F5E",
};

type Toast = { id: number; text: string; tone: "ok" | "err" };

export default function Studio() {
  const [dash, setDash] = useState<DashboardViewModel | null>(null);
  const [live, setLive] = useState<LiveActivityViewModel | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState<"app" | "studio">("app");
  const [screen, setScreen] = useState<PhoneScreen>("app");
  const [mode, setMode] = useState<IslandMode>("compact");
  const { t, drink } = useLanguage();
  const errText = useCallback(
    (e: unknown) =>
      e instanceof BffError && e.code === "NETWORK_ERROR" ? t.studio.networkError(BFF_URL) : e instanceof BffError ? e.message : null,
    [t],
  );

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const load = useCallback(async () => {
    try {
      const [d, l] = await Promise.all([bff.dashboard(), bff.liveActivity()]);
      setDash(d);
      setLive(l);
      setLoadError(null);
    } catch (e) {
      setLoadError(e ?? new Error());
    }
  }, []);

  useEffect(() => {
    load();
    // Keep caffeine decay & countdowns fresh; the BFF owns the math.
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  /** Runs a write command and applies the snapshots it returns. */
  const run = useCallback(
    async <T extends Snapshots>(fn: () => Promise<T>, ok?: (r: T) => string) => {
      if (busy) return null;
      setBusy(true);
      try {
        const r = await fn();
        setDash(r.dashboard);
        setLive(r.liveActivity);
        if (ok) toast(ok(r));
        return r;
      } catch (e) {
        toast(errText(e) ?? t.studio.somethingWrong, "err");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [busy, toast, errText, t],
  );

  const logDrink = (type: DrinkType, ml: number) =>
    run(() => bff.logIntake(type, ml), (r) => t.studio.toastLogged(r.intake.volumeMl, drink(r.intake.drinkType, r.intake.label)));
  const quickWater = () => logDrink("water", 250);

  if (!dash || !live)
    return (
      <LoadingOrError
        error={loadError === null ? null : errText(loadError) ?? (loadError instanceof Error && loadError.message ? loadError.message : t.studio.unknownError)}
        onRetry={load}
      />
    );

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-40 top-1/3 h-[460px] w-[460px] rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full bg-amber-500/5 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070b14]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-sm text-slate-400 hover:text-white">
            <ArrowLeft size={16} />
            <span className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-cyan-400 via-violet-400 to-amber-400">
                <Waves size={15} className="text-slate-950" strokeWidth={2.6} />
              </span>
              PulseFlow
            </span>
          </Link>
          <div className="lg:hidden">
            <Segmented
              options={[
                { id: "app", label: t.studio.today },
                { id: "studio", label: t.studio.phoneTab },
              ]}
              value={tab}
              onChange={setTab}
              layoutKey="mobile-tab"
            />
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label={t.studio.openSettings}
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:py-10">
        <section className={`space-y-5 ${tab === "app" ? "" : "hidden lg:block"}`}>
          <EnergyHero dash={dash} />
          <div className="grid gap-4 md:grid-cols-3">
            <HydrationCard dash={dash} />
            <CaffeineCard dash={dash} />
            <EyeBreakCard
              dash={dash}
              soundEnabled={dash.settings.soundEnabled}
              onComplete={() => run(() => bff.completeEyeBreak(20), () => t.studio.toastEyeLogged)}
            />
          </div>
          <QuickLog dash={dash} busy={busy} onLog={logDrink} />
          <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
            <Timeline dash={dash} busy={busy} onUndo={(id) => run(() => bff.deleteIntake(id), () => t.studio.toastRemoved)} />
            <WeeklyStreak dash={dash} />
          </div>
        </section>

        <aside className={`lg:sticky lg:top-24 lg:self-start ${tab === "studio" ? "" : "hidden lg:block"}`}>
          <div className="mb-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300/80">{t.showcase.eyebrow}</p>
            <p className="mt-1 text-sm text-slate-400">{t.studio.studioSub} <code className="text-slate-300">/bff/v1/live-activity</code></p>
          </div>
          <PhoneStudio
            live={live}
            screen={screen}
            onScreenChange={setScreen}
            mode={mode}
            onModeChange={setMode}
            onQuickLog={quickWater}
            busy={busy}
            appScreen={<MiniApp dash={dash} />}
          />
          <SimulateControls
            busy={busy}
            enabled={live.enabled}
            onWater={quickWater}
            onEspresso={() => logDrink("espresso", 60)}
            onEyeBreak={() => run(() => bff.completeEyeBreak(20), () => t.studio.toastEyeDone)}
            onReset={() => {
              if (window.confirm(t.studio.confirmReset)) {
                run(() => bff.resetDay(), () => t.studio.toastReset);
              }
            }}
          />
        </aside>
      </main>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={dash.settings}
        busy={busy}
        onSave={(patch) => run(() => bff.updateSettings(patch), () => t.studio.toastSaved)}
      />
      <Toasts toasts={toasts} />
    </div>
  );
}

/* ---------------- Loading / error ---------------- */

function LoadingOrError({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const { t } = useLanguage();
  if (!error)
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <Loader2 className="animate-spin text-cyan-300" size={28} />
          <p className="text-sm">{t.studio.syncing}</p>
        </div>
      </div>
    );
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto text-amber-300" size={32} />
        <h1 className="mt-4 font-display text-xl font-semibold text-white">{t.studio.cantReach}</h1>
        <p className="mt-2 text-sm text-slate-400">{error}</p>
        <p className="mt-4 rounded-xl bg-black/30 px-3 py-2 font-mono text-xs text-slate-300">
          {t.studio.expectedAt} {BFF_URL} · {t.studio.startWith} <span className="text-cyan-300">npm run dev:backend</span>
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950">
            <RefreshCw size={15} /> {t.studio.retry}
          </button>
          <Link href="/" className="rounded-xl bg-white/5 px-4 py-2 text-sm text-white">{t.studio.backHome}</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Energy score with liquid wave ---------------- */

function LiquidOrb({ score, color, size = 200 }: { score: number; color: string; size?: number }) {
  const { t } = useLanguage();
  const level = Math.max(0, Math.min(100, score));
  const wave = (fill: string, cls: string, offset: number) => (
    <svg className={`${cls} absolute left-0 w-[200%]`} style={{ top: -10 + offset, height: 20 }} viewBox="0 0 200 20" preserveAspectRatio="none">
      <path d="M0 10 Q 25 0 50 10 T 100 10 T 150 10 T 200 10 V20 H0Z" fill={fill} />
    </svg>
  );
  return (
    <div
      className="relative overflow-hidden rounded-full ring-1 ring-white/10"
      style={{ width: size, height: size, background: "radial-gradient(circle at 30% 25%, rgb(255 255 255 / 0.08), rgb(7 11 20 / 0.9) 70%)", boxShadow: `0 0 80px -10px ${color}66` }}
    >
      <motion.div
        className="absolute inset-x-0 bottom-0"
        initial={false}
        animate={{ height: `${level}%` }}
        transition={{ type: "spring", stiffness: 40, damping: 14 }}
        style={{ background: `linear-gradient(to top, ${color}cc, ${color}55)` }}
      >
        {wave(`${color}55`, "animate-wave-slow", -4)}
        {wave(`${color}aa`, "animate-wave", 2)}
      </motion.div>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <motion.p key={level} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-6xl font-bold tabular-nums text-white drop-shadow">
            {level}
          </motion.p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">{t.studio.energy}</p>
        </div>
      </div>
    </div>
  );
}

function EnergyHero({ dash }: { dash: DashboardViewModel }) {
  const e = dash.energy;
  const color = STATE_COLOR[e.state] ?? ACCENT.hydra;
  const { t, tr } = useLanguage();
  const parts = [
    { l: t.studio.parts.hydration, v: e.hydrationPoints, max: 50, c: ACCENT.hydra },
    { l: t.studio.parts.eye, v: e.eyeBreakPoints, max: 25, c: ACCENT.eye },
    { l: t.studio.parts.caffeine, v: e.caffeinePoints, max: 25, c: ACCENT.caff },
  ];
  return (
    <div className="glass flex flex-col items-center gap-7 rounded-[32px] p-6 sm:flex-row sm:p-8">
      <LiquidOrb score={e.score} color={color} />
      <div className="w-full flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">{t.studio.scoreLabel}</p>
        <motion.h1 key={e.state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-2 font-display text-3xl font-semibold" style={{ color }}>
          {tr(e.state)}
        </motion.h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{tr(e.nextActionTip)}</p>
        <div className="mt-5 space-y-2.5">
          {parts.map((p) => (
            <div key={p.l} className="flex items-center gap-3 text-xs">
              <span className="w-20 truncate text-slate-400">{p.l}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                <motion.div className="h-full rounded-full" style={{ background: p.c }} initial={false} animate={{ width: `${(p.v / p.max) * 100}%` }} />
              </div>
              <span className="w-12 text-right tabular-nums text-slate-300">
                {p.v}/{p.max}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Pillar cards ---------------- */

function Card({ children, accent }: { children: React.ReactNode; accent: string }) {
  return (
    <div className="glass relative overflow-hidden rounded-[26px] p-5">
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl" style={{ background: `${accent}22` }} />
      <div className="relative">{children}</div>
    </div>
  );
}

function HydrationCard({ dash }: { dash: DashboardViewModel }) {
  const h = dash.hydration;
  const { t } = useLanguage();
  return (
    <Card accent={ACCENT.hydra}>
      <p className="flex items-center gap-2 text-sm font-medium text-cyan-300"><Droplet size={16} /> {t.studio.hydration}</p>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">
        {fmtMl(h.effectiveHydrationMl)}
        <span className="text-base font-normal text-slate-400"> / {fmtMl(h.goalMl)} ml</span>
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/5">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-300" initial={false} animate={{ width: `${Math.min(100, h.percent)}%` }} transition={{ type: "spring", stiffness: 70, damping: 16 }} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-slate-500">{t.studio.poured}</dt><dd className="tabular-nums text-slate-200">{fmtMl(h.rawVolumeMl)} ml</dd></div>
        <div><dt className="text-slate-500">{t.studio.stillToGo}</dt><dd className="tabular-nums text-slate-200">{fmtMl(h.remainingMl)} ml</dd></div>
        <div className="col-span-2"><dt className="text-slate-500">{t.studio.nextSip}</dt><dd className="text-slate-200">{t.studio.inMin(h.nextReminderInMin)}</dd></div>
      </dl>
    </Card>
  );
}

function DecayCurve({ points, limit }: { points: DashboardViewModel["caffeine"]["decayCurve"]; limit: number }) {
  const w = 240;
  const h = 70;
  const max = Math.max(50, limit * 0.5, ...points.map((p) => p.mg));
  const xy = points.map((p, i) => [(i / Math.max(1, points.length - 1)) * w, h - (p.mg / max) * (h - 6) - 2] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const safeY = h - (50 / max) * (h - 6) - 2;
  const { t, tr } = useLanguage();
  return (
    <svg viewBox={`0 0 ${w} ${h + 14}`} className="w-full" role="img" aria-label={t.studio.decayAria}>
      <defs>
        <linearGradient id="decay" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#F59E0B" stopOpacity="0.4" />
          <stop offset="1" stopColor="#F59E0B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={safeY} y2={safeY} stroke="#A78BFA" strokeOpacity="0.5" strokeDasharray="3 3" />
      {xy.length > 1 && (
        <>
          <motion.path d={`${d} L${w} ${h} L0 ${h}Z`} fill="url(#decay)" initial={false} animate={{ d: `${d} L${w} ${h} L0 ${h}Z` }} />
          <motion.path d={d} fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" initial={false} animate={{ d }} />
        </>
      )}
      {points.map((p, i) => (
        <text key={p.hourOffset} x={xy[i][0]} y={h + 12} fontSize="9" fill="#64748b" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>
          {tr(p.label)}
        </text>
      ))}
    </svg>
  );
}

function CaffeineCard({ dash }: { dash: DashboardViewModel }) {
  const c = dash.caffeine;
  const tone = caffeineTone[c.status];
  const { t } = useLanguage();
  return (
    <Card accent={ACCENT.caff}>
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-300"><Coffee size={16} /> {t.studio.activeCaffeine}</p>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${tone.color}22`, color: tone.color }}>{t.caffeine[c.status]}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">
        {c.activeCaffeineMg}
        <span className="text-base font-normal text-slate-400"> mg</span>
      </p>
      <div className="mt-2"><DecayCurve points={c.decayCurve} limit={c.limitMg} /></div>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-slate-500">{t.studio.atTime(c.sleepTime)}</dt><dd className="tabular-nums text-slate-200">{c.projectedAtBedtimeMg} mg</dd></div>
        <div><dt className="text-slate-500">{t.studio.lastSafe}</dt><dd className="tabular-nums text-slate-200">{c.safeCutoffTime}</dd></div>
        <div className="col-span-2"><dt className="text-slate-500">{t.studio.loggedToday}</dt><dd className="tabular-nums text-slate-200">{c.totalLoggedMg} / {c.limitMg} mg</dd></div>
      </dl>
    </Card>
  );
}

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.5);
  } catch {
    /* audio unavailable */
  }
}

function fmtClock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function EyeBreakCard({ dash, onComplete, soundEnabled }: { dash: DashboardViewModel; onComplete: () => Promise<unknown>; soundEnabled: boolean }) {
  const eb = dash.eyeBreak;
  // Local display tick between BFF refreshes.
  const [nextSec, setNextSec] = useState(eb.nextBreakInSec);
  useEffect(() => setNextSec(eb.nextBreakInSec), [eb.nextBreakInSec, eb.completedToday]);
  useEffect(() => {
    const t = setInterval(() => setNextSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  // Deadline-based so throttled/background timers can't stretch the 20 seconds.
  const [endAt, setEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const left = endAt === null ? null : Math.max(0, Math.ceil((endAt - now) / 1000));
  const setLeft = (v: number | null) => {
    const t = Date.now();
    setNow(t);
    setEndAt(v === null ? null : t + v * 1000);
  };
  const completing = useRef(false);
  const done = useRef({ onComplete, soundEnabled });
  done.current = { onComplete, soundEnabled };
  useEffect(() => {
    if (endAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endAt]);
  useEffect(() => {
    if (left !== 0 || completing.current) return;
    completing.current = true;
    if (done.current.soundEnabled) beep();
    done.current.onComplete().finally(() => {
      completing.current = false;
      setEndAt(null);
    });
  }, [left]);

  const running = left !== null;
  const { t } = useLanguage();
  return (
    <Card accent={ACCENT.eye}>
      <p className="flex items-center gap-2 text-sm font-medium text-violet-300"><Eye size={16} /> {t.studio.eyeTitle}</p>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={running ? left / 20 : 1 - nextSec / Math.max(1, eb.intervalMin * 60)} size={76} stroke={6} color={ACCENT.eye}>
          <span className="font-display text-lg font-semibold tabular-nums text-white">{running ? left : fmtClock(nextSec)}</span>
        </Ring>
        <div className="text-xs">
          <p className="text-slate-400">{running ? t.studio.lookAway : nextSec === 0 ? t.studio.dueNow : t.studio.untilNext}</p>
          <div className="mt-2 flex flex-wrap gap-1" aria-label={t.studio.breaksAria(eb.completedToday, eb.targetToday)}>
            {Array.from({ length: eb.targetToday }, (_, i) => (
              <span key={i} className={`h-2 w-2 rounded-full ${i < eb.completedToday ? "bg-violet-400" : "bg-white/10"}`} />
            ))}
          </div>
          <p className="mt-1 tabular-nums text-slate-500">{t.studio.todayCount(eb.completedToday, eb.targetToday)}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => (running ? setLeft(null) : setLeft(20))}
        disabled={running && left === 0}
        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
          running ? "bg-white/5 text-slate-300 hover:bg-white/10" : "bg-violet-400 text-slate-950 hover:bg-violet-300"
        }`}
      >
        {running ? <><X size={15} /> {t.studio.cancel}</> : <><Play size={15} /> {t.studio.startEye}</>}
      </button>
    </Card>
  );
}

/* ---------------- Quick log ---------------- */

function QuickLog({ dash, busy, onLog }: { dash: DashboardViewModel; busy: boolean; onLog: (t: DrinkType, ml: number) => void }) {
  const [vol, setVol] = useState(250);
  const { t, drink } = useLanguage();
  return (
    <div className="glass rounded-[26px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-lg font-semibold text-white">{t.studio.quickLog}</p>
        <div className="flex gap-1 rounded-full bg-black/30 p-1">
          {VOLUMES.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVol(v)}
              className={`rounded-full px-3 py-1 text-xs font-medium tabular-nums transition ${vol === v ? "bg-white text-slate-950" : "text-slate-400 hover:text-white"}`}
            >
              {v}ml
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {dash.drinkCatalog.map((d) => (
          <motion.button
            key={d.type}
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={busy}
            onClick={() => onLog(d.type, vol)}
            className="group relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.03] p-3 text-left transition hover:border-white/20 disabled:opacity-50"
          >
            <span className="absolute inset-x-0 bottom-0 h-1 transition-all group-hover:h-full group-hover:opacity-20" style={{ background: d.accentColor }} />
            <span className="relative flex items-center gap-1.5 text-xs font-semibold" style={{ color: d.accentColor }}>
              {d.defaultCaffeineMg > 0 ? <Coffee size={13} /> : <Droplet size={13} />} ×{d.hydrationFactor.toFixed(2)}
            </span>
            <span className="relative mt-1.5 block text-[13px] font-medium leading-tight text-white">{drink(d.type, d.label)}</span>
            <span className="relative mt-0.5 flex items-center gap-1 text-[11px] text-slate-400"><Plus size={10} /> {vol}ml</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Timeline & streak ---------------- */

function Timeline({ dash, busy, onUndo }: { dash: DashboardViewModel; busy: boolean; onUndo: (id: string) => void }) {
  const { t, drink, locale } = useLanguage();
  return (
    <div className="glass rounded-[26px] p-5">
      <p className="font-display text-lg font-semibold text-white">{t.studio.timeline}</p>
      {dash.recentIntakes.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">
          {t.studio.empty}
        </p>
      ) : (
        <ul className="relative mt-4 space-y-2">
          <AnimatePresence initial={false}>
            {dash.recentIntakes.map((it) => (
              <motion.li
                key={it.id}
                layout
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24, height: 0, marginTop: 0 }}
                className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5"
              >
                <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: it.accentColor }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{drink(it.drinkType, it.label)}</p>
                  <p className="text-[11px] tabular-nums text-slate-400">
                    {new Date(it.loggedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} · {t.studio.absorbed(it.volumeMl, it.effectiveHydrationMl)}
                    {it.caffeineMg > 0 && <span className="text-amber-300"> · {it.caffeineMg}mg</span>}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onUndo(it.id)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
                  aria-label={t.studio.undoAria(drink(it.drinkType, it.label))}
                >
                  <Undo2 size={13} /> {t.studio.undo}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function WeeklyStreak({ dash }: { dash: DashboardViewModel }) {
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
        <p className="font-display text-lg font-semibold text-white">{t.studio.weekly}</p>
        <span className="flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-xs font-semibold text-amber-300">
          <Flame size={13} /> {t.studio.streak(streak)}
        </span>
      </div>
      <div className="mt-5 flex h-36 items-end justify-between gap-2">
        {days.map((d) => (
          <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="relative flex h-24 w-full items-end overflow-hidden rounded-xl bg-white/5">
              <motion.div
                className="w-full rounded-xl"
                style={{ background: d.goalMet ? "linear-gradient(to top, #0891b2, #22d3ee)" : "linear-gradient(to top, #334155, #64748b)" }}
                initial={false}
                animate={{ height: `${Math.min(100, d.hydrationPct)}%` }}
              />
              {d.goalMet && <Check size={12} className="absolute left-1/2 top-1.5 -translate-x-1/2 text-cyan-200" />}
            </div>
            <span className={`text-[11px] ${d.isToday ? "font-bold text-cyan-300" : "text-slate-500"}`}>{t.days[d.dayLabel] ?? d.dayLabel}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Studio extras ---------------- */

function MiniApp({ dash }: { dash: DashboardViewModel }) {
  const color = STATE_COLOR[dash.energy.state] ?? ACCENT.hydra;
  const { tr } = useLanguage();
  return (
    <div className="flex flex-col items-center text-white">
      <LiquidOrb score={dash.energy.score} color={color} size={150} />
      <p className="mt-3 font-display text-lg font-semibold" style={{ color }}>{tr(dash.energy.state)}</p>
      <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center text-[11px]">
        <div className="glass rounded-xl p-2"><Droplet size={13} className="mx-auto text-cyan-300" /><p className="mt-1 tabular-nums">{dash.hydration.percent}%</p></div>
        <div className="glass rounded-xl p-2"><Coffee size={13} className="mx-auto text-amber-300" /><p className="mt-1 tabular-nums">{dash.caffeine.activeCaffeineMg}mg</p></div>
        <div className="glass rounded-xl p-2"><Eye size={13} className="mx-auto text-violet-300" /><p className="mt-1 tabular-nums">{dash.eyeBreak.completedToday}/{dash.eyeBreak.targetToday}</p></div>
      </div>
    </div>
  );
}

function SimulateControls(p: { busy: boolean; enabled: boolean; onWater: () => void; onEspresso: () => void; onEyeBreak: () => void; onReset: () => void }) {
  const btn = "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition disabled:opacity-50";
  const { t } = useLanguage();
  return (
    <div className="glass mx-auto mt-6 max-w-[360px] rounded-[22px] p-4">
      <p className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
        <span className="flex items-center gap-1.5"><Smartphone size={13} /> {t.studio.simulate}</span>
        {!p.enabled && <span className="normal-case tracking-normal text-amber-300">{t.studio.liveOff}</span>}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={p.busy} onClick={p.onWater} className={`${btn} bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/25`}><Droplet size={14} /> {t.studio.water}</button>
        <button type="button" disabled={p.busy} onClick={p.onEspresso} className={`${btn} bg-amber-400/15 text-amber-200 hover:bg-amber-400/25`}><Coffee size={14} /> {t.studio.espresso}</button>
        <button type="button" disabled={p.busy} onClick={p.onEyeBreak} className={`${btn} bg-violet-400/15 text-violet-200 hover:bg-violet-400/25`}><Eye size={14} /> {t.studio.completeEye}</button>
        <button type="button" disabled={p.busy} onClick={p.onReset} className={`${btn} bg-rose-400/10 text-rose-200 hover:bg-rose-400/20`}><RotateCcw size={14} /> {t.studio.reset}</button>
      </div>
    </div>
  );
}

/* ---------------- Settings ---------------- */

type SettingsCopy = ReturnType<typeof useLanguage>["t"]["settings"];
const NUMERIC: Array<{ key: keyof UserSettings; label: keyof SettingsCopy; min: number; max: number; step: number; unit: "ml" | "mg" | "min" }> = [
  { key: "dailyWaterGoalMl", label: "goal", min: 500, max: 6000, step: 100, unit: "ml" },
  { key: "caffeineLimitMg", label: "cafLimit", min: 50, max: 600, step: 10, unit: "mg" },
  { key: "eyeBreakIntervalMin", label: "eyeCycle", min: 5, max: 60, step: 1, unit: "min" },
  { key: "reminderIntervalMin", label: "reminder", min: 15, max: 180, step: 5, unit: "min" },
];

function Toggle({ checked, onChange, label, sub, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub: string; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.03] p-4">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        <span className="block text-xs text-slate-400">{sub}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-cyan-400" : "bg-white/15"} disabled:opacity-50`}
      >
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow ${checked ? "right-1" : "left-1"}`} />
      </button>
    </div>
  );
}

function SettingsDrawer({
  open,
  onClose,
  settings,
  busy,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  settings: UserSettings;
  busy: boolean;
  onSave: (patch: Partial<UserSettings>) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState(settings);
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
          <motion.div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t.settings.title}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0a0f1b]/95 backdrop-blur-xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
              <p className="font-display text-lg font-semibold text-white">{t.settings.title}</p>
              <button type="button" onClick={onClose} aria-label={t.settings.close} className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-slate-300 hover:text-white">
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
                <div key={f.key} className="rounded-2xl bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor={f.key} className="font-medium text-white">{t.settings[f.label] as string}</label>
                    <span className="tabular-nums text-cyan-300">{fmtMl(draft[f.key] as number)} {f.unit === "min" ? t.settings.minUnit : f.unit}</span>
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
                </div>
              ))}
              <div className="flex items-center justify-between rounded-2xl bg-white/[0.03] p-4">
                <label htmlFor="sleepTime" className="text-sm font-medium text-white">{t.settings.bedtime}</label>
                <input
                  id="sleepTime"
                  type="time"
                  value={draft.sleepTime}
                  onChange={(e) => e.target.value && setDraft({ ...draft, sleepTime: e.target.value })}
                  className="rounded-lg bg-black/40 px-3 py-1.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-cyan-300"
                />
              </div>
              <p className="flex items-start gap-2 text-xs text-slate-500">
                <Zap size={13} className="mt-0.5 shrink-0 text-cyan-300" /> {t.settings.bedtimeNote}
              </p>
            </div>
            <div className="border-t border-white/5 px-6 py-4">
              <button
                type="button"
                disabled={busy || changed.filter((k) => k !== "liveActivityEnabled").length === 0}
                onClick={save}
                className="w-full rounded-xl bg-cyan-300 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-40"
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

function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className={`glass flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm ${t.tone === "err" ? "text-rose-200" : "text-white"}`}
          >
            {t.tone === "err" ? <AlertTriangle size={15} className="text-rose-300" /> : <Check size={15} className="text-emerald-300" />}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
