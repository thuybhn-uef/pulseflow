"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, Droplet, Headphones, Pause, Play, Plus, RotateCcw, Target, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { CHANNELS, PRESETS, Soundscape, type Mix } from "@/lib/soundscapes";
import type { DailyTaskRecord, DashboardViewModel, SugarStatus } from "@/lib/types";
import { FALLBACK_COMPANION, OttiSvg } from "./otti";
import { Ring, caffeineTone } from "./ui";

export function fmtClock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------------- Sugar ---------------- */

export const SUGAR_COLOR: Record<SugarStatus, string> = { low: "#34D399", moderate: "#F59E0B", crash_risk: "#F43F5E" };

/** dash.sugar from the BFF, or a contract-identical estimate from intakes if an older BFF omits it. */
export function sugarOf(dash: DashboardViewModel): NonNullable<DashboardViewModel["sugar"]> {
  if (dash.sugar) return dash.sugar;
  const total = dash.recentIntakes.reduce((a, i) => a + (i.sugarG ?? 0), 0);
  return { totalSugarG: total, limitG: 36, status: total > 36 ? "crash_risk" : total > 18 ? "moderate" : "low" };
}

export function SugarPill({ dash }: { dash: DashboardViewModel }) {
  const { t } = useLanguage();
  const s = sugarOf(dash);
  const c = SUGAR_COLOR[s.status];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-[11px]" style={{ background: `${c}14`, boxShadow: `inset 0 0 0 1px ${c}33` }}>
      <span className="font-semibold text-slate-200">🍬 {t.desk.sugarTitle}</span>
      <span className="tabular-nums text-slate-300">
        ~{s.totalSugarG}g / {s.limitG}g
      </span>
      <span className="ml-auto rounded-full px-2 py-0.5 font-semibold" style={{ background: `${c}26`, color: c }}>
        {t.desk.sugarStatus[s.status]}
      </span>
    </div>
  );
}

/* ---------------- Focus timer (deadline-based, survives throttled tabs) ---------------- */

export type FocusTimer = ReturnType<typeof useFocusTimer>;

