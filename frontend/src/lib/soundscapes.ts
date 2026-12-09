// Studio-grade procedural ambient soundscapes (100% Web Audio API, zero external files).
// V14 loudness calibration: each channel at slider 100% ≈ −10 dBFS RMS into the limiter, voiced in the
// 90 Hz–4 kHz band small speakers actually reproduce; presets land at ≈ −16 dBFS RMS at the default 70% volume.
// Master: HP 60 → shelf 4k −3dB → LP 8k → compressor → postTrim → soft clip (≤ −0.45 dBFS) → volume → play fade → meter.

import { createDropBuffer, createSeamlessStereoNoise } from "./audio-buffers";
import { ensureRunning, getAudioContext } from "./audio";

export type Channel = "ocean" | "rain" | "brown" | "pad";
export type Mix = Record<Channel, number>; // 0..1 per channel

export const CHANNELS: Channel[] = ["ocean", "rain", "brown", "pad"];

export const PRESETS = {
  deepCode: { ocean: 0, rain: 0, brown: 0.7, pad: 0.45 },
  rainyCafe: { ocean: 0, rain: 0.75, brown: 0.25, pad: 0.4 },
  quietOcean: { ocean: 0.75, rain: 0, brown: 0.2, pad: 0.3 },
} satisfies Record<string, Mix>;
export type PresetId = keyof typeof PRESETS;

/** Calibration: linear gain that brings each channel to −10 dBFS RMS at slider 1.0 (measured offline). */
const CAL: Record<Channel, number> = { ocean: 8.95, rain: 9.97, brown: 4.1, pad: 4.83 };
/** Default master volume (0..100) and its perceptual curve. */
export const DEFAULT_VOLUME = 70;
const volumeGain = (v: number) => Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.5);
const IDLE_SUSPEND_MS = 30_000;

function makeFilter(ctx: AudioContext, type: BiquadFilterType, hz: number, q = 0.7, gain = 0) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  f.gain.value = gain;
  return f;
}

function makeLoop(ctx: AudioContext, buffer: AudioBuffer) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.start(0, Math.random() * Math.max(0.5, buffer.duration - 1));
  return src;
}

function attachLfo(ctx: AudioContext, target: AudioParam, hz: number, depth: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = hz;
  g.gain.value = depth;
  o.connect(g).connect(target);
  o.start();
}

/** Transparent below 0.6 (−4.4 dBFS), then a tanh knee that never exceeds 0.95 (−0.45 dBFS). */
function softClipCurve(n = 4096) {
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = a <= 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  return curve;
}

// Warm mellow Lo-Fi chord progression: Cmaj7 -> Am7 -> Fmaj7 -> G6 (voiced softly in mid-low register)
const LOFI_CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 329.63], // Cmaj7 (C3, G3, B3, E4)
  [110.0, 164.81, 196.0, 261.63],  // Am7   (A2, E3, G3, C4)
  [87.31, 130.81, 164.81, 220.0],  // Fmaj7 (F2, C3, E3, A3)
  [98.0, 146.83, 164.81, 246.94],  // G6    (G2, D3, E3, B3)
];

export class Soundscape {
  private ctx: AudioContext | null = null;
  private playGain: GainNode | null = null;
  private volGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private gains = {} as Record<Channel, GainNode>;
  private mix: Mix = { ocean: 0, rain: 0, brown: 0, pad: 0 };
  private volume = DEFAULT_VOLUME;
  private playing = false;

  // Schedulers for organic raindrops & evolving Lo-Fi chords
  private rainBus: GainNode | null = null;
  private dropBuffer: AudioBuffer | null = null;
  private rainTimer: ReturnType<typeof setTimeout> | null = null;

  private padBus: AudioNode | null = null;
  private padTimer: ReturnType<typeof setInterval> | null = null;
  private chordIndex = 0;
  private lastChordAt = -Infinity;

  private suspendTimer: ReturnType<typeof setTimeout> | null = null;

