"use client";

import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { Droplet, Eye, Lock, Plus, Smartphone, LayoutGrid, Zap, Coffee, Flashlight, Camera, Target } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { useLanguage } from "@/lib/i18n";
import type { LiveActivityViewModel } from "@/lib/types";
import { OttiAvatar, type OttiDisplayMood } from "./otti";
import { ACCENT, Ring, caffeineTone, fmtMl } from "./ui";

export type IslandMode = "minimal" | "compact" | "expanded";
export type PhoneScreen = "app" | "lock" | "home";

const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
/** Otti's live mood/accessory for the phone surfaces; `override` lets /app show "resting" during a break. */
function useOtti(live: LiveActivityViewModel, override?: OttiDisplayMood) {
  return { mood: override ?? live.companion?.mood ?? "chill", accessory: live.companion?.equippedAccessory ?? "none" } as const;
}

/* ---------------- Dynamic Island ---------------- */

export function DynamicIsland({
  live,
  mode,
  onModeChange,
  onQuickLog,
  busy,
  ottiMood,
  focusClock,
}: {
  live: LiveActivityViewModel;
  mode: IslandMode;
  onModeChange: (m: IslandMode) => void;
  onQuickLog?: () => void;
  busy?: boolean;
  ottiMood?: OttiDisplayMood;
  /** "MM:SS" while a focus session is active: the island shows the live focus timer. */
  focusClock?: string | null;
}) {
  const next: Record<IslandMode, IslandMode> = { minimal: "compact", compact: "expanded", expanded: "minimal" };
  const { minimal, compact, expanded } = live.dynamicIsland;
  const otti = useOtti(live, ottiMood);
  const { t, tr } = useLanguage();

  if (!live.enabled) {
    return <div className="mx-auto h-[34px] w-[118px] rounded-full bg-black" aria-label={t.phone.islandOff} />;
  }

  return (
    <div className="flex items-start justify-center gap-2">
      <motion.div
        role="button"
        tabIndex={0}
        initial={false}
        animate={{
          borderRadius: mode === "expanded" ? 36 : 999,
          width: mode === "expanded" ? 300 : mode === "compact" ? 248 : 118,
          height: mode === "expanded" ? 202 : 34,
        }}
        transition={spring}
        onClick={() => onModeChange(next[mode])}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onModeChange(next[mode]);
          }
        }}
        aria-label={t.phone.islandAria(t.modes[mode])}
        className="relative cursor-pointer overflow-hidden bg-black text-left text-white outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 shadow-[0_8px_30px_rgb(0_0_0/0.6)]"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {mode === "compact" && (
            <motion.div
              key="compact"
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(4px)" }}
              className="flex h-[34px] items-center justify-between px-2.5"
            >
              <span className="flex items-center gap-1.5">
                <OttiAvatar mood={otti.mood} accessory={otti.accessory} size={24} ring={compact.accentColor} />
                <span className="text-[13px] font-semibold tabular-nums" style={{ color: compact.accentColor }}>
                  {compact.leadingText}
                </span>
              </span>
              {focusClock ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold tabular-nums text-violet-200">
                  <Target size={13} className="animate-pulse" /> {focusClock}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[13px] font-semibold tabular-nums text-violet-300">
                  <Eye size={13} />
                  {/* trailingText is "<n>m" from the BFF; re-render the unit in the UI language */}
                  {Number.isNaN(parseInt(compact.trailingText, 10)) ? compact.trailingText : t.min(parseInt(compact.trailingText, 10))}
                </span>
              )}
            </motion.div>
          )}
          {mode === "expanded" && (
            <motion.div
              key="expanded"
              initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
              className="p-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <OttiAvatar mood={otti.mood} accessory={otti.accessory} size={22} />
                  {tr(expanded.title)}
                </span>
                <span className="text-[11px] text-slate-400">{tr(expanded.energyState)}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Ring value={expanded.energyScore / 100} size={58} stroke={5} color={ACCENT.hydra}>
                  <span className="text-lg font-bold tabular-nums">{expanded.energyScore}</span>
                </Ring>
                <div className="grid flex-1 grid-cols-3 gap-2 text-[11px]">
                  <Stat icon={<Droplet size={12} />} color={ACCENT.hydra} value={`${expanded.hydrationPct}%`} sub={`${fmtMl(expanded.effectiveHydrationMl)}ml`} />
                  <Stat
                    icon={<Coffee size={12} />}
                    color={caffeineTone[expanded.caffeineStatus].color}
                    value={`${expanded.activeCaffeineMg}mg`}
                    sub={t.caffeine[expanded.caffeineStatus]}
                  />
                  <Stat icon={<Eye size={12} />} color={ACCENT.eye} value={t.min(expanded.nextEyeBreakMin)} sub={t.phone.eyeBreak} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div className="flex gap-1" aria-label={t.phone.weeklyAria}>
                  {expanded.weeklyCompletedDays.map((done, i) => (
                    <span
                      key={i}
                      className="grid h-5 w-5 place-items-center rounded-full text-[9px] font-semibold"
                      style={{ background: done ? ACCENT.hydra : "rgb(255 255 255 / 0.08)", color: done ? "#04111a" : "#94a3b8" }}
                    >
                      {t.phone.weekLetters[i]}
                    </span>
                  ))}
                </div>
                <QuickAction label={tr(expanded.quickActionLabel)} onQuickLog={onQuickLog} busy={busy} />
              </div>
              {focusClock ? (
                <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold tabular-nums text-violet-200">
                  <Target size={12} /> {t.desk.focusTitle} · {focusClock}
                </p>
              ) : (
                <p className="mt-2 text-[10px] text-slate-500">{t.phone.nextNudge(expanded.nextDrinkReminderMin)}</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <AnimatePresence>
        {mode === "minimal" && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.4, x: -24 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.4, x: -24 }}
            transition={spring}
            onClick={() => onModeChange("compact")}
            aria-label={t.phone.hydrationAria(minimal.hydrationPct)}
            className="grid h-[34px] w-[34px] place-items-center rounded-full bg-black"
          >
            <Ring value={minimal.hydrationPct / 100} size={30} stroke={2.5} color={minimal.accentColor}>
              <OttiAvatar mood={otti.mood} accessory={otti.accessory} size={22} />
            </Ring>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function Stat({ icon, color, value, sub }: { icon: React.ReactNode; color: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-white/[0.06] px-2 py-1.5">
      <div className="flex items-center gap-1" style={{ color }}>
        {icon}
        <span className="font-semibold tabular-nums text-white">{value}</span>
      </div>
      <div className="mt-0.5 truncate text-[9.5px] text-slate-400">{sub}</div>
    </div>
  );
}

/** Real quick-log when a handler is supplied; otherwise links to the app (marketing preview). */
function QuickAction({ label, onQuickLog, busy }: { label: string; onQuickLog?: () => void; busy?: boolean }) {
  const cls =
    "inline-flex items-center gap-1 rounded-full bg-cyan-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 transition active:scale-95 disabled:opacity-60";
  if (!onQuickLog)
    return (
      <Link href="/app" className={cls} onClick={(e) => e.stopPropagation()}>
        <Plus size={12} /> {label}
      </Link>
    );
  return (
    <button
      type="button"
      disabled={busy}
      className={cls}
      onClick={(e) => {
        e.stopPropagation();
        onQuickLog();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Plus size={12} /> {label}
    </button>
  );
}

/* ---------------- Lock Screen ---------------- */

export function LockScreenActivity({ live, ottiMood }: { live: LiveActivityViewModel; ottiMood?: OttiDisplayMood }) {
  const ls = live.lockScreen;
  const otti = useOtti(live, ottiMood);
  const tone = caffeineTone[live.dynamicIsland.expanded.caffeineStatus];
  const { t, tr } = useLanguage();
  // Rebuilt from structured fields so the copy follows the UI language (BFF sends English).
  const headline = `${fmtMl(live.homeWidget.effectiveHydrationMl)} / ${fmtMl(live.homeWidget.goalMl)} ml · ${tr(live.dynamicIsland.expanded.energyState)}`;
  return (
    <div className="flex h-full flex-col items-center px-4 pt-16">
      <p className="text-sm font-medium text-white/70">{t.phone.lockDate}</p>
      <p className="font-display text-7xl font-semibold tracking-tight text-white/90">9:41</p>
      <div className="flex-1" />
      {live.enabled ? (
        <motion.div
          key={live.updatedAt}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass mb-24 w-full rounded-[26px] p-4 text-white"
        >
          <div className="flex items-center gap-3">
            <Ring value={ls.hydrationPct / 100} size={50} stroke={4} color={ACCENT.hydra}>
              <OttiAvatar mood={otti.mood} accessory={otti.accessory} size={38} />
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">{headline}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-300">{t.phone.subline(ls.nextBreakMin, ls.caffeineMg)}</p>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400"
              initial={false}
              animate={{ width: `${Math.min(100, ls.hydrationPct)}%` }}
              transition={{ type: "spring", stiffness: 70, damping: 16 }}
            />
          </div>
          <div className="mt-2.5 flex justify-between text-[10.5px] text-slate-300">
            <span className="flex items-center gap-1"><Zap size={11} className="text-cyan-300" /> {t.phone.energy} {ls.energyScore}</span>
            <span className="flex items-center gap-1"><Coffee size={11} style={{ color: tone.color }} /> {ls.caffeineMg}mg</span>
            <span className="flex items-center gap-1"><Eye size={11} className="text-violet-300" /> {t.min(ls.nextBreakMin)}</span>
          </div>
        </motion.div>
      ) : (
        <p className="mb-28 rounded-full bg-black/40 px-4 py-2 text-xs text-slate-400">{t.phone.liveOff}</p>
      )}
      <div className="absolute inset-x-8 bottom-10 flex justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-white/10 backdrop-blur"><Flashlight size={18} /></span>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-white/10 backdrop-blur"><Camera size={18} /></span>
      </div>
    </div>
  );
}

/* ---------------- Home Screen + Square Widget ---------------- */

const APP_TINTS = ["#1e293b", "#0f766e", "#4c1d95", "#7c2d12", "#164e63", "#3f3f46", "#1e3a8a", "#831843"];

export function HomeScreen({ live, onQuickLog, busy, ottiMood }: { live: LiveActivityViewModel; onQuickLog?: () => void; busy?: boolean; ottiMood?: OttiDisplayMood }) {
  return (
    <div className="grid grid-cols-4 gap-x-4 gap-y-5 px-5 pt-16">
      <div className="col-span-2 row-span-2">
        <SquareWidget live={live} onQuickLog={onQuickLog} busy={busy} ottiMood={ottiMood} />
      </div>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className="aspect-square w-full rounded-[14px]" style={{ background: `linear-gradient(145deg, ${APP_TINTS[i % 8]}, #0b1220)` }} />
          <span className="h-1.5 w-8 rounded-full bg-white/15" />
        </div>
      ))}
    </div>
  );
}

export function SquareWidget({ live, onQuickLog, busy, ottiMood }: { live: LiveActivityViewModel; onQuickLog?: () => void; busy?: boolean; ottiMood?: OttiDisplayMood }) {
  const w = live.homeWidget;
  const otti = useOtti(live, ottiMood);
  const pct = Math.min(100, w.hydrationPct);
  const { t } = useLanguage();
  const btn =
    "relative z-10 mt-auto flex w-full items-center justify-center gap-1 rounded-xl bg-white/15 py-1.5 text-[12px] font-bold text-white backdrop-blur transition hover:bg-white/25 active:scale-95 disabled:opacity-60";
  return (
    <div className="relative flex aspect-square flex-col overflow-hidden rounded-[22px] bg-[#0a1726] p-3 text-white ring-1 ring-white/10">
      {/* liquid fill */}
      <motion.div
        className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-cyan-500/50 to-cyan-400/20"
        initial={false}
        animate={{ height: `${pct}%` }}
        transition={{ type: "spring", stiffness: 60, damping: 14 }}
      >
        <svg className="animate-wave absolute -top-2 left-0 h-3 w-[200%]" viewBox="0 0 200 10" preserveAspectRatio="none">
          <path d="M0 5 Q 12.5 0 25 5 T 50 5 T 75 5 T 100 5 T 125 5 T 150 5 T 175 5 T 200 5 V10 H0Z" fill="rgb(34 211 238 / 0.35)" />
        </svg>
      </motion.div>
      <div className="relative z-10 flex items-center justify-between text-[10px] font-semibold text-cyan-200">
        <span className="flex items-center gap-1"><Droplet size={11} /> PulseFlow</span>
        <OttiAvatar mood={otti.mood} accessory={otti.accessory} size={30} ring="rgb(165 243 252 / 0.6)" />
      </div>
      <p className="relative z-10 -mt-1 font-display text-2xl font-bold leading-tight tabular-nums">{w.hydrationPct}%</p>
      <p className="relative z-10 text-[10px] text-slate-300">
        {fmtMl(w.effectiveHydrationMl)} / {fmtMl(w.goalMl)} ml
      </p>
      <p className="relative z-10 mb-1.5 mt-0.5 truncate text-[10px] text-violet-200">{t.phone.countdown(live.lockScreen.nextBreakMin)}</p>
      {onQuickLog ? (
        <button type="button" disabled={busy} onClick={onQuickLog} className={btn}>
          <Plus size={13} /> {w.quickLogDrink.label}
        </button>
      ) : (
        <Link href="/app" className={btn}>
          <Plus size={13} /> {w.quickLogDrink.label}
        </Link>
      )}
    </div>
  );
}

/* ---------------- Phone frame + studio ---------------- */

export function IPhoneFrame({ children, wallpaper, statusBar = true }: { children: React.ReactNode; wallpaper: string; statusBar?: boolean }) {
  return (
    <div className="relative mx-auto w-[332px] shrink-0 rounded-[58px] bg-gradient-to-b from-[#3a3f4a] via-[#1d2129] to-[#3a3f4a] p-[7px] shadow-[0_40px_120px_-20px_rgb(34_211_238/0.25),0_0_0_1px_rgb(255_255_255/0.08)]">
      {/* side buttons */}
      <span className="absolute -left-[3px] top-28 h-8 w-[3px] rounded-l bg-[#2a2f38]" />
      <span className="absolute -left-[3px] top-40 h-14 w-[3px] rounded-l bg-[#2a2f38]" />
      <span className="absolute -right-[3px] top-36 h-20 w-[3px] rounded-r bg-[#2a2f38]" />
      <div className="relative h-[680px] overflow-hidden rounded-[51px] bg-black" style={{ background: wallpaper }}>
        <div className={`absolute inset-x-0 top-0 z-10 flex justify-between px-8 pt-4 text-[13px] font-semibold text-white transition-opacity ${statusBar ? "" : "opacity-0"}`}>
          <span>9:41</span>
          <span className="flex items-center gap-1 text-[11px]">5G ▮▮▮</span>
        </div>
        {children}
        <span className="absolute bottom-2 left-1/2 h-1 w-32 -translate-x-1/2 rounded-full bg-white/60" />
      </div>
    </div>
  );
}

const WALLPAPERS: Record<PhoneScreen, string> = {
  app: "radial-gradient(120% 60% at 50% 0%, #0f2a3a 0%, #070b14 60%)",
  lock: "radial-gradient(90% 60% at 20% 20%, #312e81 0%, transparent 60%), radial-gradient(80% 60% at 90% 80%, #0e7490 0%, transparent 60%), #070b14",
  home: "radial-gradient(100% 70% at 80% 10%, #4c1d95 0%, transparent 55%), radial-gradient(90% 60% at 10% 90%, #155e75 0%, transparent 60%), #070b14",
};

export function PhoneStudio({
  live,
  screen,
  onScreenChange,
  mode,
  onModeChange,
  onQuickLog,
  busy,
  appScreen,
  ottiMood,
  focusClock,
}: {
  live: LiveActivityViewModel;
  screen: PhoneScreen;
  onScreenChange: (s: PhoneScreen) => void;
  mode: IslandMode;
  onModeChange: (m: IslandMode) => void;
  onQuickLog?: () => void;
  busy?: boolean;
  ottiMood?: OttiDisplayMood;
  focusClock?: string | null;
  /** Content shown under the island on the "app" screen. */
  appScreen?: React.ReactNode;
}) {
  const groupId = useId(); // namespace layoutId so multiple studios on one page don't collide
  const { t } = useLanguage();
  const screens: Array<{ id: PhoneScreen; label: string; icon: React.ReactNode }> = [
    { id: "app", label: t.phone.screens.app, icon: <Smartphone size={14} /> },
    { id: "lock", label: t.phone.screens.lock, icon: <Lock size={14} /> },
    { id: "home", label: t.phone.screens.home, icon: <LayoutGrid size={14} /> },
  ];
  const handleScreenChange = (nextScreen: PhoneScreen) => {
    onScreenChange(nextScreen);
    if (nextScreen === "home" && mode === "expanded") {
      onModeChange("compact");
    }
  };
  return (
    <div className="flex flex-col items-center gap-5">
      <Segmented options={screens} value={screen} onChange={handleScreenChange} layoutKey={`${groupId}-screen`} />
      <IPhoneFrame wallpaper={WALLPAPERS[screen]} statusBar={screen === "lock" || mode === "minimal" || !live.enabled}>
        <div className="absolute inset-x-0 top-[11px] z-20">
          <LayoutGroup id={groupId}>
            {screen === "lock" ? (
              <div className="mx-auto h-[34px] w-[118px] rounded-full bg-black" />
            ) : (
              <DynamicIsland live={live} mode={mode} onModeChange={onModeChange} onQuickLog={onQuickLog} busy={busy} ottiMood={ottiMood} focusClock={focusClock} />
            )}
          </LayoutGroup>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={screen}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.28 }}
          >
            {screen === "lock" && <LockScreenActivity live={live} ottiMood={ottiMood} />}
            {screen === "home" && <HomeScreen live={live} onQuickLog={onQuickLog} busy={busy} ottiMood={ottiMood} />}
            {screen === "app" && <div className="h-full overflow-hidden px-5 pt-[228px]">{appScreen ?? <DefaultAppScreen live={live} />}</div>}
          </motion.div>
        </AnimatePresence>
      </IPhoneFrame>
      {screen !== "lock" && (
        <Segmented
          options={(["minimal", "compact", "expanded"] as const).map((m) => ({ id: m, label: t.modes[m] }))}
          value={mode}
          onChange={onModeChange}
          layoutKey={`${groupId}-mode`}
        />
      )}
    </div>
  );
}

