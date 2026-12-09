// One shared AudioContext for the whole page (soundscapes + SFX), autoplay unlock & recovery,
// plus gentle one-shot SFX. Never creates a second AudioContext.

type Ctor = typeof AudioContext;
type StateListener = () => void;

let ctx: AudioContext | null = null;
let created = 0;
let armed = false;
const listeners = new Set<StateListener>();
const notify = () => listeners.forEach((f) => f());

function ctor(): Ctor | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext ?? null;
}

export const audioSupported = () => ctor() !== null;

/** Lazily creates the single shared context. SSR-safe (null on the server or unsupported browsers). */
export function getAudioContext(): AudioContext | null {
  if (ctx) return ctx;
  const C = ctor();
  if (!C) return null;
  try {
    ctx = new C();
  } catch {
    return null;
  }
  created++;
  // iOS 17+: "playback" keeps Web Audio audible with the ringer/silent switch on.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) {
    try {
      session.type = "playback";
    } catch {
      /* unsupported */
    }
  }
  ctx.onstatechange = notify;
  return ctx;
}

export const contextState = (): string => ctx?.state ?? "none";

/** Resumes the context (call it synchronously from a gesture when possible). Safari may never settle, so race 800ms. */
export async function ensureRunning(): Promise<boolean> {
  const c = getAudioContext();
  if (!c) return false;
  if (contextState() !== "running") {
    await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 800))]);
  }
  const ok = contextState() === "running";
  if (!ok) armUnlock();
  return ok;
}

const GESTURES = ["pointerdown", "keydown", "touchend"] as const;

function unlock() {
  const c = getAudioContext();
  if (!c) return disarm();
  c.resume()
    .then(() => {
      if (contextState() === "running") disarm();
    })
    .catch(() => {});
  // iOS unlock trick: a 1-sample silent buffer started inside the gesture.
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, c.sampleRate);
    src.connect(c.destination);
    src.start(0);
  } catch {
    /* ignore */
  }
}

function disarm() {
  if (!armed) return;
  armed = false;
  GESTURES.forEach((g) => window.removeEventListener(g, unlock, true));
}

/** Waits for the next user gesture to (re)start audio: first load, iOS interruptions, blocked resume. */
export function armUnlock() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  GESTURES.forEach((g) => window.addEventListener(g, unlock, true));
}

/** Fires on context state changes and when the tab becomes visible again. */
export function onAudioChange(f: StateListener) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export const audioDebug = () => ({ contexts: created, contextState: contextState(), unlockArmed: armed });

if (typeof window !== "undefined") {
  armUnlock();
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && notify());
}

/* ---------------- One-shot SFX (respect settings.soundEnabled at the call site) ---------------- */

function voice(c: AudioContext, type: OscillatorType, at: number, hz: number, peak: number, len: number, hzEnd?: number, attack = 0.015) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz, at);
  if (hzEnd) o.frequency.exponentialRampToValueAtTime(hzEnd, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len + 0.05);
}

function play(fn: (c: AudioContext, at: number) => void) {
  const c = getAudioContext();
  if (!c) return;
  ensureRunning()
    .then((ok) => ok && fn(c, c.currentTime + 0.02))
    .catch(() => {});
}

/** Sine bell with a soft 2nd harmonic so laptop speakers carry it. Peak ≈ 0.4. */
function bell(c: AudioContext, at: number, hz: number, peak: number, len: number) {
  voice(c, "sine", at, hz, peak * 0.87, len);
  voice(c, "sine", at, hz * 2, peak * 0.13, len * 0.6);
}

/** Two-note chime: break due / focus complete. */
export const chime = () =>
  play((c, at) => {
    bell(c, at, 659, 0.4, 0.9);
    bell(c, at + 0.22, 988, 0.4, 0.9);
  });

/** End-of-break beep. */
export const beep = () => play((c, at) => bell(c, at, 880, 0.35, 0.5));

/** Water pour: three rising bubble "bloops". */
export const pour = () =>
  play((c, at) => [0, 0.11, 0.23].forEach((d, i) => voice(c, "sine", at + d, 420 + i * 60, 0.25, 0.12, 900 + i * 120, 0.01)));

/** Petting Otti: soft two-note triangle blip. */
export const pet = () =>
  play((c, at) => {
    voice(c, "triangle", at, 784, 0.18, 0.18);
    voice(c, "triangle", at + 0.08, 1175, 0.18, 0.17);
  });
