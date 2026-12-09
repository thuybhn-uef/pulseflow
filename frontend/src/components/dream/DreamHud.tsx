"use client";

/**
 * PulseFlow V10–V11 — fullscreen 3D Dream World / Sanctuary.
 * V11: the pet (and its mate) live the shared autonomous otter routine — gliding, belly-up floating,
 * sitting on the island sand, waddling out on the wooden dock and diving in with a splash.
 * A cozy lofi focus companion: open lagoon to the horizon, 3 times of day, the active pet gliding a
 * figure-8 up front with unlocked buddies in the back, plus a tiny HUD (timer, sound, pour, pet).
 * Reuses the clay rigs, habitat props & glide choreography from aquarium3d.tsx.
 */
import { AnimatePresence, motion } from "framer-motion";
import { Droplet, Eye, EyeOff, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX, Waves, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { pet } from "@/lib/audio";
import { useSoundscape } from "@/lib/useSoundscape";
import type { AccessoryId, CompanionSpecies, HabitatId } from "@/lib/types";
import { fmtClock, type FocusTimer } from "../desk";
import { BEHAVIOR_ACTIONS, PAIR_INFO, speciesName } from "../otti";
import { DreamScene, type DreamAction } from "./DreamScene";
import { PALETTES, type DreamTime } from "./palettes";

/* ---------------- HUD + overlay ---------------- */

const TIMES: Array<{ id: DreamTime; icon: string; vi: string; en: string }> = [
  { id: "morning", icon: "☀️", vi: "Sáng", en: "Morning" },
  { id: "sunset", icon: "🌅", vi: "Hoàng hôn", en: "Sunset" },
  { id: "night", icon: "🌙", vi: "Đêm sao", en: "Starry" },
];
const SOUND_ORDER = ["quietOcean", "rainyCafe", "deepCode"] as const;

export type DreamWorldProps = {
  onClose: () => void;
  species: CompanionSpecies;
  habitat: HabitatId;
  accessory: AccessoryId;
  unlockedSpecies: CompanionSpecies[];
  mood: string;
  waterPct: number;
  justDrankKey: number;
  busy: boolean;
  onPour: () => void;
  timer: FocusTimer;
  taskTitle: string | null;
  /** V11: the active species has a mate — both live in the Dream World. */
  paired: boolean;
  pairedSpecies: CompanionSpecies[];
  /** settings.soundEnabled: gates the pet/pour SFX only (ambient audio has its own toggle). */
  soundEnabled?: boolean;
};

export default function DreamWorld(p: DreamWorldProps) {
  const { t, lang } = useLanguage();
  const vi = lang === "vi";
  const [time, setTime] = useState<DreamTime>(() => {
    const h = new Date().getHours();
    return h >= 6 && h < 17 ? "morning" : h >= 17 && h < 19 ? "sunset" : "night";
  });
  const [hud, setHud] = useState(true);
  const [fs, setFs] = useState(false);
  const [failed, setFailed] = useState(false);
  const [act, setAct] = useState<{ kind: DreamAction; key: number } | null>(null);
  const [cheer, setCheer] = useState(0);
  const audio = useSoundscape();
  const { onClose } = p;

  const play = (kind: DreamAction) => setAct((a) => ({ kind, key: (a?.key ?? 0) + 1 }));
  const sfxOn = !!p.soundEnabled;
  const onPet = useCallback(() => {
    setAct((a) => ({ kind: "pet", key: (a?.key ?? 0) + 1 }));
    if (sfxOn) pet();
  }, [sfxOn]);

  // celebrate each pour that lands while we're inside
  const firstDrink = useRef(p.justDrankKey);
  useEffect(() => {
    if (p.justDrankKey !== firstDrink.current) setCheer((c) => c + 1);
  }, [p.justDrankKey]);

  // Esc to exit, lock page scroll, leave browser fullscreen on the way out
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.fullscreenElement && onClose();
    const onFs = () => setFs(!!document.fullscreenElement);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      document.body.style.overflow = prevOverflow;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [onClose]);

  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  // Shared store with Tab 2: same engine, same preset & volume, never two sources at once.
  const nextPreset = () => {
    const i = audio.preset ? SOUND_ORDER.indexOf(audio.preset) : -1;
    audio.applyPreset(SOUND_ORDER[(i + 1) % SOUND_ORDER.length]);
  };

  const tm = p.timer;
  const clock = fmtClock(tm.active ? tm.remaining : 25 * 60);
  const toggleTimer = () => (!tm.active ? tm.start(25 * 60) : tm.running ? tm.pause() : tm.resume());
  const name = speciesName(p.species);
  const duo = p.paired ? `${name} & ${PAIR_INFO[p.species].mate}` : name;
  const buddies = p.unlockedSpecies.filter((s) => s !== p.species).slice(0, 3);
  const night = time === "night";
  const glass = night || time === "sunset" ? "bg-[#14163A]/55 text-white ring-white/15" : "bg-white/70 text-[#1F2421] ring-white/70";
  const chip = `rounded-full backdrop-blur-xl ring-1 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.35)] ${glass}`;
  const iconBtn = `${chip} grid h-10 w-10 shrink-0 place-items-center transition hover:scale-105 active:scale-95`;

  return (
    <motion.div
      className="fixed inset-0 z-[75] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={vi ? "Thế giới ảo 3D" : "3D Dream World"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* sky layers cross-fade (CSS gradients can't animate, opacity can) */}
      {TIMES.map((x) => (
        <div key={x.id} className="absolute inset-0 transition-opacity duration-[1600ms]" style={{ background: PALETTES[x.id].sky, opacity: time === x.id ? 1 : 0 }} />
      ))}
      {failed ? (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          <p className="max-w-sm rounded-2xl bg-black/40 px-5 py-4 text-sm backdrop-blur">
            {vi ? "Trình duyệt này chưa bật WebGL nên chưa mở được Thế giới ảo 3D." : "This browser can't start WebGL, so the 3D Dream World is unavailable."}
          </p>
        </div>
      ) : (
        <DreamScene
          species={p.species}
          habitat={p.habitat}
          accessory={p.accessory}
          buddies={buddies}
          mood={p.mood}
          waterPct={p.waterPct}
          time={time}
          action={act}
          drinkKey={p.justDrankKey}
          paired={p.paired}
          onPet={onPet}
          onFail={() => setFailed(true)}
        />
      )}

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-5" style={{ paddingTop: "max(12px, env(safe-area-inset-top))" }}>
        <AnimatePresence>
          {hud && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className={`pointer-events-auto flex min-w-0 items-center gap-2 py-1.5 pl-1.5 pr-3.5 ${chip}`}>
              <button
                type="button"
                onClick={toggleTimer}
                aria-label={tm.running ? (vi ? "Tạm dừng" : "Pause") : vi ? "Bắt đầu tập trung" : "Start focus"}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0E8A9D] text-white transition hover:bg-[#0B7485]"
              >
                {tm.running ? <Pause size={15} /> : <Play size={15} className="translate-x-px" />}
              </button>
              <div className="min-w-0 leading-tight">
                <p className="font-display text-lg font-bold tabular-nums">{clock}</p>
                <p className="max-w-[9.5rem] truncate text-[11px] opacity-80 sm:max-w-[16rem]">
                  {p.taskTitle ?? (tm.active ? (vi ? "Đang tập trung" : "Focusing") : vi ? "Phiên tập trung 25 phút" : "25-min focus session")}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {hud && (
            <div className={`hidden items-center gap-0.5 p-1 sm:flex ${chip}`}>
              {TIMES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={time === x.id}
                  onClick={() => setTime(x.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${time === x.id ? "bg-white text-[#1F2421] shadow" : "opacity-85 hover:opacity-100"}`}
                >
                  {x.icon} {vi ? x.vi : x.en}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={() => setHud((h) => !h)} className={iconBtn} aria-label={hud ? (vi ? "Ẩn giao diện" : "Hide HUD") : vi ? "Hiện giao diện" : "Show HUD"} title={hud ? (vi ? "Ẩn HUD" : "Hide HUD") : vi ? "Hiện HUD" : "Show HUD"}>
            {hud ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          {hud && (
            <button type="button" onClick={toggleFs} className={`${iconBtn} hidden sm:grid`} aria-label={fs ? (vi ? "Thoát toàn màn hình" : "Exit fullscreen") : vi ? "Toàn màn hình" : "Fullscreen"}>
              {fs ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          )}
          {hud && (
            <button type="button" onClick={onClose} className={`${chip} flex h-10 shrink-0 items-center gap-1.5 px-3.5 text-xs font-bold transition hover:scale-105`} aria-label={vi ? "Thoát Thế giới ảo" : "Exit Dream World"}>
              <X size={16} /> <span className="hidden sm:inline">{vi ? "Thoát" : "Exit"}</span> <kbd className="hidden rounded bg-black/10 px-1 text-[10px] sm:inline">Esc</kbd>
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {hud && (
          <>
            {/* time-of-day switcher, phones */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`absolute left-1/2 top-[76px] flex -translate-x-1/2 items-center gap-0.5 p-1 sm:hidden ${chip}`}>
              {TIMES.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={time === x.id}
                  onClick={() => setTime(x.id)}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${time === x.id ? "bg-white text-[#1F2421] shadow" : "opacity-85"}`}
                >
                  {x.icon} {vi ? x.vi : x.en}
                </button>
              ))}
            </motion.div>

            {/* bottom dock */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-3 sm:pb-6"
              style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
              <div className={`flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-[26px] p-2 sm:gap-2 ${glass} ring-1 backdrop-blur-xl shadow-[0_12px_40px_-14px_rgba(0,0,0,0.45)]`}>
                <span className="flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-2 text-xs font-bold">
                  <Waves size={14} /> {duo} · <Droplet size={13} /> <span className="tabular-nums">{Math.round(p.waterPct)}%</span>
                </span>
                <button
                  type="button"
                  disabled={p.busy}
                  onClick={p.onPour}
                  className="flex items-center gap-1.5 rounded-full bg-[#0E8A9D] px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-[#0B7485] active:scale-95 disabled:opacity-60"
                >
                  <Droplet size={14} /> +250ml <span className="hidden sm:inline">{vi ? "Rót nước" : "Pour"}</span>
                </button>
                <span className="flex items-center rounded-full bg-black/10">
                  <button type="button" disabled={!audio.supported} onClick={() => (audio.blocked ? audio.toggle(true) : audio.toggle())} aria-pressed={audio.playing} aria-label={audio.blocked ? t.desk.audioBlocked : audio.playing ? t.desk.mute : t.desk.play} title={audio.blocked ? t.desk.audioBlocked : undefined} className={`grid h-9 w-9 place-items-center rounded-full transition hover:bg-black/10 disabled:opacity-50 ${audio.blocked ? "animate-pulse" : ""}`}>
                    {audio.playing && audio.volume > 0 ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  </button>
                  {audio.playing && (
                    <input type="range" min={0} max={100} value={audio.volume} onChange={(e) => audio.setVolume(Number(e.target.value))} aria-label={t.desk.masterVolume} title={`${t.desk.masterVolume} ${audio.volume}%`} className="hidden w-16 sm:block" />
                  )}
                  <button type="button" disabled={!audio.supported} onClick={nextPreset} className="whitespace-nowrap rounded-full py-2 pl-1 pr-3 text-xs font-bold disabled:opacity-50" title={vi ? "Đổi âm thanh" : "Switch soundscape"}>
                    {audio.preset ? t.desk.presets[audio.preset] : t.desk.customMix}
                  </button>
                </span>
                {BEHAVIOR_ACTIONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => play(b.id)}
                    className="flex items-center gap-1 whitespace-nowrap rounded-full bg-black/10 px-2.5 py-2 text-xs font-bold transition hover:bg-black/15 active:scale-95"
                  >
                    <span aria-hidden>{b.icon}</span> {vi ? b.vi : b.en}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* drink celebration */}
      <AnimatePresence>
        {cheer > 0 && (
          <motion.div
            key={cheer}
            className="pointer-events-none absolute left-1/2 top-[30%] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-[#0B6D7C] shadow-lg ring-1 ring-[#CFE3E6]"
            initial={{ opacity: 0, y: 14, scale: 0.8 }}
            animate={{ opacity: [0, 1, 1, 0], y: [14, -6, -16, -36], scale: 1 }}
            transition={{ duration: 2.6, times: [0, 0.15, 0.75, 1] }}
          >
            💧 +250ml · {vi ? `${name} uống ngon lành!` : `${name} is sipping happily!`} 🐚
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
