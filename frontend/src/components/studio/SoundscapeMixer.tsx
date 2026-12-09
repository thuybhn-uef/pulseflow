"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { CHANNELS, PRESETS, type PresetId } from "@/lib/soundscapes";
import { useSoundscape } from "@/lib/useSoundscape";

const CH_ICON: Record<(typeof CHANNELS)[number], string> = { ocean: "🌊", rain: "🌧", brown: "🟤", pad: "🎹" };

/** Tab 2 mixer: a view over the shared audio store (also driven from the Dream World HUD). */
/** `compact` (during a focus session): channel sliders fold into a "Customize channels" disclosure. */
export function SoundscapeMixer({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const s = useSoundscape();
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const iPadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent) || iPadOs);
  }, []);

  const channels = (
    <div className={`grid gap-3 sm:grid-cols-2 ${compact ? "mt-2" : "mt-3"}`}>
      {CHANNELS.map((ch) => (
        <label key={ch} className="flex items-center gap-3 rounded-xl bg-sand px-3 py-2 text-xs text-ink-2">
          <span className="w-28 shrink-0 sm:w-32">
            {CH_ICON[ch]} {t.desk.channels[ch]}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(s.mix[ch] * 100)}
            onChange={(e) => s.setMix({ ...s.mix, [ch]: Number(e.target.value) / 100 })}
            aria-label={t.desk.volumeAria(t.desk.channels[ch])}
            disabled={!s.supported}
            className="min-w-0 flex-1 disabled:opacity-50"
          />
          <span className="w-8 text-right tabular-nums text-muted">{Math.round(s.mix[ch] * 100)}</span>
        </label>
      ))}
    </div>
  );

  return (
    <div className="glass rounded-[26px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold text-ink">🎧 {t.desk.soundTitle}</p>
          <p className="text-xs text-ink-2">{s.supported ? t.desk.soundSub : t.desk.audioUnsupported}</p>
        </div>
        <button
          type="button"
          aria-pressed={s.playing}
          disabled={!s.supported}
          onClick={() => s.toggle()}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${s.playing ? "bg-sand-2 text-ink hover:bg-sand-2" : "bg-teal text-white hover:bg-teal-deep"}`}
        >
          {s.playing ? <><VolumeX size={15} /> {t.desk.mute}</> : <><Volume2 size={15} /> {t.desk.play}</>}
        </button>
      </div>

      {s.blocked && (
        <button
          type="button"
          onClick={() => s.toggle(true)}
          className="mt-3 w-full animate-pulse rounded-full bg-coral-soft px-3 py-1.5 text-xs font-semibold text-coral-ink ring-1 ring-coral/30"
        >
          🔈 {t.desk.audioBlocked}
        </button>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(Object.keys(PRESETS) as PresetId[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={s.preset === p}
            disabled={!s.supported}
            onClick={() => s.applyPreset(p)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${s.preset === p ? "bg-teal text-white" : "bg-sand text-ink hover:bg-sand-2"}`}
          >
            {t.desk.presets[p]}
          </button>
        ))}
        {s.preset === null && <span className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted">{t.desk.customMix}</span>}
      </div>

      <label className="mt-4 flex items-center gap-3 rounded-xl bg-sand-2 px-3 py-2.5 text-xs font-semibold text-ink">
        <span className="flex w-28 shrink-0 items-center gap-1.5 sm:w-32">
          {s.volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />} {t.desk.masterVolume}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={s.volume}
          onChange={(e) => s.setVolume(Number(e.target.value))}
          aria-label={t.desk.masterVolume}
          disabled={!s.supported}
          className="min-w-0 flex-1 disabled:opacity-50"
        />
        <span className="w-9 text-right tabular-nums">{s.volume}%</span>
      </label>

      {compact ? (
        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-xs font-semibold text-teal-ink [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="mr-1 inline-block transition group-open:rotate-90">▸</span>
            {t.desk.customizeChannels}
          </summary>
          {channels}
        </details>
      ) : (
        channels
      )}

      {ios && <p className="mt-3 text-[11px] text-muted">📱 {t.desk.iosSilentHint}</p>}
    </div>
  );
}
