"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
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
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Shell,
  Smartphone,
  Sparkles,
  Store,
  Timer,
  Undo2,
  Waves,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BFF_URL, BffError, bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, AuthMeResponse, CompanionSpecies, HabitatId, AuthMutationResponse, DailyTaskRecord, DashboardViewModel, DrinkCatalogItem, DrinkType, LiveActivityViewModel, QuestId, Snapshots, UserSettings } from "@/lib/types";
import { AccountMenu, useAuthText } from "./auth";
import DreamWorld from "./dream-world";
import { BreakNudge, FocusDeskCard, ShareCardModal, SoundscapeMixer, SugarPill, TopTasksCard, fmtClock, useFocusTimer } from "./desk";
import { FALLBACK_COMPANION, HABITAT_INFO, OttiAquarium, PAIR_INFO, speciesName, type OttiDisplayMood } from "./otti";
import { CoveShop, type ShopAction } from "./shop";
import { PhoneStudio, type IslandMode, type PhoneScreen } from "./phone";
import { ProgressionStrip, StreakShieldCard } from "./progression";
import { ACCENT, LangSwitch, Ring, caffeineTone, fmtMl } from "./ui";

const STATE_COLOR: Record<DashboardViewModel["energy"]["state"], string> = {
  "Peak Flow": "#0B7485",
  "Steady Rhythm": "#2E7D5B",
  "Recharge Soon": "#AD7612",
  "Low Battery": "#C23D50",
  "No Data Yet": "#6F7871",
  "Caffeine Caution": "#C23D50",
};

type Toast = { id: number; text: string; tone: "ok" | "err" };
type AppSection = "otti" | "focus" | "log" | "wardrobe";