  /** Builds the graph on the shared context. Call from a user gesture (browser autoplay policy). */
  private init(): boolean {
    const ctx = getAudioContext();
    if (!ctx) return false;

    const lowCut = makeFilter(ctx, "highpass", 60, 0.65);
    const warmShelf = makeFilter(ctx, "highshelf", 4000, 0.7, -3);
    const ceiling = makeFilter(ctx, "lowpass", 8000, 0.5);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;

    // Chromium/WebKit compressors add implicit makeup gain (≈ +3 dB here); trim it back.
    const postTrim = ctx.createGain();
    postTrim.gain.value = 0.71;

    const softClip = ctx.createWaveShaper();
    softClip.curve = softClipCurve();
    softClip.oversample = "4x";

    const volGain = ctx.createGain();
    volGain.gain.value = volumeGain(this.volume);

    const playGain = ctx.createGain();
    playGain.gain.value = 0;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;

    lowCut.connect(warmShelf).connect(ceiling).connect(limiter).connect(postTrim).connect(softClip);
    softClip.connect(volGain).connect(playGain).connect(analyser).connect(ctx.destination);

    for (const ch of CHANNELS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(lowCut);
      this.gains[ch] = g;
    }

    const pinkBuf = createSeamlessStereoNoise(ctx, "pink", 12);
    const brownBuf = createSeamlessStereoNoise(ctx, "brown", 12);

    // 1. OCEAN: audible wave wash (650/900 Hz sweeping lowpass) on a slow ~11.8s swell + light undertow.
    const oceanBus = makeFilter(ctx, "highpass", 90, 0.6);
    oceanBus.connect(this.gains.ocean);
    const oceanSwell = ctx.createGain();
    oceanSwell.gain.value = 0.28;
    attachLfo(ctx, oceanSwell.gain, 0.085, 0.14);

    const oceanLp1 = makeFilter(ctx, "lowpass", 650, 0.6);
    const oceanLp2 = makeFilter(ctx, "lowpass", 900, 0.55);
    attachLfo(ctx, oceanLp1.frequency, 0.085, 350);
    attachLfo(ctx, oceanLp2.frequency, 0.085, 300);
    makeLoop(ctx, pinkBuf).connect(oceanLp1).connect(oceanLp2).connect(oceanSwell).connect(oceanBus);

    const oceanDeep = ctx.createGain();
    oceanDeep.gain.value = 0.12;
    makeLoop(ctx, brownBuf).connect(makeFilter(ctx, "lowpass", 150, 0.6)).connect(oceanDeep).connect(oceanBus);

    // 2. RAIN: soft 400 Hz–3.5 kHz rain bed + clearly audible stereo droplets (≈ bed −6 dB).
    const rainBed = ctx.createGain();
    rainBed.gain.value = 0.26;
    makeLoop(ctx, pinkBuf)
      .connect(makeFilter(ctx, "highpass", 400, 0.6))
      .connect(makeFilter(ctx, "lowpass", 3200, 0.55))
      .connect(makeFilter(ctx, "lowpass", 3800, 0.5))
      .connect(rainBed)
      .connect(this.gains.rain);

    const rainBus = ctx.createGain();
    rainBus.gain.value = 2.1;
    rainBus.connect(this.gains.rain);
    this.rainBus = rainBus;
    this.dropBuffer = createDropBuffer(ctx);

    // 3. BROWN: warm brown noise placed in 70–700 Hz so it reads as "cozy", not inaudible rumble.
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0.52;
    makeLoop(ctx, brownBuf)
      .connect(makeFilter(ctx, "highpass", 70, 0.65))
      .connect(makeFilter(ctx, "lowpass", 500, 0.55))
      .connect(makeFilter(ctx, "lowpass", 700, 0.55))
      .connect(brownGain)
      .connect(this.gains.brown);

    // 4. LO-FI PAD: evolving chords through a warm filter + gentle stereo room echo.
    const padLp = makeFilter(ctx, "lowpass", 1400, 0.6);
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.24;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.32;
    const delayTone = makeFilter(ctx, "lowpass", 1100, 0.6);

    padLp.connect(this.gains.pad);
    padLp.connect(delay);
    delay.connect(delayTone).connect(delayFeedback).connect(delay);
    delayTone.connect(delayWet).connect(this.gains.pad);
    this.padBus = padLp;

    this.ctx = ctx;
    this.playGain = playGain;
    this.volGain = volGain;
    this.analyser = analyser;
    return true;
  }

  private scheduleNextRaindrop() {
    if (!this.playing || !this.ctx || !this.rainBus || !this.dropBuffer) return;
    if (this.mix.rain > 0.02 && this.ctx.state === "running") {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.dropBuffer;

      // Vary droplet pitch naturally between leaf drops and soft glass taps (1.2–3.5 kHz, wide band).
      const bp = makeFilter(this.ctx, "bandpass", 1200 + Math.random() * 2300, 0.8 + Math.random() * 0.7);
      const gain = this.ctx.createGain();
      gain.gain.value = 0.25 + Math.random() * 0.35;

      if (typeof this.ctx.createStereoPanner === "function") {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = (Math.random() * 2 - 1) * 0.72;
        src.connect(bp).connect(gain).connect(pan).connect(this.rainBus);
      } else {
        src.connect(bp).connect(gain).connect(this.rainBus);
      }
      src.start(now);
    }

    const density = 0.6 + this.mix.rain * 0.6;
    const waitMs = (130 + Math.random() * 290) / density;
    this.rainTimer = setTimeout(() => this.scheduleNextRaindrop(), waitMs);
  }