function DefaultAppScreen({ live }: { live: LiveActivityViewModel }) {
  const e = live.dynamicIsland.expanded;
  const { t } = useLanguage();
  return (
    <div className="space-y-3 text-white">
      <p className="text-center text-xs text-slate-400">{t.phone.anyApp}</p>
      {[
        { l: t.phone.hydration, v: `${e.hydrationPct}%`, c: ACCENT.hydra, p: e.hydrationPct / 100 },
        { l: t.phone.caffeineActive, v: `${e.activeCaffeineMg}mg`, c: ACCENT.caff, p: Math.min(1, e.activeCaffeineMg / 300) },
        { l: t.phone.eyeBreakIn, v: t.min(e.nextEyeBreakMin), c: ACCENT.eye, p: 1 - Math.min(1, e.nextEyeBreakMin / 20) },
      ].map((r) => (
        <div key={r.l} className="glass rounded-2xl p-3">
          <div className="flex justify-between text-xs">
            <span className="text-slate-300">{r.l}</span>
            <span className="font-semibold tabular-nums">{r.v}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-white/10">
            <motion.div className="h-full rounded-full" style={{ background: r.c }} initial={false} animate={{ width: `${r.p * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutKey,
}: {
  options: Array<{ id: T; label: string; icon?: React.ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  layoutKey: string;
}) {
  return (
    <div className="glass inline-flex rounded-full p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className="relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white aria-selected:text-slate-950"
        >
          {value === o.id && (
            <motion.span layoutId={layoutKey} className="absolute inset-0 rounded-full bg-cyan-300" transition={spring} />
          )}
          <span className="relative flex items-center gap-1.5">
            {o.icon}
            {o.label}
          </span>
        </button>
      ))}
    </div>
  );
}