export default function Studio() {
  const [dash, setDash] = useState<DashboardViewModel | null>(null);
  const [live, setLive] = useState<LiveActivityViewModel | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [section, setSection] = useState<AppSection>("otti");
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [dreamOpen, setDreamOpen] = useState(false);
  const openDream = useCallback(() => setDreamOpen(true), []);
  const closeDream = useCallback(() => setDreamOpen(false), []);
  const isLg = useIsLg();
  const [screen, setScreen] = useState<PhoneScreen>("app");
  const [mode, setMode] = useState<IslandMode>("compact");
  const [resting, setResting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [demo, setDemo] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const [breakMode, setBreakMode] = useState<BreakMode>("eye");
  const [authOpen, setAuthOpen] = useState(false);
  const [authNote, setAuthNote] = useState<string | null>(null);
  const { t, tr, drink, lang } = useLanguage();
  const isVi = lang === "vi";
  const isGuest = auth?.isGuest ?? false;
  /** Opens the one shared AuthModal (Register tab, so the guest's shells & XP merge in). */
  const onRequireAuth = useCallback((reason?: string) => {
    setAuthNote(reason ?? null);
    setAuthOpen(true);
  }, []);
  const onAuthOpenChange = useCallback((open: boolean) => {
    setAuthOpen(open);
    if (!open) setAuthNote(null);
  }, []);
  const errText = useCallback(
    (e: unknown) =>
      e instanceof BffError && e.code === "NETWORK_ERROR" ? t.studio.networkError(BFF_URL) : e instanceof BffError ? tr(e.message) : null,
    [t, tr],
  );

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
        // Member-only endpoint hit as a guest (e.g. a stale session): ask to sign in instead of a raw error.
        if (e instanceof BffError && e.status === 401) onRequireAuth();
        else toast(errText(e) ?? t.studio.somethingWrong, "err");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [busy, toast, errText, t, onRequireAuth],
  );

  const shellsNote = (n?: number) => (n ? t.otti.shellsEarned(n) : "");
  const [justDrankKey, setJustDrankKey] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const logDrink = async (type: DrinkType, ml: number, mg?: number, sugarG?: number, loggedAt?: string) => {
    const r = await run(
      () => bff.logIntake(type, ml, mg, sugarG, loggedAt),
      (r) => t.studio.toastLogged(r.intake.volumeMl, drink(r.intake.drinkType, r.intake.label)) + shellsNote(r.shellsEarned),
    );
    if (r) setJustDrankKey((k) => k + 1);
    return r;
  };
  const openPicker = () => {
    setSection("otti");
    setPickerOpen(true);
    setTimeout(() => document.getElementById("otti-hero")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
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
    setSection("focus");
    setBreakMode("stretch");
    setTimeout(() => document.getElementById("breaks")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };
  const onAccessory = (action: "unlock" | "equip", id: AccessoryId) => {
    if (isGuest)
      return onRequireAuth(
        isVi ? "Đăng nhập miễn phí để mua & đeo phụ kiện cho Otti — vỏ sò của bạn được giữ nguyên!" : "Sign in free to unlock & wear Otti's accessories — your shells are kept!",
      );
    const name = t.otti.accessories[id];
    return run(() => bff.accessory(action, id), () => (action === "unlock" ? t.otti.toastUnlocked(name) : t.otti.toastEquipped(name)));
  };

  // V8 Cove Shop: species & habitats (member-only, §7.3) + V11 companion mates (§8).
  const onShop = (category: "species" | "habitat" | "pair", action: ShopAction, id: string) => {
    if (isGuest)
      return onRequireAuth(
        category === "pair"
          ? isVi
            ? "Đăng nhập miễn phí để rước bạn đôi thành đôi — vỏ sò của bạn được giữ nguyên!"
            : "Sign in free to adopt a mate for your pet — your shells are kept!"
          : isVi
            ? "Đăng nhập miễn phí để rước thú cưng & hồ nước mới — vỏ sò của bạn được giữ nguyên!"
            : "Sign in free to unlock new pets & habitats — your shells are kept!",
      );
    if (category === "pair") {
      const sp = id as CompanionSpecies;
      const mate = companion.pairCatalog?.find((x) => x.species === sp)?.mateName ?? PAIR_INFO[sp].mate;
      return run(
        () => bff.shop("pair", action, id),
        () => (action === "unlock" ? (isVi ? `${mate} đã về thành đôi cùng ${speciesName(sp)}! 💞` : `${mate} and ${speciesName(sp)} are now a pair! 💞`) : isVi ? `Cặp đôi ${speciesName(sp)} & ${mate} đây rồi 💞` : `Here come ${speciesName(sp)} & ${mate} 💞`),
      );
    }
    const name = category === "species" ? speciesName(id as CompanionSpecies) : HABITAT_INFO[id as HabitatId].name[isVi ? "vi" : "en"];
    return run(
      () => bff.shop(category, action, id),
      () => (action === "unlock" ? (isVi ? `Đã mở khóa ${name}! 🎉` : `Unlocked ${name}! 🎉`) : isVi ? `Đã chuyển sang ${name} ✨` : `Switched to ${name} ✨`),
    );
  };

  // V7 progression: check-in & shields are member-only (§6.1); quests are open to guests.
  const checkIn = () => {
    if (isGuest)
      return onRequireAuth(
        isVi
          ? "Đăng nhập miễn phí để điểm danh giữ chuỗi — toàn bộ vỏ sò & XP hôm nay sẽ được giữ nguyên!"
          : "Sign in free to check in and keep your streak — all of today's shells & XP stay with you!",
      );
    run(
      () => bff.checkIn(),
      (r) =>
        r.alreadyCheckedIn
          ? isVi
            ? "Hôm nay bạn đã điểm danh rồi nè!"
            : "Already checked in today!"
          : [
              isVi ? `Điểm danh ngày ${r.dayInCycle}: +${r.xpEarned} XP` : `Day ${r.dayInCycle} check-in: +${r.xpEarned} XP`,
              shellsNote(r.shellsEarned),
              r.usedFreeze ? (isVi ? " · Khiên đã cứu chuỗi!" : " · A shield saved your streak!") : "",
              r.freezeEarned ? (isVi ? " · +1 Khiên 🛡️" : " · +1 Shield 🛡️") : "",
            ].join(""),
    );
  };
  const buyFreeze = () => {
    if (isGuest)
      return onRequireAuth(
        isVi ? "Đăng nhập miễn phí để mua Khiên bảo vệ chuỗi — vỏ sò của bạn được giữ nguyên!" : "Sign in free to buy Streak Shields — your shells are kept!",
      );
    run(() => bff.buyStreakFreeze(), (r) => (isVi ? `Đã mua Khiên! Bạn có ${r.streakFreezes}/3 🛡️` : `Shield bought! You have ${r.streakFreezes}/3 🛡️`));
  };
  const claimQuest = (id: QuestId) =>
    run(() => bff.claimQuest(id), (r) => (isVi ? "Đã nhận thưởng nhiệm vụ!" : "Quest reward claimed!") + shellsNote(r.shellsEarned));
  const openShare = () =>
    isGuest
      ? onRequireAuth(isVi ? "Đăng nhập để tải thẻ tổng kết Otti có tên của bạn" : "Sign in to download an Otti summary card with your name")
      : setShareOpen(true);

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
  const ottiMood: OttiDisplayMood = resting
    ? "resting"
    : timer.running
      ? "focusing"
      : companion.mood === "chill" && dash.hydration.percent < 30
        ? "thirsty"
        : companion.mood;

  const sections: Array<{ id: AppSection; label: string; icon: React.ReactNode; badge?: boolean }> = [
    { id: "otti", label: speciesName(companion.species), icon: <Waves size={17} /> },
    { id: "focus", label: isVi ? "Tập trung" : "Focus", icon: <Timer size={17} />, badge: timer.active },
    { id: "log", label: isVi ? "Nhật ký" : "Log", icon: <BarChart3 size={17} /> },
    { id: "wardrobe", label: isVi ? "Cửa hàng" : "Shop", icon: <Store size={17} /> },
  ];

  const dreamLabel = isVi ? "Thế giới ảo 3D" : "3D Dream World";
  const switchSection = (next: AppSection) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-teal-soft blur-3xl" />
        <div className="absolute -right-40 top-1/3 h-[460px] w-[460px] rounded-full bg-sage-soft blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-[360px] w-[360px] rounded-full bg-terra-soft blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-10">
          <Link href="/" className="flex min-w-0 shrink items-center gap-1.5 whitespace-nowrap text-sm text-ink-2 hover:text-ink sm:gap-2">
            <ArrowLeft size={16} className="shrink-0" />
            <span className="flex items-center gap-2 font-display text-sm font-semibold text-ink sm:text-base">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-teal">
                <Waves size={15} className="text-white" strokeWidth={2.6} />
              </span>
              <span className="truncate">PulseFlow</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <DreamButton onClick={openDream} label={dreamLabel} size="sm" />
            <button
              type="button"
              onClick={openShare}
              className="relative hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-terra px-2.5 text-xs font-bold text-white transition hover:bg-terra-deep sm:flex xl:px-3"
              aria-label={t.desk.share}
              title={t.desk.share}
            >
              {isGuest && <GuestLock />}
              <Share2 size={15} className="shrink-0" /> <span className="hidden xl:inline">{t.desk.share}</span>
            </button>
            <AccountMenu
              auth={auth}
              shells={companion.shells}
              onAuthed={onAuthed}
              onLogout={onLogout}
              modalOpen={authOpen}
              onModalOpenChange={onAuthOpenChange}
              note={authNote}
            />
            <LangSwitch />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-ink-2 transition hover:bg-sand-2 hover:text-ink"
              aria-label={t.studio.openSettings}
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-3 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-10 lg:pb-12 lg:pt-6">
        <section className="min-w-0 space-y-4 sm:space-y-5">
          {/* Desktop 4-Tab Bar + Dream World CTA (Mobile uses fixed bottom tab bar below) */}
          <div className="hidden items-center gap-3 lg:flex">
            <nav aria-label="App sections" className="glass grid flex-1 grid-cols-4 gap-1.5 rounded-2xl p-1.5">
              {sections.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchSection(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active ? "bg-teal text-white shadow-sm" : "text-ink-2 hover:bg-sand hover:text-ink"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge && <span className={`h-2 w-2 rounded-full ${active ? "bg-white" : "bg-sage"} animate-pulse`} />}
                  </button>
                );
              })}
            </nav>
            <DreamButton onClick={openDream} label={dreamLabel} size="lg" />
          </div>

          {/* TAB 1: OTTI & QUICK POUR | today's rhythm + check-in & quests, one widescreen view */}
          {section === "otti" && (
            <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
              <OttiHero
                dash={dash}
                mood={ottiMood}
                busy={busy}
                onLog={logDrink}
                justDrankKey={justDrankKey}
                pickerOpen={pickerOpen}
                onPickerChange={setPickerOpen}
                onOpenDream={openDream}
                tankHeight={isLg ? 410 : 300}
              />
              <div className="min-w-0 space-y-4">
                <RhythmCard dash={dash} onOpenWardrobe={() => switchSection("wardrobe")} />
                {dash.progression && (
                  <ProgressionStrip p={dash.progression} isGuest={isGuest} busy={busy} onCheckIn={checkIn} onClaim={claimQuest} />
                )}
                <AnimatePresence>
                  {nudge && <BreakNudge busy={busy} onWater={() => quickWater().then((r) => r && setNudge(false))} onStretch={goStretch} onDismiss={() => setNudge(false)} />}
                </AnimatePresence>
                {/* Compact 3-pill live status bar to jump straight to details without scrolling */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => switchSection("log")}
                    className="glass flex flex-col items-start rounded-2xl p-3 text-left transition hover:bg-sand"
                  >
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-teal-ink">
                      <Droplet size={13} /> {t.studio.hydration}
                    </span>
                    <span className="mt-1 font-display text-lg font-bold tabular-nums text-ink">{dash.hydration.percent}%</span>
                    <span className="text-[11px] tabular-nums text-ink-2">{fmtMl(dash.hydration.effectiveHydrationMl)} ml</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchSection("log")}
                    className="glass flex flex-col items-start rounded-2xl p-3 text-left transition hover:bg-sand"
                  >
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-terra-ink">
                      <Coffee size={13} /> Caffeine
                    </span>
                    <span className="mt-1 font-display text-lg font-bold tabular-nums text-ink">~{dash.caffeine.activeCaffeineMg}mg</span>
                    <span className="text-[11px] text-ink-2">{isVi ? "Cắt" : "Cut"} {dash.caffeine.safeCutoffTime}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchSection("focus")}
                    className="glass flex flex-col items-start rounded-2xl p-3 text-left transition hover:bg-sand"
                  >
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-sage-ink">
                      <Eye size={13} /> {isVi ? "Nghỉ mắt" : "Eyes"}
                    </span>
                    <span className="mt-1 font-display text-lg font-bold tabular-nums text-ink">{fmtClock(nextSec)}</span>
                    <span className="text-[11px] tabular-nums text-ink-2">{dash.eyeBreak.completedToday}/{dash.eyeBreak.targetToday}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FOCUS DESK, TASKS, SOUNDSCAPES & EYE BREAK — 2×2 across the full width */}
          {section === "focus" && (
            <div className="grid items-start gap-4 md:grid-cols-2 lg:gap-6">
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
              <SoundscapeMixer />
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
          )}

          {/* TAB 3: TIMELINE (wide left) | HYDRATION, CAFFEINE & 7-DAY STREAK (right) */}
          {section === "log" && (
            <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
              <Timeline
                dash={dash}
                busy={busy}
                onUndo={(id) => run(() => bff.deleteIntake(id), () => t.studio.toastRemoved)}
                onSaveSettings={(patch) => run(() => bff.updateSettings(patch), () => t.studio.toastSaved)}
                onLogNow={openPicker}
              />
              <div className="min-w-0 space-y-4">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
                  <HydrationCard dash={dash} />
                  <CaffeineCard dash={dash} />
                </div>
                <WeeklyStreak dash={dash} />
              </div>
            </div>
          )}

          {/* TAB 4: COVE SHOP (left) | STREAK SHIELD, SHARE CARD, ALERTS, OPTIONAL PHONE PREVIEW & DEMO (right) */}
          {section === "wardrobe" && (
            <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
              <div id="wardrobe" className="min-w-0">
                <CoveShop companion={companion} busy={busy} guest={isGuest} onShop={onShop} onAccessory={onAccessory} />
              </div>
              <div className="min-w-0 space-y-4">
                {dash.progression && (
                  <StreakShieldCard p={dash.progression} shells={companion.shells} isGuest={isGuest} busy={busy} onBuy={buyFreeze} />
                )}
                <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-4">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-ink">{t.desk.share}</p>
                    <p className="text-xs text-ink-2">
                      {isVi ? "Xuất thẻ ảnh tổng kết Otti hôm nay để lưu hoặc chia sẻ." : "Export today's Otti summary card as a PNG image."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openShare}
                    className="relative inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-terra px-3.5 py-2 text-xs font-bold text-white transition hover:bg-terra-deep"
                  >
                    {isGuest && <GuestLock />}
                    <Share2 size={14} /> {t.desk.share}
                  </button>
                </div>
                <DesktopAlertsBar alerts={alerts} paused={paused} onPause={() => setPaused((p) => !p)} nextSec={nextSec} />
                {/* Optional iPhone Live Activity preview — only rendered when opened */}
                <div>
                  <button
                    type="button"
                    aria-expanded={phoneOpen}
                    onClick={() => setPhoneOpen((v) => !v)}
                    className="glass flex w-full items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-ink"
                  >
                    <span className="flex items-center gap-2">
                      <Smartphone size={16} className="text-teal-ink" />
                      {isVi ? "Mô phỏng iPhone Live Activity" : "iPhone Live Activity preview"}
                    </span>
                    <span className="text-xs text-teal-ink">{phoneOpen ? (isVi ? "Ẩn" : "Hide") : isVi ? "Mở" : "Show"}</span>
                  </button>
                  <AnimatePresence>
                    {phoneOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden pt-4"
                      >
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
                        <div className="mx-auto mt-4 max-w-[360px]">
                          <Toggle label={t.demo.toggle} sub={t.demo.sub} checked={demo} onChange={setDemo} icon={<FlaskConical size={14} className="text-ink-2" />} />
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
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <AnimatePresence>
        {dreamOpen && (
          <DreamWorld
            onClose={closeDream}
            species={companion.species ?? "sea_otter"}
            habitat={companion.activeHabitat ?? "sunlit_cove"}
            accessory={companion.equippedAccessory}
            unlockedSpecies={companion.unlockedSpecies ?? []}
            paired={companion.pairedSpecies?.includes(companion.species) ?? false}
            pairedSpecies={companion.pairedSpecies ?? []}
            mood={ottiMood}
            waterPct={dash.hydration.percent}
            justDrankKey={justDrankKey}
            busy={busy}
            onPour={quickWater}
            timer={timer}
            taskTitle={focusTask?.title ?? null}
          />
        )}
      </AnimatePresence>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={dash.settings}
        busy={busy}
        onSave={(patch) => run(() => bff.updateSettings(patch), () => t.studio.toastSaved)}
      />
      <ShareCardModal open={shareOpen} onClose={() => setShareOpen(false)} dash={dash} />
      <Toasts toasts={toasts} raised={dreamOpen} />

      {/* Mobile Native Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          {sections.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchSection(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? "bg-teal-soft text-teal-ink" : "text-ink-2 active:bg-sand"
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge && (
                    <span className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-sage ring-2 ring-paper animate-pulse" />
                  )}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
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
      <p className="mr-auto flex items-center gap-2 text-sm font-medium text-ink">
        <Bell size={15} className="text-teal-ink" /> {t.alerts.title}
        <span className="rounded-lg bg-sand px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-2" title={t.alerts.tabOn}>
          {paused ? "⏸" : fmtClock(nextSec)} · Otti · PulseFlow
        </span>
      </p>
      {alerts.perm === "granted" ? (
        <>
          <span className={`${chip} bg-sage-soft text-sage-ink`}>
            <Check size={13} /> {t.alerts.notifyGranted}
          </span>
          <button type="button" onClick={alerts.test} className={`${chip} bg-sand text-ink-2 hover:bg-sand-2`}>
            {t.alerts.test}
          </button>
        </>
      ) : alerts.perm === "default" ? (
        <button type="button" onClick={alerts.request} className={`${chip} bg-teal text-white hover:bg-teal-deep`}>
          <Bell size={13} /> {t.alerts.notifyOn}
        </button>
      ) : (
        <span className={`${chip} bg-sand text-ink-2`}>
          <BellOff size={13} /> {alerts.perm === "denied" ? t.alerts.notifyDenied : t.alerts.notifyUnsupported}
        </span>
      )}
      <button
        type="button"
        aria-pressed={paused}
        onClick={onPause}
        className={`${chip} ${paused ? "bg-terra text-white" : "bg-sand text-ink hover:bg-sand-2"}`}
      >
        {paused ? <Play size={13} /> : <Pause size={13} />} {paused ? t.alerts.resume : t.alerts.pause}
      </button>
    </div>
  );
}

/* ---------------- Loading / error ---------------- */

/** Tiny lock badge on member-only buttons for guests. */
function GuestLock() {
  return (
    <span className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-ink text-white ring-2 ring-paper" aria-hidden>
      <Lock size={9} strokeWidth={3} />
    </span>
  );
}

function LoadingOrError({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const { t } = useLanguage();
  if (!error)
    return (
      <div className="grid min-h-dvh place-items-center">
        <div className="flex flex-col items-center gap-3 text-ink-2">
          <Loader2 className="animate-spin text-teal-ink" size={28} />
          <p className="text-sm">{t.studio.syncing}</p>
        </div>
      </div>
    );
  return (
    <div className="grid min-h-dvh place-items-center px-5">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <AlertTriangle className="mx-auto text-terra-ink" size={32} />
        <h1 className="mt-4 font-display text-xl font-semibold text-ink">{t.studio.cantReach}</h1>
        <p className="mt-2 text-sm text-ink-2">{t.studio.serverHint}</p>
        <p className="mt-3 text-xs text-muted">{error}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-xl bg-teal px-4 py-2 text-sm font-semibold text-white">
            <RefreshCw size={15} /> {t.studio.retry}
          </button>
          <Link href="/" className="rounded-xl bg-sand px-4 py-2 text-sm text-ink">{t.studio.backHome}</Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Otti hero: aquarium + Today's Rhythm ---------------- */

type LogFn = (type: DrinkType, ml: number, mg?: number, sugarG?: number, loggedAt?: string) => Promise<unknown>;

function useIsLg() {
  const [lg, setLg] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setLg(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return lg;
}

/** "✨ Thế giới ảo 3D" CTA: icon-only in the phone header, labelled everywhere else. */
function DreamButton({ onClick, label, size }: { onClick: () => void; label: string; size: "sm" | "lg" | "block" }) {
  const base =
    "group relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-bold text-white shadow-[0_8px_22px_-10px_rgba(91,76,214,0.75)] transition hover:brightness-110 active:scale-95 bg-[linear-gradient(120deg,#0E8A9D_0%,#5B6CF0_55%,#B06BE0_100%)]";
  const cls = {
    sm: "h-9 w-9 rounded-xl text-xs md:w-auto md:px-3",
    lg: "h-[52px] rounded-2xl px-5 text-sm",
    block: "w-full rounded-2xl px-4 py-2.5 text-sm",
  }[size];
  return (
    <button type="button" onClick={onClick} className={`${base} ${cls}`} aria-label={label} title={label}>
      <Sparkles size={size === "sm" ? 16 : 17} className="shrink-0 transition group-hover:rotate-12" />
      <span className={size === "sm" ? "hidden md:inline" : ""}>{label}</span>
    </button>
  );
}

function OttiHero({
  dash,
  mood,
  busy,
  onLog,
  justDrankKey,
  pickerOpen,
  onPickerChange,
  onOpenDream,
  tankHeight,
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
}) {
  const h = dash.hydration;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const { t, tr, lang } = useLanguage();
  const isVi = lang === "vi";
  const pour = "flex flex-col items-center justify-center rounded-2xl px-1.5 py-2.5 transition disabled:opacity-50";
  return (
    <div id="otti-hero" className="glass min-w-0 scroll-mt-24 space-y-4 rounded-[32px] p-4 sm:p-5">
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
      />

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
function RhythmCard({ dash, onOpenWardrobe }: { dash: DashboardViewModel; onOpenWardrobe: () => void }) {
  const e = dash.energy;
  const h = dash.hydration;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const color = STATE_COLOR[e.state] ?? ACCENT.hydra;
  const { t, tr } = useLanguage();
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
        <p className="mt-1.5 text-[11px] text-ink-2">{tr(e.nextActionTip)}</p>
      </div>
    </div>
  );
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

function CaffeineCard({ dash }: { dash: DashboardViewModel }) {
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
      <p className="flex items-center gap-2 text-sm font-medium text-sage-ink"><Eye size={16} /> {t.studio.eyeTitle}</p>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-sand p-0.5" role="tablist">
        {(["eye", "stretch"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            disabled={running}
            onClick={() => onModeChange(m)}
            className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold transition disabled:cursor-not-allowed ${mode === m ? "bg-sage-soft text-sage-ink" : "text-ink-2 hover:text-ink"}`}
          >
            {m === "eye" ? t.desk.eyeTab : t.desk.stretchTab}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={running ? left / dur : mode === "stretch" ? 1 : 1 - nextSec / Math.max(1, eb.intervalMin * 60)} size={76} stroke={6} color={ACCENT.eye}>
          <span className="font-display text-lg font-semibold tabular-nums text-ink">{running ? left : mode === "stretch" ? "45s" : fmtClock(nextSec)}</span>
        </Ring>
        <div className="min-w-0 text-xs">
          {mode === "stretch" ? (
            <AnimatePresence mode="wait">
              <motion.p key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-ink-2">
                {running ? (
                  <>
                    <span className="block font-semibold text-sage-ink">{t.desk.step(step)}</span>
                    {t.desk.stretchSteps[step - 1]}
                  </>
                ) : (
                  t.desk.stretchIdle
                )}
              </motion.p>
            </AnimatePresence>
          ) : (
            <p className="text-ink-2">{running ? t.studio.lookAway : nextSec === 0 ? t.studio.dueNow : t.studio.untilNext}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1" aria-label={t.studio.breaksAria(eb.completedToday, eb.targetToday)}>
            {Array.from({ length: eb.targetToday }, (_, i) => (
              <span key={i} className={`h-2 w-2 rounded-full ${i < eb.completedToday ? "bg-sage" : "bg-sand-2"}`} />
            ))}
          </div>
          <p className="mt-1 tabular-nums text-muted">{t.studio.todayCount(eb.completedToday, eb.targetToday)}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => (running ? setLeft(null) : setLeft(dur))}
        disabled={running && left === 0}
        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
          running ? "bg-sand text-ink-2 hover:bg-sand-2" : "bg-sage text-white hover:bg-sage-deep"
        }`}
      >
        {running ? <><X size={15} /> {t.studio.cancel}</> : <><Play size={15} /> {mode === "stretch" ? t.desk.startStretch : t.studio.startEye}</>}
      </button>
    </Card>
  );
}

/* ---------------- Timeline & streak ---------------- */

function toMinOfDay(hhmm: string, fallback: number) {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
}

function Timeline({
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

/* ---------------- Studio extras ---------------- */

function MiniApp({ dash, mood }: { dash: DashboardViewModel; mood: OttiDisplayMood }) {
  const color = STATE_COLOR[dash.energy.state] ?? ACCENT.hydra;
  const c = dash.companion ?? FALLBACK_COMPANION;
  const { tr } = useLanguage();
  return (
    <div className="flex flex-col items-center text-ink">
      <OttiAquarium mood={mood} accessory={c.equippedAccessory} species={c.species} habitat={c.activeHabitat} waterPct={dash.hydration.percent} height={200} actions={false} paired={c.pairedSpecies?.includes(c.species) ?? false} />
      <p className="mt-3 font-display text-lg font-semibold" style={{ color }}>{tr(dash.energy.state)}</p>
      <div className="mt-3 grid w-full grid-cols-3 gap-2 text-center text-[11px]">
        <div className="glass rounded-xl p-2"><Droplet size={13} className="mx-auto text-teal-ink" /><p className="mt-1 tabular-nums">{dash.hydration.percent}%</p></div>
        <div className="glass rounded-xl p-2"><Coffee size={13} className="mx-auto text-terra-ink" /><p className="mt-1 tabular-nums">~{dash.caffeine.activeCaffeineMg}mg</p></div>
        <div className="glass rounded-xl p-2"><Eye size={13} className="mx-auto text-sage-ink" /><p className="mt-1 tabular-nums">{dash.eyeBreak.completedToday}/{dash.eyeBreak.targetToday}</p></div>
      </div>
    </div>
  );
}

function SimulateControls(p: { busy: boolean; enabled: boolean; onWater: () => void; onEspresso: () => void; onEyeBreak: () => void; onReset: () => void }) {
  const btn = "flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition disabled:opacity-50";
  const { t } = useLanguage();
  return (
    <div className="glass mx-auto mt-3 max-w-[360px] rounded-[22px] p-4">
      <p className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-2">
        <span className="flex items-center gap-1.5"><Smartphone size={13} /> {t.studio.simulate}</span>
        {!p.enabled && <span className="normal-case tracking-normal text-terra-ink">{t.studio.liveOff}</span>}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={p.busy} onClick={p.onWater} className={`${btn} bg-teal-soft text-teal-ink hover:bg-teal/20`}><Droplet size={14} /> {t.studio.water}</button>
        <button type="button" disabled={p.busy} onClick={p.onEspresso} className={`${btn} bg-terra-soft text-terra-ink hover:bg-terra/20`}><Coffee size={14} /> {t.studio.espresso}</button>
        <button type="button" disabled={p.busy} onClick={p.onEyeBreak} className={`${btn} bg-sage-soft text-sage-ink hover:bg-sage/20`}><Eye size={14} /> {t.studio.completeEye}</button>
        <button type="button" disabled={p.busy} onClick={p.onReset} className={`${btn} bg-coral-soft text-coral-ink hover:bg-coral/20`}><RotateCcw size={14} /> {t.studio.reset}</button>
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

function Toasts({ toasts, raised }: { toasts: Toast[]; raised?: boolean }) {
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
