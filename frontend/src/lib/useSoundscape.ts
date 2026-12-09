// Single source of truth for ambient audio: one engine per page, shared by Tab 2 (Tập trung) and the
// Dream World HUD. Never disposed on unmount, so switching tabs keeps playing with zero overlap.
import { useSyncExternalStore } from "react";
import { armUnlock, audioDebug, audioSupported, contextState, ensureRunning, onAudioChange } from "./audio";
import { CHANNELS, DEFAULT_VOLUME, PRESETS, Soundscape, type Mix, type PresetId } from "./soundscapes";

export type SoundState = {
  playing: boolean;
  volume: number; // 0..100
  mix: Mix;
  preset: PresetId | null; // null = custom mix
  blocked: boolean; // wants to play but the browser holds the AudioContext suspended/interrupted
  supported: boolean;
};

const KEY = "pf.audio.v1";
const SERVER: SoundState = { playing: false, volume: DEFAULT_VOLUME, mix: PRESETS.deepCode, preset: "deepCode", blocked: false, supported: false };

let state = SERVER;
let hydrated = false;
let engine: Soundscape | null = null;
let toggleSeq = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();

const clamp = (v: unknown, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback);
const presetOf = (mix: Mix) => (Object.keys(PRESETS) as PresetId[]).find((id) => CHANNELS.every((c) => Math.abs(PRESETS[id][c] - mix[c]) < 0.005)) ?? null;

function set(patch: Partial<SoundState>) {
  state = { ...state, ...patch };
  if (patch.mix) state.preset = presetOf(state.mix);
  subs.forEach((f) => f());
  if (patch.mix || patch.volume !== undefined) persist();
}

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ volume: state.volume, mix: state.mix }));
    } catch {
      /* private mode / quota */
    }
  }, 300);
}

/** Client-only, once: restore { volume, mix } (never `playing`: reloads must not autoplay). */
function hydrate() {
  hydrated = true;
  let saved: { volume?: unknown; mix?: Partial<Record<string, unknown>> } = {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (parsed && typeof parsed === "object") saved = parsed as typeof saved;
  } catch {
    /* corrupt JSON → defaults */
  }
  const mix = Object.fromEntries(CHANNELS.map((c) => [c, clamp(saved.mix?.[c], 1, SERVER.mix[c])])) as Mix;
  state = { ...state, supported: audioSupported(), volume: Math.round(clamp(saved.volume, 100, DEFAULT_VOLUME)), mix, preset: presetOf(mix) };

  // iOS interruptions (calls, Siri), Bluetooth switches, tab coming back: recover or flag "tap to resume".
  onAudioChange(() => {
    if (!state.playing) return;
    if (contextState() === "running") {
      engine?.onResumed();
      if (state.blocked) set({ blocked: false });
      return;
    }
    if (document.visibilityState !== "visible") return;
    ensureRunning().then((ok) => state.playing && state.blocked === ok && set({ blocked: !ok }));
  });

  (window as unknown as { __pfAudio?: unknown }).__pfAudio = {
    meter: () => engine?.meter() ?? null,
    state: () => ({ ...state, ...audioDebug() }),
  };
}

const getEngine = () => {
  if (!engine) {
    engine = new Soundscape();
    engine.setMix(state.mix);
    engine.setVolume(state.volume);
  }
  return engine;
};

function snapshot() {
  if (!hydrated && typeof window !== "undefined") hydrate();
  return state;
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

export const soundActions = {
  /** Call directly from a click/tap handler: the AudioContext resume must stay inside the gesture. */
  toggle(on = !state.playing) {
    if (!state.supported) return;
    const seq = ++toggleSeq;
    const e = getEngine();
    // Persisted 0% volume would make Play / preset clicks look broken (slider hidden on mobile Dream HUD).
    const volume = on && state.volume === 0 ? DEFAULT_VOLUME : state.volume;
    if (volume !== state.volume) e.setVolume(volume);
    const ready = e.setPlaying(on);
    set({ playing: on, blocked: false, ...(volume !== state.volume && { volume }) });
    ready.then((ok) => {
      if (seq !== toggleSeq) return; // a newer toggle owns the state
      if (on && !ok && state.playing) {
        set({ blocked: true });
        armUnlock();
      }
    });
  },
  setVolume(v: number) {
    const volume = Math.round(clamp(v, 100, DEFAULT_VOLUME));
    engine?.setVolume(volume);
    set({ volume });
  },
  setMix(mix: Mix) {
    engine?.setMix(mix);
    set({ mix });
  },
  /** Switch preset; starts playback when stopped (same gesture). */
  applyPreset(id: PresetId) {
    soundActions.setMix(PRESETS[id]);
    if (!state.playing) soundActions.toggle(true);
  },
};

export function useSoundscape() {
  const s = useSyncExternalStore(subscribe, snapshot, () => SERVER);
  return { ...s, ...soundActions };
}
