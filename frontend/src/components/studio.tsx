"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Coffee,
  Droplet,
  Eye,
  Flame,
  FlaskConical,
  Info,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Shell,
  SlidersHorizontal,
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
import type { AccessoryId, AuthMeResponse, AuthMutationResponse, DailyTaskRecord, DashboardViewModel, DrinkCatalogItem, DrinkType, LiveActivityViewModel, Snapshots, UserSettings } from "@/lib/types";
import { AccountMenu, useAuthText } from "./auth";
import { BreakNudge, FocusDeskCard, ShareCardModal, SoundscapeMixer, SugarPill, TopTasksCard, fmtClock, useFocusTimer } from "./desk";
import { FALLBACK_COMPANION, OttiAquarium, OttiAvatar, ShellWardrobe, type OttiDisplayMood } from "./otti";
import { PhoneStudio, Segmented, type IslandMode, type PhoneScreen } from "./phone";
import { ACCENT, LangSwitch, Ring, caffeineTone, fmtMl } from "./ui";

const STATE_COLOR: Record<DashboardViewModel["energy"]["state"], string> = {
  "Peak Flow": "#22D3EE",
  "Steady Rhythm": "#A78BFA",
  "Recharge Soon": "#F59E0B",
  "Low Battery": "#F43F5E",
  "No Data Yet": "#94A3B8",
  "Caffeine Caution": "#F43F5E",
};

const ONBOARD_KEY = "pulseflow-onboarded";

type Toast = { id: number; text: string; tone: "ok" | "err" };

/** VI users see Vietnamese staples first; EN users see global drinks first. */
function sortCatalog(catalog: DrinkCatalogItem[], vnFirst: boolean) {
  return [...catalog].sort((a, b) => (a.region === b.region ? 0 : (a.region === "vn") === vnFirst ? -1 : 1));
}

