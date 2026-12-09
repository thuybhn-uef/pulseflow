"use client";

/** PulseFlowStudio: top-level state orchestrator + 4-tab layout shell. */
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Coffee,
  Droplet,
  Eye,
  FlaskConical,
  Share2,
  Smartphone,
  Store,
  Timer,
  Waves,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { chime, pour } from "@/lib/audio";
import { BFF_URL, BffError, bff } from "@/lib/bff";
import { useLanguage } from "@/lib/i18n";
import type { AccessoryId, AuthMeResponse, CompanionSpecies, HabitatId, AuthMutationResponse, DailyTaskRecord, DashboardViewModel, DrinkType, LiveActivityViewModel, QuestId, Snapshots } from "@/lib/types";
import { useAuthText } from "../auth";
import DreamWorld from "../dream-world";
import { BreakNudge, FocusDeskCard, ShareCardModal, TopTasksCard, fmtClock, useFocusTimer } from "../desk";
import { FALLBACK_COMPANION, HABITAT_INFO, PAIR_INFO, speciesName, type OttiDisplayMood } from "../otti";
import { CoveShop, type ShopAction } from "../shop";
import { PhoneStudio, type IslandMode, type PhoneScreen } from "../phone";
import { ProgressionStrip, StreakShieldCard } from "../progression";
import { fmtMl } from "../ui";
import { DesktopAlertsBar, DreamButton, GuestLock, LoadingOrError, MiniApp, MobileTabBar, SimulateControls, StudioHeader, useDesktopAlerts, useIsLg, type AppSection, type SectionTab } from "./StudioHeader";
import { OttiHero, RhythmCard } from "./HeroCards";
import { SoundscapeMixer } from "./SoundscapeMixer";
import { CaffeineCard, HydrationCard, Timeline, WeeklyStreak } from "./LogCards";
import { EyeBreakCard, SettingsDrawer, Toasts, Toggle, type BreakMode, type Toast } from "./Modals";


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
      !(e instanceof BffError)
        ? null
        : e.code === "NETWORK_ERROR"
          ? t.studio.networkError(BFF_URL)
          : e.code === "RATE_LIMITED" || e.status === 429
            ? t.studio.rateLimited
            : tr(e.message),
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

  /** App Store 5.1.1(v): erase the member, then reload as a fresh guest. */
  const onDeleteAccount = async () => {
    try {
      await bff.deleteAccount();
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
      return false;
    }
    await load();
    toast(at.toastDeleted);
    return true;
  };

  /** V13 data portability: save the member's export as pulseflow-data.json. */
  const onExportData = async () => {
    try {
      const data = await bff.exportAccountData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "pulseflow-data.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(t.settings.exportDone);
    } catch (e) {
      toast(errText(e) ?? t.studio.somethingWrong, "err");
    }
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
    if (r) {
      setJustDrankKey((k) => k + 1);
      if (dash?.settings.soundEnabled) pour();
    }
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

  const sections: SectionTab[] = [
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

      <StudioHeader
        account={{ auth, shells: companion.shells, onAuthed, onLogout, onDeleteAccount, modalOpen: authOpen, onModalOpenChange: onAuthOpenChange, note: authNote }}
        isGuest={isGuest}
        dreamLabel={dreamLabel}
        onOpenDream={openDream}
        onOpenShare={openShare}
        onOpenSettings={() => setSettingsOpen(true)}
      />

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
            soundEnabled={dash.settings.soundEnabled}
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
        onDeleteAccount={!isGuest && auth?.user ? onDeleteAccount : undefined}
        onExportData={!isGuest && auth?.user ? onExportData : undefined}
      />
      <ShareCardModal open={shareOpen} onClose={() => setShareOpen(false)} dash={dash} />
      <Toasts toasts={toasts} raised={dreamOpen} />

      {/* Mobile Native Bottom Navigation Bar */}
      <MobileTabBar sections={sections} section={section} onSwitch={switchSection} />
    </div>
  );
}
