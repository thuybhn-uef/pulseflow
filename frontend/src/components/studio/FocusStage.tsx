"use client";

/** V14 Focus Sanctuary stage: the live 3D aquarium on Tab 2 plus a calm StageBar under it. */
import { Check, Droplet, Maximize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import type { DailyTaskRecord, DashboardViewModel } from "@/lib/types";
import { useSoundscape } from "@/lib/useSoundscape";
import { fmtClock, type FocusTimer } from "../desk";
import { FALLBACK_COMPANION, OttiAquarium, speciesName, type OttiDisplayMood } from "../otti";

const SOUND_ORDER = ["quietOcean", "rainyCafe", "deepCode"] as const;

/** Static stand-in while the fullscreen Dream World owns the only WebGL context. */
export function TankRest({ height }: { height: number }) {
  return <div aria-hidden className="w-full rounded-[24px] bg-gradient-to-b from-[#D7F1F3] via-[#A6DCE2] to-[#6CBCC7]" style={{ height }} />;
}

/** Shared ambient-audio quick control (same store as the mixer and the Dream HUD). */
function SoundPill() {
  const { t } = useLanguage();
  const a = useSoundscape();
  const label = a.preset ? t.desk.presets[a.preset] : t.desk.customMix;
  const next = () => {
    const i = a.preset ? SOUND_ORDER.indexOf(a.preset) : -1;
    a.applyPreset(SOUND_ORDER[(i + 1) % SOUND_ORDER.length]);
  };
  return (
    <span className="flex min-w-0 items-center rounded-full bg-sand">
      <button
        type="button"
        disabled={!a.supported}
        onClick={() => a.toggle(a.blocked ? true : undefined)}
        aria-pressed={a.playing}
        aria-label={a.blocked ? t.desk.audioBlocked : a.playing ? t.desk.mute : t.desk.play}
        title={a.blocked ? t.desk.audioBlocked : undefined}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink transition hover:bg-sand-2 disabled:opacity-50 ${a.blocked ? "animate-pulse" : ""}`}
      >
        {a.playing && a.volume > 0 ? <Volume2 size={15} /> : <VolumeX size={15} />}
      </button>
      <button
        type="button"
        disabled={!a.supported}
        onClick={next}
        aria-label={`${t.desk.soundTitle}: ${label}`}
        className="min-w-0 truncate py-2 pl-1 pr-3 text-xs font-semibold text-ink disabled:opacity-50"
      >
        {label}
      </button>
    </span>
  );
}

export function FocusStage({
  dash,
  timer,
  task,
  mood,
  isLg,
  dreamOpen,
  busy,
  justDrankKey,
  onPour,
  onOpenDream,
}: {
  dash: DashboardViewModel;
  timer: FocusTimer;
  task: DailyTaskRecord | null;
  mood: OttiDisplayMood;
  isLg: boolean;
  dreamOpen: boolean;
  busy: boolean;
  justDrankKey: number;
  onPour: () => void;
  onOpenDream: () => void;
}) {
  const { t } = useLanguage();
  const c = dash.companion ?? FALLBACK_COMPANION;
  const name = speciesName(c.species);
  const height = isLg ? 480 : 260;
  const elapsed = timer.total - timer.remaining;
  const btn = "flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition disabled:opacity-40";
  const fullscreen = (labelAlways: boolean) => (
    <button
      type="button"
      onClick={onOpenDream}
      aria-label={t.desk.fullscreen3d}
      className={`${btn} bg-[#4B4FC9] text-white shadow-sm hover:bg-[#3F43B0] active:scale-95`}
    >
      <Maximize2 size={14} /> <span className={labelAlways ? "" : "hidden sm:inline"}>{t.desk.fullscreen3d}</span>
    </button>
  );

  return (
    <div
      className={`glass relative min-w-0 rounded-[30px] p-3 transition sm:p-4 ${
        timer.active ? "shadow-[0_0_60px_-18px_rgba(46,125,91,0.55)] ring-2 ring-sage/40" : ""
      }`}
    >
      {dreamOpen ? (
        <TankRest height={height} />
      ) : (
        <OttiAquarium
          mood={mood}
          accessory={c.equippedAccessory}
          species={c.species}
          habitat={c.activeHabitat}
          waterPct={dash.hydration.percent}
          height={height}
          justDrankKey={justDrankKey}
          actions={!timer.active}
          onExpand={onOpenDream}
          paired={c.pairedSpecies?.includes(c.species) ?? false}
          soundEnabled={dash.settings.soundEnabled}
        />
      )}

      {/* StageBar: always below the tank, never over its bubble / 3D badge / Dream button */}
      <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
        {timer.active ? (
          <>
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-display text-3xl font-bold leading-none tabular-nums text-ink">{fmtClock(timer.remaining)}</p>
              <p className="mt-1 truncate text-xs text-ink-2">{task?.title ?? t.desk.stageWith(name)}</p>
            </div>
            <button
              type="button"
              onClick={timer.running ? timer.pause : timer.resume}
              aria-label={timer.running ? t.desk.pause : t.desk.resume}
              className={`${btn} ${timer.running ? "bg-sand-2 text-ink" : "bg-sage text-white hover:bg-sage-deep"}`}
            >
              {timer.running ? <Pause size={14} /> : <Play size={14} />}
              <span className="hidden sm:inline">{timer.running ? t.desk.pause : t.desk.resume}</span>
            </button>
            <button
              type="button"
              disabled={elapsed < 60}
              title={elapsed < 60 ? t.desk.finishEarlyHint : undefined}
              onClick={timer.finishEarly}
              aria-label={t.desk.finishEarly}
              className={`${btn} bg-sage-soft text-sage-ink hover:bg-sage/20`}
            >
              <Check size={14} /> <span className="hidden sm:inline">{t.desk.finishEarly}</span>
            </button>
            <SoundPill />
            <button type="button" disabled={busy} onClick={onPour} aria-label={t.desk.quickPour} className={`${btn} bg-teal-soft text-teal-ink hover:bg-teal/20`}>
              <Droplet size={14} /> <span className="hidden sm:inline">{t.desk.quickPour}</span>
            </button>
            {fullscreen(false)}
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1 basis-48 text-sm text-ink-2">{t.desk.stageIdle(name)}</p>
            <SoundPill />
            {fullscreen(true)}
          </>
        )}
      </div>
    </div>
  );
}
