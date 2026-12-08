"use client";

/** Studio chrome: energy colours, desktop alerts bar, guest lock, loading/error, Dream World button, mini-app preview, simulate controls. */
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Coffee,
  Droplet,
  Eye,
  Loader2,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  Share2,
  Smartphone,
  Sparkles,
  Waves,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { useLanguage } from "@/lib/i18n";
import type { DashboardViewModel, DrinkType } from "@/lib/types";
import { fmtClock } from "../desk";
import { FALLBACK_COMPANION, OttiAquarium, type OttiDisplayMood } from "../otti";
import { ACCENT, LangSwitch } from "../ui";
import { AccountMenu } from "../auth";

export const STATE_COLOR: Record<DashboardViewModel["energy"]["state"], string> = {
  "Peak Flow": "#0B7485",
  "Steady Rhythm": "#2E7D5B",
  "Recharge Soon": "#AD7612",
  "Low Battery": "#C23D50",
  "No Data Yet": "#6F7871",
  "Caffeine Caution": "#C23D50",
};

/* ---------------- Desktop triggers: tab title, notifications, due chime ---------------- */

type NotifState = NotificationPermission | "unsupported";

export function useDesktopAlerts({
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

export function DesktopAlertsBar({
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
export function GuestLock() {
  return (
    <span className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-ink text-white ring-2 ring-paper" aria-hidden>
      <Lock size={9} strokeWidth={3} />
    </span>
  );
}

export function LoadingOrError({ error, onRetry }: { error: string | null; onRetry: () => void }) {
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

export type LogFn = (type: DrinkType, ml: number, mg?: number, sugarG?: number, loggedAt?: string) => Promise<unknown>;

export function useIsLg() {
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
export function DreamButton({ onClick, label, size }: { onClick: () => void; label: string; size: "sm" | "lg" | "block" }) {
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

/* ---------------- Studio extras ---------------- */

export function MiniApp({ dash, mood }: { dash: DashboardViewModel; mood: OttiDisplayMood }) {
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

export function SimulateControls(p: { busy: boolean; enabled: boolean; onWater: () => void; onEspresso: () => void; onEyeBreak: () => void; onReset: () => void }) {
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
export function beep() {
  try {
    tone(880, 0, new AudioContext(), 0.08, 0.5);
  } catch {
    /* audio unavailable */
  }
}

/** Gentle two-note chime when a break becomes due. */
export function chime() {
  try {
    const ctx = new AudioContext();
    tone(659, 0, ctx);
    tone(988, 0.22, ctx);
  } catch {
    /* audio unavailable */
  }
}

/* ---------------- Top header & mobile tab bar ---------------- */

export type AppSection = "otti" | "focus" | "log" | "wardrobe";
export type SectionTab = { id: AppSection; label: string; icon: React.ReactNode; badge?: boolean };

/** Sticky top bar (desktop + mobile): brand / back link, Dream World, share, account pill, language, settings. */
export function StudioHeader({
  account,
  isGuest,
  dreamLabel,
  onOpenDream,
  onOpenShare,
  onOpenSettings,
}: {
  account: ComponentProps<typeof AccountMenu>;
  isGuest: boolean;
  dreamLabel: string;
  onOpenDream: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useLanguage();
  return (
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
          <DreamButton onClick={onOpenDream} label={dreamLabel} size="sm" />
          <button
            type="button"
            onClick={onOpenShare}
            className="relative hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-terra px-2.5 text-xs font-bold text-white transition hover:bg-terra-deep sm:flex xl:px-3"
            aria-label={t.desk.share}
            title={t.desk.share}
          >
            {isGuest && <GuestLock />}
            <Share2 size={15} className="shrink-0" /> <span className="hidden xl:inline">{t.desk.share}</span>
          </button>
          <AccountMenu {...account} />
          <LangSwitch />
          <button
            type="button"
            onClick={onOpenSettings}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-ink-2 transition hover:bg-sand-2 hover:text-ink"
            aria-label={t.studio.openSettings}
          >
            <Settings size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}

/** Mobile-only fixed bottom tab bar. */
export function MobileTabBar({ sections, section, onSwitch }: { sections: SectionTab[]; section: AppSection; onSwitch: (next: AppSection) => void }) {
  return (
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
              onClick={() => onSwitch(item.id)}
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
  );
}