  private playChord() {
    if (!this.playing || !this.ctx || !this.padBus || this.ctx.state !== "running") return;
    if (this.mix.pad <= 0.01) return;
    const now = this.ctx.currentTime;
    // Rapid play/mute spam must not stack chords on top of each other.
    if (now - this.lastChordAt < 3) return;
    this.lastChordAt = now;

    const chord = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
    this.chordIndex = (this.chordIndex + 1) % LOFI_CHORDS.length;
    const duration = 8.4; // Overlaps slightly with next chord (7.2s cadence) for dreamy crossfade

    chord.forEach((hz, i) => {
      if (!this.ctx || !this.padBus) return;
      const sine = this.ctx.createOscillator();
      sine.type = "sine";
      sine.frequency.value = hz;
      sine.detune.value = (i - 1.5) * 3.5;

      const tri = this.ctx.createOscillator();
      tri.type = "triangle";
      tri.frequency.value = hz;
      tri.detune.value = -(i - 1.5) * 4.5;

      const triMix = this.ctx.createGain();
      triMix.gain.value = 0.35; // Rhodes-like harmonics so phone/laptop speakers carry the chord

      const env = this.ctx.createGain();
      const peak = i === 0 ? 0.085 : 0.062;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 1.9);
      env.gain.setValueAtTime(peak * 0.85, now + duration - 2.8);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      sine.connect(env);
      tri.connect(triMix).connect(env);

      if (typeof this.ctx.createStereoPanner === "function") {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = (i - 1.5) * 0.25;
        env.connect(pan).connect(this.padBus);
      } else {
        env.connect(this.padBus);
      }

      sine.start(now);
      tri.start(now);
      sine.stop(now + duration + 0.05);
      tri.stop(now + duration + 0.05);
    });
  }

  private startSchedulers() {
    this.stopSchedulers();
    this.scheduleNextRaindrop();
    this.playChord();
    this.padTimer = setInterval(() => this.playChord(), 7200);
  }

  private stopSchedulers() {
    if (this.rainTimer) {
      clearTimeout(this.rainTimer);
      this.rainTimer = null;
    }
    if (this.padTimer) {
      clearInterval(this.padTimer);
      this.padTimer = null;
    }
  }

  setMix(mix: Mix) {
    const prevPad = this.mix.pad;
    this.mix = { ...mix };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const ch of CHANNELS) {
      const v = Math.max(0, Math.min(1, mix[ch]));
      this.gains[ch].gain.setTargetAtTime(CAL[ch] * v, now, 0.18);
    }
    // Pad turned up from 0 while playing: play a chord right away so it's heard immediately.
    if (this.playing && prevPad <= 0.01 && mix.pad > 0.01) this.playChord();
  }

  /** Master volume 0..100 (perceptual (v/100)^1.5 curve, zipper-free). */
  setVolume(v: number) {
    this.volume = v;
    if (!this.ctx || !this.volGain) return;
    this.volGain.gain.setTargetAtTime(volumeGain(v), this.ctx.currentTime, 0.05);
  }

  /**
   * Starts/stops playback. `ctx.resume()` runs synchronously inside this call, so invoke it straight
   * from the click handler. Resolves false when the browser keeps the context blocked.
   */
  setPlaying(on: boolean): Promise<boolean> {
    this.playing = on;
    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    if (on && !this.ctx && !this.init()) return Promise.resolve(false);
    if (!this.ctx || !this.playGain) return Promise.resolve(!on);

    const now = this.ctx.currentTime;
    this.playGain.gain.cancelScheduledValues(now);
    this.playGain.gain.setValueAtTime(this.playGain.gain.value, now);
    if (on) {
      const ready = ensureRunning();
      this.setMix(this.mix);
      this.setVolume(this.volume);
      this.playGain.gain.linearRampToValueAtTime(1, now + 0.55);
      this.startSchedulers();
      // A fresh/suspended context makes the first playChord() bail; play it as soon as audio runs.
      ready.then((ok) => ok && this.onResumed()).catch(() => {});
      return ready;
    }
    this.stopSchedulers();
    this.playGain.gain.linearRampToValueAtTime(0, now + 0.35);
    // Idle suspend saves battery; delayed so SFX right after muting don't need a fresh gesture.
    this.suspendTimer = setTimeout(() => {
      if (!this.playing) this.ctx?.suspend().catch(() => {});
    }, IDLE_SUSPEND_MS);
    return Promise.resolve(true);
  }

  /** Context just (re)started while playing (unlock, iOS interruption end): start the pad right away. */
  onResumed() {
    if (this.playing) this.playChord();
  }

  /** Output level after the master chain (what reaches the speakers). */
  meter(): { rmsDb: number; peakDb: number } | null {
    if (!this.analyser) return null;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    let peak = 0;
    for (const s of buf) {
      sum += s * s;
      peak = Math.max(peak, Math.abs(s));
    }
    const db = (x: number) => Math.round(20 * Math.log10(Math.max(x, 1e-6)) * 10) / 10;
    return { rmsDb: db(Math.sqrt(sum / buf.length)), peakDb: db(peak) };
  }
}