export default function Studio() {
  const [dash, setDash] = useState<DashboardViewModel | null>(null);
  const [live, setLive] = useState<LiveActivityViewModel | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tab, setTab] = useState<"app" | "studio">("app");
  const [screen, setScreen] = useState<PhoneScreen>("app");
  const [mode, setMode] = useState<IslandMode>("compact");
  const [resting, setResting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [demo, setDemo] = useState(false);
  const [onboardDismissed, setOnboardDismissed] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const [breakMode, setBreakMode] = useState<BreakMode>("eye");
  const { t, tr, drink } = useLanguage();
  const errText = useCallback(
    (e: unknown) =>
      e instanceof BffError && e.code === "NETWORK_ERROR" ? t.studio.networkError(BFF_URL) : e instanceof BffError ? tr(e.message) : null,
    [t, tr],
  );

  useEffect(() => {
    try {
      setOnboardDismissed(localStorage.getItem(ONBOARD_KEY) === "1");
    } catch {
      setOnboardDismissed(false);
    }
  }, []);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  const load = useCallback(async () => {
    try {
      // authMe is best-effort so an older (pre-V4) BFF still renders the dashboard.
      const [d, l, me] = await Promise.all([bff.dashboard(), bff.liveActivity(), bff.authMe().catch(() => null)]);
      setDash(d);
      setLive(l);
      if (me) setAuth(me);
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

  const at = useAuthText();
  // OAuth callbacks (/app?auth=google_ok|facebook_ok) or /register merge (/app?merged=1): greet once, then clean the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    const ok = url.searchParams.get("auth");
    const merged = url.searchParams.get("merged");
    if (!ok?.endsWith("_ok") && merged !== "1") return;
    if (ok?.endsWith("_ok")) toast(at.toastOAuth(ok.startsWith("facebook") ? "Facebook" : "Google"));
    else if (merged === "1") toast(at.toastMerged);
    url.searchParams.delete("auth");
    url.searchParams.delete("merged");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  const onAuthed = (r: AuthMutationResponse) => {
    setAuth((prev) => (prev ? { ...prev, authenticated: true, isGuest: false, guestId: null, user: r.user } : prev));
    setDash(r.dashboard);
    setLive(r.liveActivity);
    toast(r.mergedFromGuest ? at.toastMerged : at.toastWelcome(r.user.name));
    bff.authMe().then(setAuth, () => {});
  };

  const onLogout = async () => {
    try {
      await bff.logout();
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
      return;
    }
    await load();
    toast(at.toastLoggedOut);
  };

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

  const shellsNote = (n?: number) => (n ? t.otti.shellsEarned(n) : "");
  const logDrink = (type: DrinkType, ml: number, mg?: number, sugarG?: number) =>
    run(
      () => bff.logIntake(type, ml, mg, sugarG),
      (r) => t.studio.toastLogged(r.intake.volumeMl, drink(r.intake.drinkType, r.intake.label)) + shellsNote(r.shellsEarned),
    );
  const quickWater = () => logDrink("water", 250);
  const completeEye = (msg: string, sec = 20) => run(() => bff.completeEyeBreak(sec), (r) => msg + shellsNote(r.shellsEarned));

  // V3 desk focus: timer state lives here so Otti, the tab title and the Dynamic Island all follow it.
  const focusTask = dash?.tasks?.find((x) => x.id === focusTaskId && !x.done) ?? null;
  const timer = useFocusTimer((elapsedSec) => {
    const min = Math.min(120, Math.max(1, Math.round(elapsedSec / 60)));
    if (dash?.settings.soundEnabled) chime();
    run(
      () => bff.completeFocus({ durationMin: min, ...(focusTask ? { taskId: focusTask.id, taskTitle: focusTask.title } : {}) }),
      (r) => t.desk.toastFocus(min) + shellsNote(r.shellsEarned),
    ).then((r) => r && setNudge(true));
  });
  const focusClock = timer.active ? fmtClock(timer.remaining) : null;
  const addTask = async (title: string) => !!(await run(() => bff.createTask(title), () => t.desk.toastTaskAdded));
  const toggleTask = async (task: DailyTaskRecord) =>
    !!(await run(
      () => bff.updateTask(task.id, { done: !task.done }),
      (r) => (task.done ? t.desk.toastTaskUndone : t.desk.toastTaskDone) + shellsNote(r.shellsEarned),
    ));
  const deleteTask = (task: DailyTaskRecord) => {
    if (task.id === focusTaskId) setFocusTaskId(null);
    run(() => bff.deleteTask(task.id), () => t.desk.toastTaskDeleted);
  };
  const goStretch = () => {
    setNudge(false);
    setBreakMode("stretch");
    document.getElementById("breaks")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const onAccessory = (action: "unlock" | "equip", id: AccessoryId) => {
    const name = t.otti.accessories[id];
    return run(() => bff.accessory(action, id), () => (action === "unlock" ? t.otti.toastUnlocked(name) : t.otti.toastEquipped(name)));
  };

  const finishOnboarding = async (answers: { sleepTime: string; drink: DrinkCatalogItem | null } | null) => {
    setOnboardDismissed(true);
    try {
      localStorage.setItem(ONBOARD_KEY, "1");
    } catch {
      /* storage unavailable */
    }
    await run(() => bff.updateSettings(answers ? { sleepTime: answers.sleepTime, onboardingCompleted: true } : { onboardingCompleted: true }));
    if (answers?.drink) await logDrink(answers.drink.type, answers.drink.defaultVolumeMl);
  };

  // Local 1s tick for the eye-break countdown between BFF refreshes.
  const [nextSec, setNextSec] = useState(0);
  useEffect(() => setNextSec(dash?.eyeBreak.nextBreakInSec ?? 0), [dash?.eyeBreak.nextBreakInSec, dash?.eyeBreak.completedToday]);
  useEffect(() => {
    const id = setInterval(() => setNextSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const alerts = useDesktopAlerts({ nextSec, paused, resting, focusClock, soundEnabled: dash?.settings.soundEnabled ?? false, loaded: !!dash });

  if (!dash || !live)
    return (
      <LoadingOrError
        error={loadError === null ? null : errText(loadError) ?? (loadError instanceof Error && loadError.message ? loadError.message : t.studio.unknownError)}
        onRetry={load}
      />
    );

  const companion = dash.companion ?? FALLBACK_COMPANION;
  const ottiMood: OttiDisplayMood = resting ? "resting" : timer.running ? "focusing" : companion.mood;
  const showOnboarding = !dash.settings.onboardingCompleted && !onboardDismissed;

  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-40 top-1/3 h-[460px] w-[460px] rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full bg-amber-500/5 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070b14]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-slate-400 hover:text-white">
            <ArrowLeft size={16} />
            <span className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-cyan-400 via-violet-400 to-amber-400">
                <Waves size={15} className="text-slate-950" strokeWidth={2.6} />
              </span>
              <span className="hidden sm:inline">PulseFlow</span>
            </span>
          </Link>
          <div className="shrink-0 lg:hidden">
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
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-violet-400 to-cyan-300 px-2.5 text-xs font-bold text-slate-950 transition hover:brightness-110 xl:px-3"
              aria-label={t.desk.share}
              title={t.desk.share}
            >
              <Share2 size={15} className="shrink-0" /> <span className="hidden xl:inline">{t.desk.share}</span>
            </button>
            <AccountMenu auth={auth} shells={companion.shells} onAuthed={onAuthed} onLogout={onLogout} />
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
          <OttiHero dash={dash} mood={ottiMood} busy={busy} onLog={logDrink} />
          <AnimatePresence>
            {nudge && <BreakNudge busy={busy} onWater={() => quickWater().then((r) => r && setNudge(false))} onStretch={goStretch} onDismiss={() => setNudge(false)} />}
          </AnimatePresence>
          <div className="grid gap-4 md:grid-cols-2">
            <FocusDeskCard timer={timer} task={focusTask} dash={dash} />
            <TopTasksCard
              tasks={dash.tasks ?? []}
              selectedId={focusTask?.id ?? null}
              onSelect={setFocusTaskId}
              onAdd={addTask}
              onToggle={toggleTask}
              onDelete={deleteTask}
              busy={busy}
            />
          </div>
          <SoundscapeMixer />
          <div className="grid gap-4 md:grid-cols-3">
            <HydrationCard dash={dash} />
            <CaffeineCard dash={dash} />
            <div id="breaks" className="scroll-mt-24">
              <EyeBreakCard
                dash={dash}
                nextSec={nextSec}
                mode={breakMode}
                onModeChange={setBreakMode}
                soundEnabled={dash.settings.soundEnabled}
                onRunningChange={setResting}
                onComplete={(sec) => completeEye(sec === 45 ? t.desk.toastStretch : t.studio.toastEyeLogged, sec)}
              />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-[1.5fr_1fr]">
            <Timeline dash={dash} busy={busy} onUndo={(id) => run(() => bff.deleteIntake(id), () => t.studio.toastRemoved)} />
            <WeeklyStreak dash={dash} />
          </div>
          <QuickLog dash={dash} busy={busy} onLog={logDrink} />
          <div id="wardrobe">
            <ShellWardrobe companion={companion} busy={busy} onAction={onAccessory} />
          </div>
          <DesktopAlertsBar alerts={alerts} paused={paused} onPause={() => setPaused((p) => !p)} nextSec={nextSec} />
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
            ottiMood={ottiMood}
            focusClock={focusClock}
            appScreen={<MiniApp dash={dash} mood={ottiMood} />}
          />
          <div className="mx-auto mt-6 max-w-[360px]">
            <Toggle label={t.demo.toggle} sub={t.demo.sub} checked={demo} onChange={setDemo} icon={<FlaskConical size={14} className="text-slate-400" />} />
          </div>
          <AnimatePresence>
            {demo && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <SimulateControls
                  busy={busy}
                  enabled={live.enabled}
                  onWater={quickWater}
                  onEspresso={() => logDrink("espresso", 60)}
                  onEyeBreak={() => completeEye(t.studio.toastEyeDone)}
                  onReset={() => {
                    if (window.confirm(t.studio.confirmReset)) {
                      run(() => bff.resetDay(), () => t.studio.toastReset);
                    }
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </main>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={dash.settings}
        busy={busy}
        onSave={(patch) => run(() => bff.updateSettings(patch), () => t.studio.toastSaved)}
      />
      <AnimatePresence>
        {showOnboarding && (
          <Onboarding
            catalog={dash.drinkCatalog}
            defaultSleep={dash.settings.sleepTime}
            busy={busy}
            mood={ottiMood}
            accessory={companion.equippedAccessory}
            onDone={finishOnboarding}
          />
        )}
      </AnimatePresence>
      <ShareCardModal open={shareOpen} onClose={() => setShareOpen(false)} dash={dash} />
      <Toasts toasts={toasts} />
    </div>
  );
}

/* ---------------- Desktop triggers: tab title, notifications, due chime ---------------- */

type NotifState = NotificationPermission | "unsupported";

function useDesktopAlerts({
  nextSec,
  paused,
  resting,
  focusClock,
  soundEnabled,
  loaded,
}: {
  nextSec: number;
  paused: boolean;
  resting: boolean;
  focusClock: string | null;
  soundEnabled: boolean;
  loaded: boolean;
}) {
  const { t } = useLanguage();
  const [perm, setPerm] = useState<NotifState>("default");
  useEffect(() => setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission), []);

  const notify = useCallback(
    (title: string, body: string) => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      try {
        const n = new Notification(title, { body, tag: "pulseflow-eye-break", icon: "/icon.svg" });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {
        /* some browsers only allow notifications from a service worker */
      }
    },
    [],
  );

  // Live countdown in the browser tab title.
  useEffect(() => {
    if (!loaded) return;
    document.title = focusClock
      ? `🎯 ${focusClock} · Otti · PulseFlow`
      : paused
        ? t.alerts.tabPaused
        : resting || nextSec > 0
          ? `${fmtClock(nextSec)} · Otti · PulseFlow`
          : t.alerts.tabDue;
  }, [nextSec, paused, resting, focusClock, loaded, t]);
  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);

  // Fire exactly when the countdown crosses 0, not after the break.
  const prev = useRef(nextSec);
  const live = useRef({ paused, soundEnabled, notify, t });
  live.current = { paused, soundEnabled, notify, t };
  useEffect(() => {
    const was = prev.current;
    prev.current = nextSec;
    if (!loaded || was <= 0 || nextSec > 0 || live.current.paused) return;
    if (live.current.soundEnabled) chime();
    live.current.notify(live.current.t.alerts.notifTitle, live.current.t.alerts.notifBody);
  }, [nextSec, loaded]);

  const request = async () => {
    if (typeof Notification === "undefined") return;
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") notify("PulseFlow · Otti", t.alerts.granted);
  };
  return { perm, request, test: () => notify(t.alerts.notifTitle, t.alerts.notifBody) };
}

function DesktopAlertsBar({
  alerts,
  paused,
  onPause,
  nextSec,
}: {
  alerts: ReturnType<typeof useDesktopAlerts>;
  paused: boolean;
  onPause: () => void;
  nextSec: number;
}) {
  const { t } = useLanguage();
  const chip = "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition disabled:opacity-50";
  return (
    <div className="glass flex flex-wrap items-center gap-2 rounded-[22px] px-4 py-3">
      <p className="mr-auto flex items-center gap-2 text-sm font-medium text-white">
        <Bell size={15} className="text-cyan-300" /> {t.alerts.title}
        <span className="rounded-lg bg-black/30 px-2 py-0.5 font-mono text-[11px] tabular-nums text-slate-300" title={t.alerts.tabOn}>
          {paused ? "⏸" : fmtClock(nextSec)} · Otti · PulseFlow
        </span>
      </p>
      {alerts.perm === "granted" ? (
        <>
          <span className={`${chip} bg-emerald-400/10 text-emerald-300`}>
            <Check size={13} /> {t.alerts.notifyGranted}
          </span>
          <button type="button" onClick={alerts.test} className={`${chip} bg-white/5 text-slate-300 hover:bg-white/10`}>
            {t.alerts.test}
          </button>
        </>
      ) : alerts.perm === "default" ? (
        <button type="button" onClick={alerts.request} className={`${chip} bg-cyan-300 text-slate-950 hover:bg-cyan-200`}>
          <Bell size={13} /> {t.alerts.notifyOn}
        </button>
      ) : (
        <span className={`${chip} bg-white/5 text-slate-400`}>
          <BellOff size={13} /> {alerts.perm === "denied" ? t.alerts.notifyDenied : t.alerts.notifyUnsupported}
        </span>
      )}
      <button
        type="button"
        aria-pressed={paused}
        onClick={onPause}
        className={`${chip} ${paused ? "bg-amber-300 text-slate-950" : "bg-white/5 text-slate-200 hover:bg-white/10"}`}
      >
        {paused ? <Play size={13} /> : <Pause size={13} />} {paused ? t.alerts.resume : t.alerts.pause}
      </button>
    </div>
  );
}

/* ---------------- Onboarding (2 questions, skippable) ---------------- */

function Onboarding({
  catalog,
  defaultSleep,
  busy,
  mood,
  accessory,
  onDone,
}: {
  catalog: DrinkCatalogItem[];
  defaultSleep: string;
  busy: boolean;
  mood: OttiDisplayMood;
  accessory: AccessoryId;
  onDone: (a: { sleepTime: string; drink: DrinkCatalogItem | null } | null) => void;
}) {
  const { t, drink, lang } = useLanguage();
  const [sleep, setSleep] = useState(defaultSleep || "23:00");
  const [pick, setPick] = useState<DrinkCatalogItem | null>(null);
  return (
    <motion.div className="fixed inset-0 z-[55] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t.onboarding.title}
        initial={{ y: 24, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 16, opacity: 0 }}
        className="w-full max-w-lg rounded-[28px] border border-white/10 bg-[#0a0f1b]/95 p-6 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          <OttiAvatar mood={mood} accessory={accessory} size={52} ring="#22D3EE" />
          <div>
            <p className="font-display text-lg font-semibold text-white">{t.onboarding.title}</p>
            <p className="text-xs text-slate-400">{t.onboarding.sub}</p>
          </div>
        </div>
        <label className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] p-4">
          <span className="text-sm font-medium text-white">1. {t.onboarding.q1}</span>
          <input
            type="time"
            value={sleep}
            onChange={(e) => e.target.value && setSleep(e.target.value)}
            className="rounded-lg bg-black/40 px-3 py-1.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-cyan-300"
          />
        </label>
        <div className="mt-3 rounded-2xl bg-white/[0.04] p-4">
          <p className="text-sm font-medium text-white">2. {t.onboarding.q2}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPick(null)}
              className={`rounded-full px-3 py-1.5 text-xs transition ${pick === null ? "bg-white text-slate-950" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
            >
              {t.onboarding.none}
            </button>
            {sortCatalog(catalog, lang === "vi").map((d) => (
              <button
                key={d.type}
                type="button"
                onClick={() => setPick(d)}
                className={`rounded-full px-3 py-1.5 text-xs transition ${pick?.type === d.type ? "text-slate-950" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
                style={pick?.type === d.type ? { background: d.accentColor } : undefined}
              >
                {drink(d.type, d.label)} · {d.defaultVolumeMl}ml
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => onDone(null)} className="rounded-xl px-4 py-2.5 text-sm text-slate-400 hover:text-white">
            {t.onboarding.skip}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDone({ sleepTime: sleep, drink: pick })}
            className="rounded-xl bg-cyan-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-50"
          >
            {t.onboarding.start}
          </button>
        </div>
      </motion.div>
    </motion.div>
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
        <p className="mt-2 text-sm text-slate-400">{t.studio.serverHint}</p>
        <p className="mt-3 text-xs text-slate-500">{error}</p>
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

/* ---------------- Otti hero: aquarium + Today's Rhythm ---------------- */

function OttiHero({
  dash,
  mood,
  busy,
  onLog,
}: {
  dash: DashboardViewModel;
  mood: OttiDisplayMood;
  busy: boolean;
  onLog: (type: DrinkType, ml: number) => void;
}) {
  const e = dash.energy;
  const h = dash.hydration;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const color = STATE_COLOR[e.state] ?? ACCENT.hydra;
  const { t, tr, lang } = useLanguage();
  const isVi = lang === "vi";
  return (
    <div className="glass grid gap-6 rounded-[32px] p-4 sm:p-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <OttiAquarium mood={mood} accessory={c.equippedAccessory} waterPct={h.percent} speech={c.speechBubble ? tr(c.speechBubble) : undefined} height={320} />
      <div className="flex flex-col justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">{t.studio.scoreLabel}</p>
            <a
              href="#wardrobe"
              className="flex items-center gap-1 rounded-full bg-pink-400/15 px-2.5 py-1 text-xs font-semibold text-pink-200 ring-1 ring-pink-300/20 transition hover:bg-pink-400/25"
            >
              <Shell size={12} /> {c.shells} {t.otti.shells} · {t.otti.level(c.level)}
            </a>
          </div>
          <div className="mt-2 flex items-end gap-3">
            <motion.span key={e.score} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-5xl font-bold tabular-nums text-white">
              {e.isInsufficientData ? "–" : e.score}
            </motion.span>
            <motion.span key={e.state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mb-1.5 font-display text-lg font-semibold" style={{ color }}>
              {tr(e.state)}
            </motion.span>
          </div>

          {/* Live Water Progress Bar right next to Otti */}
          <div className="mt-3 rounded-2xl bg-cyan-950/35 p-3 ring-1 ring-cyan-400/20">
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <Droplet size={14} /> {t.studio.hydration}
              </span>
              <span className="font-display text-sm font-bold tabular-nums text-white">
                ≈{fmtMl(h.effectiveHydrationMl)} <span className="font-normal text-slate-400">/ {fmtMl(h.goalMl)} ml ({h.percent}%)</span>
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/40">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-cyan-300 to-teal-200"
                initial={false}
                animate={{ width: `${Math.min(100, h.percent)}%` }}
                transition={{ type: "spring", stiffness: 70, damping: 16 }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-300">{tr(e.nextActionTip)}</p>
          </div>
        </div>

        {/* Instant 1-tap Pour Water / Quick Drink bar above the fold */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-200/70">
            {isVi ? "Rót nước ngay cho Otti" : "Pour right now for Otti"}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={busy}
              onClick={() => onLog("water", 250)}
              className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-cyan-300 to-cyan-400 px-2 py-2.5 text-slate-950 shadow-[0_10px_28px_-10px_rgb(34_211_238/0.75)] transition hover:brightness-110 disabled:opacity-50"
            >
              <span className="flex items-center gap-1 text-xs font-bold"><Droplet size={13} /> +250ml</span>
              <span className="mt-0.5 text-[10px] font-semibold text-slate-900/80">{isVi ? "Nước lọc" : "Water"}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={busy}
              onClick={() => onLog("electrolyte", 350)}
              className="flex flex-col items-center justify-center rounded-2xl bg-emerald-400/15 px-2 py-2.5 text-emerald-200 ring-1 ring-emerald-400/30 transition hover:bg-emerald-400/25 disabled:opacity-50"
            >
              <span className="flex items-center gap-1 text-xs font-bold"><Plus size={12} /> 350ml</span>
              <span className="mt-0.5 text-[10px] text-emerald-200/80">{isVi ? "Điện giải" : "Electrolyte"}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={busy}
              onClick={() => onLog(isVi ? "ca_phe_sua_da" : "espresso", isVi ? 200 : 60)}
              className="flex flex-col items-center justify-center rounded-2xl bg-amber-400/15 px-2 py-2.5 text-amber-200 ring-1 ring-amber-400/30 transition hover:bg-amber-400/25 disabled:opacity-50"
            >
              <span className="flex items-center gap-1 text-xs font-bold"><Coffee size={12} /> {isVi ? "200ml" : "60ml"}</span>
              <span className="mt-0.5 text-[10px] text-amber-200/80">{isVi ? "Cà phê sữa" : "Espresso"}</span>
            </motion.button>
          </div>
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
  const expectedPct = h.goalMl ? Math.min(100, ((h.expectedByNowMl ?? 0) / h.goalMl) * 100) : 0;
  return (
    <Card accent={ACCENT.hydra}>
      <p className="flex items-center gap-2 text-sm font-medium text-cyan-300"><Droplet size={16} /> {t.studio.hydration}</p>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">
        ≈{fmtMl(h.effectiveHydrationMl)}
        <span className="text-base font-normal text-slate-400"> / {fmtMl(h.goalMl)} ml</span>
      </p>
      <div className="relative mt-3 h-2.5 overflow-hidden rounded-full bg-white/5">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-300" initial={false} animate={{ width: `${Math.min(100, h.percent)}%` }} transition={{ type: "spring", stiffness: 70, damping: 16 }} />
        {expectedPct > 0 && <span className="absolute top-0 h-full w-0.5 bg-white/70" style={{ left: `${expectedPct}%` }} />}
      </div>
      {h.expectedByNowMl != null && <p className="mt-1.5 text-[11px] text-slate-500">{t.studio.expectedByNow(h.expectedByNowMl)}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-slate-500">{t.studio.poured}</dt><dd className="tabular-nums text-slate-200">{fmtMl(h.rawVolumeMl)} ml</dd></div>
        <div><dt className="text-slate-500">{t.studio.stillToGo}</dt><dd className="tabular-nums text-slate-200">{fmtMl(h.remainingMl)} ml</dd></div>
        <div className="col-span-2"><dt className="text-slate-500">{t.studio.nextSip}</dt><dd className="text-slate-200">{t.studio.inMin(h.nextReminderInMin)}</dd></div>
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
          <stop offset="0" stopColor="#F59E0B" stopOpacity="0.4" />
          <stop offset="1" stopColor="#F59E0B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={w} y1={safeY} y2={safeY} stroke="#A78BFA" strokeOpacity="0.5" strokeDasharray="3 3" />
      {points.length > 1 && (
        <>
          <AnimatePresence>
            {band && <motion.path key="band" d={`${hi} ${lo} Z`} fill="#FBBF24" initial={{ opacity: 0 }} animate={{ opacity: 0.22 }} exit={{ opacity: 0 }} />}
          </AnimatePresence>
          <motion.path d={`${d} L${w} ${h} L0 ${h}Z`} fill="url(#decay)" initial={false} animate={{ d: `${d} L${w} ${h} L0 ${h}Z` }} />
          <motion.path d={d} fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" initial={false} animate={{ d }} />
        </>
      )}
      {points.map((p, i) => (
        <text key={p.hourOffset} x={x(i)} y={h + 12} fontSize="9" fill="#64748b" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>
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
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  return (
    <Card accent={ACCENT.caff}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-300"><Coffee size={16} /> {t.studio.activeCaffeine}</p>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${tone.color}22`, color: tone.color }}>{t.caffeine[c.status]}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-white">
        ~{c.activeCaffeineMg}
        <span className="text-base font-normal text-slate-400"> mg</span>
      </p>
      <div className="mt-2" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
        <DecayCurve points={c.decayCurve} limit={c.limitMg} band={open || hover} />
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div><dt className="text-slate-500">{t.studio.atTime(c.sleepTime)}</dt><dd className="tabular-nums text-slate-200">~{c.projectedAtBedtimeMg} mg</dd></div>
        <div>
          <dt className="text-slate-500">{t.studio.lastSafe}</dt>
          <dd className={`tabular-nums ${c.cutoffPassed ? "text-rose-300" : "text-slate-200"}`}>
            {c.safeCutoffTime}
            {c.cutoffPassed && <span className="block text-[10px] leading-tight">{t.studio.cutoffPassed}</span>}
          </dd>
        </div>
        <div className="col-span-2"><dt className="text-slate-500">{t.studio.loggedToday}</dt><dd className="tabular-nums text-slate-200">{c.totalLoggedMg} / {c.limitMg} mg</dd></div>
      </dl>
      <SugarPill dash={dash} />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-amber-200 hover:text-amber-100"
      >
        <Info size={12} /> {open ? t.studio.hideBand : t.studio.showBand}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-1 rounded-xl bg-black/25 p-3 text-[11px] text-slate-300">
              {c.activeRangeMg && <p className="tabular-nums">{t.studio.bandNow(c.activeRangeMg[0], c.activeRangeMg[1])}</p>}
              {c.projectedRangeAtBedtimeMg && <p className="tabular-nums">{t.studio.bandBed(c.projectedRangeAtBedtimeMg[0], c.projectedRangeAtBedtimeMg[1])}</p>}
              <p className="text-slate-500">{t.studio.bandLegend}</p>
              <p className="pt-1 leading-snug text-slate-500">{t.studio.disclaimer}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function tone(freq: number, at: number, ctx: AudioContext, vol = 0.06, len = 0.6) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + at + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + len);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + at);
  o.stop(ctx.currentTime + at + len);
}

/** End-of-break beep. */
function beep() {
  try {
    tone(880, 0, new AudioContext(), 0.08, 0.5);
  } catch {
    /* audio unavailable */
  }
}

/** Gentle two-note chime when a break becomes due. */
function chime() {
  try {
    const ctx = new AudioContext();
    tone(659, 0, ctx);
    tone(988, 0.22, ctx);
  } catch {
    /* audio unavailable */
  }
}

type BreakMode = "eye" | "stretch";
const BREAK_SEC: Record<BreakMode, number> = { eye: 20, stretch: 45 };

function EyeBreakCard({
  dash,
  nextSec,
  mode,
  onModeChange,
  onComplete,
  onRunningChange,
  soundEnabled,
}: {
  dash: DashboardViewModel;
  nextSec: number;
  mode: BreakMode;
  onModeChange: (m: BreakMode) => void;
  onComplete: (durationSec: number) => Promise<unknown>;
  onRunningChange: (running: boolean) => void;
  soundEnabled: boolean;
}) {
  const eb = dash.eyeBreak;
  const dur = BREAK_SEC[mode];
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
  const done = useRef({ onComplete, soundEnabled, dur });
  done.current = { onComplete, soundEnabled, dur };
  useEffect(() => {
    onRunningChange(endAt !== null);
  }, [endAt, onRunningChange]);
  useEffect(() => {
    if (endAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endAt]);
  useEffect(() => {
    if (left !== 0 || completing.current) return;
    completing.current = true;
    if (done.current.soundEnabled) beep();
    done.current.onComplete(done.current.dur).finally(() => {
      completing.current = false;
      setEndAt(null);
    });
  }, [left]);

  const running = left !== null;
  const { t } = useLanguage();
  const step = running ? Math.min(3, Math.floor((dur - left) / 15) + 1) : 0;
  return (
    <Card accent={ACCENT.eye}>
      <p className="flex items-center gap-2 text-sm font-medium text-violet-300"><Eye size={16} /> {t.studio.eyeTitle}</p>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-0.5" role="tablist">
        {(["eye", "stretch"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            disabled={running}
            onClick={() => onModeChange(m)}
            className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed ${mode === m ? "bg-violet-400/25 text-violet-100" : "text-slate-400 hover:text-white"}`}
          >
            {m === "eye" ? t.desk.eyeTab : t.desk.stretchTab}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={running ? left / dur : mode === "stretch" ? 1 : 1 - nextSec / Math.max(1, eb.intervalMin * 60)} size={76} stroke={6} color={ACCENT.eye}>
          <span className="font-display text-lg font-semibold tabular-nums text-white">{running ? left : mode === "stretch" ? "45s" : fmtClock(nextSec)}</span>
        </Ring>
        <div className="min-w-0 text-xs">
          {mode === "stretch" ? (
            <AnimatePresence mode="wait">
              <motion.p key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-slate-300">
                {running ? (
                  <>
                    <span className="block font-semibold text-violet-200">{t.desk.step(step)}</span>
                    {t.desk.stretchSteps[step - 1]}
                  </>
                ) : (
                  t.desk.stretchIdle
                )}
              </motion.p>
            </AnimatePresence>
          ) : (
            <p className="text-slate-400">{running ? t.studio.lookAway : nextSec === 0 ? t.studio.dueNow : t.studio.untilNext}</p>
          )}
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
        onClick={() => (running ? setLeft(null) : setLeft(dur))}
        disabled={running && left === 0}
        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
          running ? "bg-white/5 text-slate-300 hover:bg-white/10" : "bg-violet-400 text-slate-950 hover:bg-violet-300"
        }`}
      >
        {running ? <><X size={15} /> {t.studio.cancel}</> : <><Play size={15} /> {mode === "stretch" ? t.desk.startStretch : t.studio.startEye}</>}
      </button>
    </Card>
  );
}

/* ---------------- Quick log: each drink logs its own serving ---------------- */

function QuickLog({ dash, busy, onLog }: { dash: DashboardViewModel; busy: boolean; onLog: (t: DrinkType, ml: number, mg?: number, sugarG?: number) => void }) {
  const { t, drink, lang } = useLanguage();
  const [custom, setCustom] = useState(false);
  const [sel, setSel] = useState<DrinkCatalogItem | null>(null);
  const [vol, setVol] = useState("");
  const [mg, setMg] = useState("");
  const [sugar, setSugar] = useState("");
  const vnFirst = lang === "vi";
  const groups = (vnFirst ? (["vn", "global"] as const) : (["global", "vn"] as const))
    .map((region) => ({ region, items: dash.drinkCatalog.filter((d) => (d.region ?? "global") === region) }))
    .filter((g) => g.items.length);

  const tap = (d: DrinkCatalogItem) => {
    if (!custom) return onLog(d.type, d.defaultVolumeMl);
    setSel(d);
    setVol(String(d.defaultVolumeMl));
    setMg(d.defaultCaffeineMg ? String(d.defaultCaffeineMg) : "");
    setSugar(d.defaultSugarG ? String(d.defaultSugarG) : "");
  };
  const volN = Number(vol);
  const mgN = mg.trim() === "" ? undefined : Number(mg);
  const sugarN = sugar.trim() === "" ? undefined : Number(sugar);
  const valid =
    !!sel &&
    Number.isFinite(volN) &&
    volN >= 10 &&
    volN <= 2000 &&
    (mgN === undefined || (Number.isFinite(mgN) && mgN >= 0 && mgN <= 1000)) &&
    (sugarN === undefined || (Number.isFinite(sugarN) && sugarN >= 0 && sugarN <= 150));
  const input = "w-full rounded-lg bg-black/40 px-3 py-2 text-sm tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-cyan-300";

  return (
    <div className="glass rounded-[26px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-white">{t.studio.quickLog}</p>
          <p className="text-xs text-slate-400">{t.quick.sub}</p>
        </div>
        <button
          type="button"
          aria-pressed={custom}
          onClick={() => {
            setCustom((c) => !c);
            setSel(null);
          }}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${custom ? "bg-white text-slate-950" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
        >
          <SlidersHorizontal size={13} /> {custom ? t.quick.customOff : t.quick.custom}
        </button>
      </div>
      {groups.map((g) => (
        <div key={g.region} className="mt-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.region === "vn" ? `🇻🇳 ${t.quick.vn}` : `🌍 ${t.quick.global}`}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {g.items.map((d) => {
              const active = custom && sel?.type === d.type;
              return (
                <motion.button
                  key={d.type}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  disabled={busy}
                  onClick={() => tap(d)}
                  aria-pressed={custom ? active : undefined}
                  className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition hover:border-white/20 disabled:opacity-50 ${active ? "border-white/60 bg-white/10" : "border-white/5 bg-white/[0.03]"}`}
                >
                  <span className="absolute inset-x-0 bottom-0 h-1 transition-all group-hover:h-full group-hover:opacity-20" style={{ background: d.accentColor }} />
                  <span className="relative flex items-center gap-1.5 text-xs font-semibold" style={{ color: d.accentColor }}>
                    {d.defaultCaffeineMg > 0 ? <Coffee size={13} /> : <Droplet size={13} />}
                    {d.region === "vn" && <span className="rounded bg-white/10 px-1 text-[9px] text-white/80">VN</span>}
                  </span>
                  <span className="relative mt-1.5 block text-[13px] font-medium leading-tight text-white">{drink(d.type, d.label)}</span>
                  <span className="relative mt-1 flex items-center gap-1 text-[11px] tabular-nums text-slate-300">
                    <Plus size={10} /> {d.defaultVolumeMl}ml
                    <span className={d.defaultCaffeineMg > 0 ? "text-amber-300" : "text-slate-500"}>· ~{d.defaultCaffeineMg}mg</span>
                  </span>
                  {(d.defaultSugarG ?? 0) > 0 && <span className="relative mt-0.5 block text-[10.5px] tabular-nums text-fuchsia-300">🍬 {t.desk.sugarG(d.defaultSugarG ?? 0)}</span>}
                </motion.button>
              );
            })}
          </div>
        </div>
      ))}
      <AnimatePresence initial={false}>
        {custom && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-4 rounded-2xl bg-black/25 p-4">
              {sel ? (
                <form
                  className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (valid) onLog(sel.type, volN, mgN, sugarN);
                  }}
                >
                  <p className="text-sm font-medium text-white sm:pb-2">{drink(sel.type, sel.label)}</p>
                  <label className="text-[11px] text-slate-400">
                    {t.quick.volume}
                    <input type="number" inputMode="numeric" min={10} max={2000} value={vol} onChange={(e) => setVol(e.target.value)} className={`${input} mt-1`} />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    {t.quick.mg}
                    <input type="number" inputMode="numeric" min={0} max={1000} value={mg} onChange={(e) => setMg(e.target.value)} className={`${input} mt-1`} />
                  </label>
                  <label className="text-[11px] text-slate-400">
                    {t.desk.sugarInput}
                    <input type="number" inputMode="numeric" min={0} max={150} value={sugar} onChange={(e) => setSugar(e.target.value)} className={`${input} mt-1`} />
                  </label>
                  <button type="submit" disabled={busy || !valid} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-40">
                    {t.quick.log}
                  </button>
                  {sel.caffeineRangeMg && sel.caffeineRangeMg[1] > 0 && (
                    <p className="text-[11px] text-slate-500 sm:col-span-5">{t.quick.mgHint(sel.caffeineRangeMg[0], sel.caffeineRangeMg[1])}</p>
                  )}
                  {sel.sugarRangeG && sel.sugarRangeG[1] > 0 && (
                    <p className="text-[11px] text-slate-500 sm:col-span-5">{t.desk.sugarHint(sel.sugarRangeG[0], sel.sugarRangeG[1])}</p>
                  )}
                </form>
              ) : (
                <p className="text-center text-xs text-slate-500">{t.quick.pick}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- Timeline & streak ---------------- */

function toMinOfDay(hhmm: string, fallback: number) {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
}

function Timeline({ dash, busy, onUndo }: { dash: DashboardViewModel; busy: boolean; onUndo: (id: string) => void }) {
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
    <div className="glass relative overflow-hidden rounded-[26px] p-5">
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-cyan-400/10 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-lg font-semibold text-white">{t.studio.timeline}</p>
          <p className="text-xs text-slate-400">
            {isVi
              ? `${dash.recentIntakes.length} lượt hôm nay · Tổng rót ${fmtMl(dash.hydration.rawVolumeMl)} ml`
              : `${dash.recentIntakes.length} logs today · ${fmtMl(dash.hydration.rawVolumeMl)} ml poured`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="rounded-full bg-cyan-400/10 px-2.5 py-1 font-medium text-cyan-200">
            ☀ {dash.settings.wakeTime ?? "07:30"}
          </span>
          <span className="rounded-full bg-amber-400/10 px-2.5 py-1 font-medium text-amber-200">
            ☕ {isVi ? "Cắt" : "Cut"} {dash.caffeine.safeCutoffTime}
          </span>
          <span className="rounded-full bg-violet-400/10 px-2.5 py-1 font-medium text-violet-200">
            🌙 {dash.settings.sleepTime}
          </span>
        </div>
      </div>

      {/* Visual 24h Day-Rhythm Strip */}
      <div className="relative mt-4 rounded-2xl bg-black/30 px-4 py-3 ring-1 ring-white/5">
        <div className="relative h-7">
          {/* base gradient track */}
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-cyan-500/25 via-violet-400/20 to-indigo-900/40" />
          {/* elapsed day fill */}
          <div
            className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-cyan-400/70 to-violet-400/60"
            style={{ width: `${nowPct}%` }}
          />
          {/* cutoff marker */}
          <div
            className="absolute top-0.5 h-6 w-px border-l border-dashed border-amber-400/80"
            style={{ left: `${cutoffPct}%` }}
            title={`${isVi ? "Mốc cắt caffeine" : "Caffeine cutoff"} ${dash.caffeine.safeCutoffTime}`}
          />
          {/* now pulsing indicator */}
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${nowPct}%` }}>
            <span className="block h-3.5 w-3.5 rounded-full bg-cyan-300 shadow-[0_0_12px_rgb(34_211_238)] ring-2 ring-[#070b14]" />
          </div>
          {/* plotted intake dots */}
          {dash.recentIntakes.map((it) => {
            const d = new Date(it.loggedAt);
            const left = posFor(d.getHours() * 60 + d.getMinutes());
            return (
              <span
                key={`dot-${it.id}`}
                title={`${d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} · ${drink(it.drinkType, it.label)} (${it.volumeMl}ml)`}
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#070b14]"
                style={{ left: `${left}%`, background: it.accentColor, boxShadow: `0 0 10px ${it.accentColor}` }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-slate-500">
          <span>{isVi ? "Sáng" : "Morning"}</span>
          <span>{isVi ? "Trưa" : "Noon"}</span>
          <span>{isVi ? "Chiều" : "Afternoon"}</span>
          <span>{isVi ? "Tối" : "Night"}</span>
        </div>
      </div>

      {dash.recentIntakes.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-cyan-400/20 bg-cyan-950/10 p-6 text-center">
          <Droplet size={22} className="text-cyan-300/70" />
          <p className="text-sm text-slate-300">{t.studio.empty}</p>
        </div>
      ) : (
        <div className="relative mt-4">
          {/* Glowing vertical rail */}
          <span className="pointer-events-none absolute bottom-4 left-[19px] top-4 w-0.5 rounded-full bg-gradient-to-b from-cyan-400/60 via-violet-400/35 to-amber-400/20" />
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
                    className="group relative flex items-center gap-3 rounded-2xl border border-white/5 bg-gradient-to-r from-white/[0.05] to-white/[0.02] px-3 py-2.5 transition hover:border-white/15 hover:from-white/[0.08]"
                  >
                    {/* Glowing icon node on the vertical timeline */}
                    <span
                      className="relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ring-2 ring-[#070b14]"
                      style={{ background: `${it.accentColor}26`, color: it.accentColor, boxShadow: `0 0 14px ${it.accentColor}40` }}
                    >
                      {isCaff ? <Coffee size={14} /> : <Droplet size={14} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-200">{timeStr}</span>
                        <p className="truncate text-sm font-semibold text-white">{drink(it.drinkType, it.label)}</p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="rounded-full bg-cyan-400/12 px-2 py-0.5 font-medium text-cyan-200">
                          +{it.volumeMl}ml <span className="text-cyan-200/70">(≈{it.effectiveHydrationMl}ml)</span>
                        </span>
                        {isCaff && (
                          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-medium text-amber-200">
                            ⚡ ~{it.caffeineMg}mg caffeine
                          </span>
                        )}
                        {(it.sugarG ?? 0) > 0 && (
                          <span className="rounded-full bg-fuchsia-400/15 px-2 py-0.5 font-medium text-fuchsia-200">🍬 {t.desk.sugarG(it.sugarG ?? 0)}</span>
                        )}
                        <span className="rounded-full bg-pink-400/10 px-2 py-0.5 text-pink-200/90">+5 🐚</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUndo(it.id)}
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-white/5 px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-50"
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

function MiniApp({ dash, mood }: { dash: DashboardViewModel; mood: OttiDisplayMood }) {
  const color = STATE_COLOR[dash.energy.state] ?? ACCENT.hydra;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const { tr } = useLanguage();
  return (
    <div className="flex flex-col items-center text-white">
      <OttiAquarium mood={mood} accessory={c.equippedAccessory} waterPct={dash.hydration.percent} height={200} />
      <p className="mt-3 font-display text-lg font-semibold" style={{ color }}>{tr(dash.energy.state)}</p>
      <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center text-[11px]">
        <div className="glass rounded-xl p-2"><Droplet size={13} className="mx-auto text-cyan-300" /><p className="mt-1 tabular-nums">{dash.hydration.percent}%</p></div>
        <div className="glass rounded-xl p-2"><Coffee size={13} className="mx-auto text-amber-300" /><p className="mt-1 tabular-nums">~{dash.caffeine.activeCaffeineMg}mg</p></div>
        <div className="glass rounded-xl p-2"><Eye size={13} className="mx-auto text-violet-300" /><p className="mt-1 tabular-nums">{dash.eyeBreak.completedToday}/{dash.eyeBreak.targetToday}</p></div>
      </div>
    </div>
  );
}

function SimulateControls(p: { busy: boolean; enabled: boolean; onWater: () => void; onEspresso: () => void; onEyeBreak: () => void; onReset: () => void }) {
  const btn = "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition disabled:opacity-50";
  const { t } = useLanguage();
  return (
    <div className="glass mx-auto mt-3 max-w-[360px] rounded-[22px] p-4">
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

function Toggle({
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
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.03] p-4">
      <span>
        <span className="flex items-center gap-1.5 text-sm font-medium text-white">{icon}{label}</span>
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
              {(["wakeTime", "sleepTime"] as const).map((k) => (
                <div key={k} className="flex items-center justify-between rounded-2xl bg-white/[0.03] p-4">
                  <label htmlFor={k} className="text-sm font-medium text-white">{k === "wakeTime" ? t.settings.wake : t.settings.bedtime}</label>
                  <input
                    id={k}
                    type="time"
                    value={draft[k] ?? ""}
                    onChange={(e) => e.target.value && setDraft({ ...draft, [k]: e.target.value })}
                    className="rounded-lg bg-black/40 px-3 py-1.5 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-cyan-300"
                  />
                </div>
              ))}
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