export function useFocusTimer(onDone: (elapsedSec: number) => void) {
  const [s, setS] = useState<{ total: number; endAt: number | null; left: number } | null>(null);
  const [now, setNow] = useState(0);
  const remaining = !s ? 0 : s.endAt === null ? s.left : Math.max(0, Math.ceil((s.endAt - now) / 1000));
  const cb = useRef(onDone);
  cb.current = onDone;

  useEffect(() => {
    if (!s?.endAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [s?.endAt]);

  const finish = useCallback((elapsed: number) => {
    setS(null);
    cb.current(elapsed);
  }, []);

  useEffect(() => {
    if (s?.endAt && remaining === 0) finish(s.total);
  }, [remaining, s, finish]);

  const at = (sec: number) => {
    const n = Date.now();
    setNow(n);
    return n + sec * 1000;
  };
  return {
    total: s?.total ?? 0,
    remaining,
    active: s !== null,
    running: !!s?.endAt,
    start: (sec: number) => setS({ total: sec, endAt: at(sec), left: sec }),
    pause: () => s?.endAt && setS({ ...s, endAt: null, left: remaining }),
    resume: () => s && !s.endAt && setS({ ...s, endAt: at(s.left) }),
    reset: () => setS(null),
    finishEarly: () => s && finish(s.total - remaining),
  };
}

const PRESET_MIN = [15, 25, 50];

export function FocusDeskCard({ timer, task, dash }: { timer: FocusTimer; task: DailyTaskRecord | null; dash: DashboardViewModel }) {
  const { t } = useLanguage();
  const [preset, setPreset] = useState(25 * 60);
  const shown = timer.active ? timer.remaining : preset;
  const elapsed = timer.total - timer.remaining;
  const btn = "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition disabled:opacity-40";
  const f = dash.focus;
  return (
    <div className={`glass relative overflow-hidden rounded-[26px] p-5 transition ${timer.running ? "ring-1 ring-violet-400/40" : ""}`}>
      <div className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl ${timer.running ? "bg-violet-500/25" : "bg-violet-500/10"}`} />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Headphones size={18} className="text-violet-300" /> {t.desk.focusTitle}
          </p>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${timer.running ? "bg-violet-400/20 text-violet-200" : "bg-white/5 text-slate-400"}`}>
            {timer.running ? t.desk.running : timer.active ? t.desk.paused : t.desk.ready}
          </span>
        </div>
        <p className="text-xs text-slate-400">{t.desk.focusSub}</p>

        <div className="mt-4 flex items-center gap-4">
          <Ring value={timer.active ? timer.remaining / Math.max(1, timer.total) : 1} size={104} stroke={7} color="#A78BFA">
            <span className="font-display text-2xl font-bold tabular-nums text-white">{fmtClock(shown)}</span>
          </Ring>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {PRESET_MIN.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={timer.active}
                  aria-pressed={preset === m * 60}
                  onClick={() => setPreset(m * 60)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${preset === m * 60 ? "bg-violet-300 text-slate-950" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
                >
                  {m}m
                </button>
              ))}
              <button
                type="button"
                disabled={timer.active}
                aria-pressed={preset === 60}
                onClick={() => setPreset(60)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-40 ${preset === 60 ? "bg-amber-300 text-slate-950" : "bg-amber-400/10 text-amber-200 hover:bg-amber-400/20"}`}
              >
                ⚡ {t.desk.demo}
              </button>
            </div>
            <p className={`flex items-center gap-1.5 truncate text-xs ${task ? "text-cyan-200" : "text-slate-500"}`}>
              <Target size={13} className="shrink-0" /> <span className="truncate">{task ? t.desk.linked(task.title) : t.desk.noTask}</span>
            </p>
            {f && <p className="text-[11px] tabular-nums text-slate-500">{t.desk.todayStats(f.completedSessionsToday, f.totalFocusMinutesToday)}</p>}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {!timer.active ? (
            <button type="button" onClick={() => timer.start(preset)} className={`${btn} col-span-3 bg-violet-400 text-slate-950 hover:bg-violet-300`}>
              <Play size={15} /> {t.desk.start} {fmtClock(preset)}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={timer.running ? timer.pause : timer.resume}
                className={`${btn} ${timer.running ? "bg-white/10 text-white hover:bg-white/15" : "bg-violet-400 text-slate-950 hover:bg-violet-300"}`}
              >
                {timer.running ? <><Pause size={15} /> {t.desk.pause}</> : <><Play size={15} /> {t.desk.resume}</>}
              </button>
              <button type="button" onClick={timer.reset} className={`${btn} bg-white/5 text-slate-300 hover:bg-white/10`}>
                <RotateCcw size={15} /> {t.desk.reset}
              </button>
              <button
                type="button"
                disabled={elapsed < 60}
                title={elapsed < 60 ? t.desk.finishEarlyHint : undefined}
                onClick={timer.finishEarly}
                className={`${btn} bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25`}
              >
                <Check size={15} /> {t.desk.finishEarly}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function BreakNudge({ onWater, onStretch, onDismiss, busy }: { onWater: () => void; onStretch: () => void; onDismiss: () => void; busy: boolean }) {
  const { t } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-[22px] bg-gradient-to-r from-violet-500/20 via-cyan-500/15 to-emerald-500/15 px-4 py-3 ring-1 ring-violet-300/30"
    >
      <span className="text-2xl" aria-hidden>
        🦦
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-semibold text-white">{t.desk.nudgeTitle}</p>
        <p className="text-xs text-slate-300">{t.desk.nudgeBody}</p>
      </div>
      <button type="button" disabled={busy} onClick={onWater} className="flex items-center gap-1 rounded-xl bg-cyan-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-50">
        <Droplet size={13} /> {t.desk.nudgeWater}
      </button>
      <button type="button" onClick={onStretch} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">
        🧘 {t.desk.nudgeStretch}
      </button>
      <button type="button" onClick={onDismiss} aria-label={t.desk.dismiss} className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white">
        <X size={15} />
      </button>
    </motion.div>
  );
}

/* ---------------- Today's Top 3 ---------------- */

const BURST = ["🎉", "🐚", "✨", "🐚", "🎊", "✨", "🐚"];

export function TopTasksCard({
  tasks,
  selectedId,
  onSelect,
  onAdd,
  onToggle,
  onDelete,
  busy,
}: {
  tasks: DailyTaskRecord[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: (title: string) => Promise<boolean>;
  onToggle: (task: DailyTaskRecord) => Promise<boolean>;
  onDelete: (task: DailyTaskRecord) => void;
  busy: boolean;
}) {
  const { t } = useLanguage();
  const [title, setTitle] = useState("");
  const [burst, setBurst] = useState<{ id: string; n: number } | null>(null);
  const full = tasks.length >= 3;
  const trimmed = title.trim();
  return (
    <div className="glass relative overflow-hidden rounded-[26px] p-5">
      <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-lg font-semibold text-white">✅ {t.desk.tasksTitle}</p>
          <span className="rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-200">
            {tasks.filter((x) => x.done).length}/{Math.max(3, tasks.length)}
          </span>
        </div>
        <p className="text-xs text-slate-400">{t.desk.tasksSub}</p>

        <ul className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {tasks.map((task) => {
              const sel = selectedId === task.id;
              return (
                <motion.li
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 20, height: 0 }}
                  className={`relative flex items-center gap-2 rounded-2xl border px-3 py-2 transition ${sel ? "border-violet-300/50 bg-violet-400/10" : "border-white/5 bg-white/[0.03]"}`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={task.done}
                    aria-label={t.desk.toggleAria(task.title)}
                    disabled={busy}
                    onClick={async () => {
                      if ((await onToggle(task)) && !task.done) setBurst({ id: task.id, n: Date.now() });
                    }}
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg ring-1 transition disabled:opacity-50 ${task.done ? "bg-emerald-400 text-slate-950 ring-emerald-300" : "ring-white/20 hover:ring-emerald-300"}`}
                  >
                    {task.done && <Check size={14} strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm ${task.done ? "text-slate-500 line-through" : "text-white"}`}>{task.title}</p>
                    {task.focusMinutes > 0 && <p className="text-[10px] tabular-nums text-violet-300/80">🎯 {t.desk.focusMin(task.focusMinutes)}</p>}
                  </div>
                  {!task.done && (
                    <button
                      type="button"
                      aria-pressed={sel}
                      onClick={() => onSelect(sel ? null : task.id)}
                      className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${sel ? "bg-violet-300 text-slate-950" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
                    >
                      <Target size={12} /> {sel ? t.desk.focusing : t.desk.focusThis}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDelete(task)}
                    aria-label={t.desk.deleteAria(task.title)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                  {burst?.id === task.id && (
                    <span key={burst.n} className="pointer-events-none absolute left-4 top-1/2" aria-hidden>
                      {BURST.map((e, i) => (
                        <motion.span
                          key={i}
                          className="absolute text-base"
                          initial={{ opacity: 1, x: 0, y: 0, scale: 0.4 }}
                          animate={{ opacity: 0, x: Math.cos((i / BURST.length) * Math.PI * 2) * 70, y: Math.sin((i / BURST.length) * Math.PI * 2) * 40 - 20, scale: 1.2 }}
                          transition={{ duration: 1.1, ease: "easeOut" }}
                        >
                          {e}
                        </motion.span>
                      ))}
                    </span>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {tasks.length === 0 && <p className="mt-3 rounded-2xl border border-dashed border-white/10 p-3 text-center text-xs text-slate-500">{t.desk.emptyTasks}</p>}

        {full ? (
          <p className="mt-3 text-center text-[11px] text-slate-500">{t.desk.full}</p>
        ) : (
          <form
            className="mt-3 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (trimmed && (await onAdd(trimmed))) setTitle("");
            }}
          >
            <input
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.desk.addPlaceholder}
              aria-label={t.desk.addPlaceholder}
              className="min-w-0 flex-1 rounded-xl bg-black/40 px-3 py-2 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-slate-500 focus:ring-emerald-300"
            />
            <button type="submit" disabled={busy || !trimmed} className="flex items-center gap-1 rounded-xl bg-emerald-300 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-200 disabled:opacity-40">
              <Plus size={14} /> {t.desk.add}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------------- Soundscapes mixer ---------------- */

const CH_ICON: Record<(typeof CHANNELS)[number], string> = { ocean: "🌊", rain: "🌧", brown: "🟤", pad: "🎹" };

export function SoundscapeMixer() {
  const { t } = useLanguage();
  const engine = useRef<Soundscape | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mix, setMix] = useState<Mix>(PRESETS.deepCode);
  useEffect(() => () => engine.current?.dispose(), []);
  useEffect(() => engine.current?.setMix(mix), [mix]);

  const toggle = async (on = !playing) => {
    engine.current ??= new Soundscape();
    try {
      await engine.current.setPlaying(on);
      engine.current.setMix(mix);
      setPlaying(on);
    } catch {
      /* audio unavailable */
    }
  };
  return (
    <div className="glass rounded-[26px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-white">🎧 {t.desk.soundTitle}</p>
          <p className="text-xs text-slate-400">{t.desk.soundSub}</p>
        </div>
        <button
          type="button"
          aria-pressed={playing}
          onClick={() => toggle()}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${playing ? "bg-white/10 text-white hover:bg-white/15" : "bg-cyan-300 text-slate-950 hover:bg-cyan-200"}`}
        >
          {playing ? <><VolumeX size={15} /> {t.desk.mute}</> : <><Volume2 size={15} /> {t.desk.play}</>}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setMix(PRESETS[p]);
              if (!playing) toggle(true);
            }}
            className="rounded-full bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            {t.desk.presets[p]}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {CHANNELS.map((ch) => (
          <label key={ch} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
            <span className="w-32 shrink-0">
              {CH_ICON[ch]} {t.desk.channels[ch]}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(mix[ch] * 100)}
              onChange={(e) => setMix({ ...mix, [ch]: Number(e.target.value) / 100 })}
              aria-label={t.desk.volumeAria(t.desk.channels[ch])}
              className="w-full"
            />
            <span className="w-8 text-right tabular-nums text-slate-500">{Math.round(mix[ch] * 100)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Share card (Spotify-Wrapped style) ---------------- */

export function ShareCardModal({ open, onClose, dash }: { open: boolean; onClose: () => void; dash: DashboardViewModel }) {
  const { t, locale } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const c = dash.companion ?? FALLBACK_COMPANION;
  const tasks = dash.tasks ?? [];
  const sugar = sugarOf(dash);
  const doneCount = tasks.filter((x) => x.done).length;
  const date = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const stats = [
    { icon: "🎯", label: t.desk.focusLabel, value: `${dash.focus?.totalFocusMinutesToday ?? 0}′`, color: "#A78BFA" },
    { icon: "✅", label: t.desk.topDone, value: `${doneCount}/${Math.max(3, tasks.length)}`, color: "#34D399" },
    { icon: "💧", label: t.desk.hydration, value: `${dash.hydration.percent}%`, color: "#22D3EE" },
    { icon: "☕", label: t.desk.caffeine, value: `${dash.caffeine.totalLoggedMg}mg · ${t.caffeine[dash.caffeine.status]}`, color: caffeineTone[dash.caffeine.status].color },
    { icon: "🍬", label: t.desk.sugar, value: `${sugar.totalSugarG}g · ${t.desk.sugarStatus[sugar.status]}`, color: SUGAR_COLOR[sugar.status] },
  ];
  const text = t.desk.shareText({
    date,
    focus: dash.focus?.totalFocusMinutesToday ?? 0,
    done: doneCount,
    total: Math.max(3, tasks.length),
    hyd: dash.hydration.percent,
    caff: stats[3].value,
    sugar: stats[4].value,
    shells: c.shells,
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const download = async () => {
    const W = 1080;
    const H = 1350;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d");
    if (!g) return;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#1e1b4b");
    bg.addColorStop(0.5, "#0e7490");
    bg.addColorStop(1, "#7c2d12");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,0.08)";
    g.beginPath();
    g.arc(W - 120, 160, 260, 0, Math.PI * 2);
    g.fill();

    const svg = cardRef.current?.querySelector("svg");
    if (svg) {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", "420");
      clone.setAttribute("height", "420");
      const img = new Image();
      await new Promise<void>((res) => {
        img.onload = () => res();
        img.onerror = () => res();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
      });
      if (img.complete && img.naturalWidth) g.drawImage(img, W - 470, 40, 420, 420);
    }

    const font = "system-ui, -apple-system, 'Segoe UI', sans-serif";
    g.fillStyle = "#e0f2fe";
    g.font = `600 34px ${font}`;
    g.fillText("PulseFlow · Otti", 72, 110);
    g.fillStyle = "#ffffff";
    g.font = `800 72px ${font}`;
    wrap(g, t.desk.shareTitle, 72, 210, 560, 84);
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.font = `500 32px ${font}`;
    g.fillText(date, 72, 420);

    stats.forEach((s, i) => {
      const y = 500 + i * 150;
      g.fillStyle = "rgba(0,0,0,0.28)";
      roundRect(g, 60, y, W - 120, 128, 32);
      g.fill();
      g.fillStyle = s.color;
      g.fillRect(60, y + 24, 8, 80);
      g.font = `48px ${font}`;
      g.fillText(s.icon, 100, y + 82);
      g.fillStyle = "rgba(255,255,255,0.72)";
      g.font = `500 30px ${font}`;
      g.fillText(s.label, 180, y + 56);
      g.fillStyle = "#ffffff";
      g.font = `700 42px ${font}`;
      g.fillText(s.value, 180, y + 104);
    });
    g.fillStyle = "rgba(255,255,255,0.6)";
    g.font = `500 28px ${font}`;
    g.fillText(`🐚 ${c.shells} · ${t.otti.level(c.level)}`, 72, H - 60);

    const a = document.createElement("a");
    a.download = `pulseflow-otti-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = cv.toDataURL("image/png");
    a.click();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[58] grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t.desk.shareTitle}
            initial={{ y: 30, scale: 0.94, rotate: -1.5 }}
            animate={{ y: 0, scale: 1, rotate: 0 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm"
          >
            <div ref={cardRef} className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-indigo-950 via-cyan-800 to-orange-900 p-6 shadow-2xl ring-1 ring-white/15">
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
              <div className="relative flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-100/80">PulseFlow · Otti</p>
                  <p className="mt-1 font-display text-2xl font-extrabold leading-tight text-white">{t.desk.shareTitle}</p>
                  <p className="mt-1 text-xs capitalize text-white/70">{date}</p>
                </div>
                <OttiSvg mood={c.mood} accessory={c.equippedAccessory} size={110} />
              </div>
              <div className="relative mt-4 space-y-2">
                {stats.map((s, i) => (
                  <motion.div
                    key={s.label}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.07 }}
                    className="flex items-center gap-3 rounded-2xl bg-black/25 px-3 py-2.5"
                    style={{ boxShadow: `inset 3px 0 0 ${s.color}` }}
                  >
                    <span className="text-xl">{s.icon}</span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-white/65">{s.label}</p>
                      <p className="truncate font-display text-base font-bold text-white">{s.value}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
              <p className="relative mt-3 text-xs text-white/60">
                🐚 {c.shells} · {t.otti.level(c.level)}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
              <button type="button" onClick={copy} className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white hover:bg-white/15">
                {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t.desk.copied : t.desk.copy}
              </button>
              <button type="button" onClick={download} className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-300 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-200">
                <Download size={15} /> {t.desk.download}
              </button>
              <button type="button" onClick={onClose} aria-label={t.desk.close} className="grid w-11 place-items-center rounded-xl bg-white/5 text-slate-300 hover:text-white">
                <X size={16} />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  g.fillText(line, x, y);
}
