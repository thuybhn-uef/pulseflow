// Studio-grade procedural ambient soundscapes (100% Web Audio API, zero external files).
// Engineered for gentle, clear, non-fatiguing focus audio: seamless stereo buffers,
// 24dB/oct low-pass warmth, organic raindrop scheduler, evolving Lo-Fi chord pad, and soft limiting.

export type Channel = "ocean" | "rain" | "brown" | "pad";
export type Mix = Record<Channel, number>; // 0..1 per channel

export const CHANNELS: Channel[] = ["ocean", "rain", "brown", "pad"];

export const PRESETS = {
  deepCode: { ocean: 0, rain: 0, brown: 0.45, pad: 0.35 },
  rainyCafe: { ocean: 0, rain: 0.55, brown: 0.15, pad: 0.3 },
  quietOcean: { ocean: 0.6, rain: 0, brown: 0.1, pad: 0.2 },
} satisfies Record<string, Mix>;

type NoiseColor = "pink" | "brown";

/** Creates a 12-second true stereo noise buffer with cosine crossfade so loops never click. */
function createSeamlessStereoNoise(ctx: AudioContext, color: NoiseColor, seconds = 12): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const fade = Math.floor(sr * 1.5);
  const total = len + fade;
  const buf = ctx.createBuffer(2, len, sr);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(total);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let brown = 0;
    // Warm up filter state so sample 0 starts naturally settled.
    for (let w = 0; w < 2048; w++) {
      const r = Math.random() * 2 - 1;
      brown = (brown + 0.018 * r) * 0.992;
      b0 = 0.99886 * b0 + r * 0.0555179;
      b1 = 0.99332 * b1 + r * 0.0750759;
      b2 = 0.969 * b2 + r * 0.153852;
      b3 = 0.8665 * b3 + r * 0.3104856;
      b4 = 0.55 * b4 + r * 0.5329522;
      b5 = -0.7616 * b5 - r * 0.016898;
      b6 = r * 0.115926;
    }

    let sumSq = 0;
    for (let i = 0; i < total; i++) {
      const r = Math.random() * 2 - 1;
      let sample: number;
      if (color === "brown") {
        brown = (brown + 0.018 * r) * 0.992;
        sample = brown;
      } else {
        b0 = 0.99886 * b0 + r * 0.0555179;
        b1 = 0.99332 * b1 + r * 0.0750759;
        b2 = 0.969 * b2 + r * 0.153852;
        b3 = 0.8665 * b3 + r * 0.3104856;
        b4 = 0.55 * b4 + r * 0.5329522;
        b5 = -0.7616 * b5 - r * 0.016898;
        sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362;
        b6 = r * 0.115926;
      }
      raw[i] = sample;
      if (i < len) sumSq += sample * sample;
    }

    // Equal-power crossfade tail into head for an invisible loop seam.
    const out = buf.getChannelData(ch);
    const rms = Math.sqrt(sumSq / len) || 1;
    const norm = 0.16 / rms; // Safe gentle RMS headroom (~-16 dBFS)
    for (let i = 0; i < len; i++) {
      let s = raw[i];
      if (i < fade) {
        const t = i / fade;
        const fadeIn = Math.sin(t * Math.PI * 0.5);
        const fadeOut = Math.cos(t * Math.PI * 0.5);
        s = raw[i] * fadeIn + raw[len + i] * fadeOut;
      }
      out[i] = Math.max(-0.6, Math.min(0.6, s * norm));
    }
  }
  return buf;
}

/** Short soft-envelope filtered noise burst buffer reused for natural raindrop patters. */
function createDropBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 0.045); // 45ms gentle droplet impulse
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    // Fast smooth attack (first 12%), exponential warm decay.
    const env = t < 0.12 ? Math.sin((t / 0.12) * Math.PI * 0.5) : Math.exp(-6.5 * (t - 0.12));
    d[i] = (Math.random() * 2 - 1) * env * 0.55;
  }
  return buf;
}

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
  private gains = {} as Record<Channel, GainNode>;
  private mix: Mix = { ocean: 0, rain: 0, brown: 0, pad: 0 };
  private playing = false;

  // Schedulers for organic raindrops & evolving Lo-Fi chords
  private rainBus: GainNode | null = null;
  private dropBuffer: AudioBuffer | null = null;
  private rainTimer: ReturnType<typeof setTimeout> | null = null;

  private padBus: AudioNode | null = null;
  private padTimer: ReturnType<typeof setInterval> | null = null;
  private chordIndex = 0;

  private suspendTimer: ReturnType<typeof setTimeout> | null = null;

  /** Must be called from a user gesture (browser autoplay policy). */
  private init() {
    const ctx = new AudioContext();

    // Master studio chain: clean low-cut -> warm high-shelf -> soft ceiling -> gentle limiter -> smooth play fade
    const lowCut = makeFilter(ctx, "highpass", 38, 0.65);
    const warmShelf = makeFilter(ctx, "highshelf", 2400, 0.7, -5.5);
    const ceiling = makeFilter(ctx, "lowpass", 4400, 0.55);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.025;
    limiter.release.value = 0.25;

    const playGain = ctx.createGain();
    playGain.gain.value = 0;

    lowCut.connect(warmShelf).connect(ceiling).connect(limiter).connect(playGain).connect(ctx.destination);

    for (const ch of CHANNELS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(lowCut);
      this.gains[ch] = g;
    }

    const pinkBuf = createSeamlessStereoNoise(ctx, "pink", 12);
    const brownBuf = createSeamlessStereoNoise(ctx, "brown", 12);

    // 1. OCEAN: Cascaded 24dB/oct warm waves with slow ~11.8s breathing swell + deep calm undertow
    const oceanSwell = ctx.createGain();
    oceanSwell.gain.value = 0.28;
    attachLfo(ctx, oceanSwell.gain, 0.085, 0.14);

    const oceanLp1 = makeFilter(ctx, "lowpass", 300, 0.6);
    const oceanLp2 = makeFilter(ctx, "lowpass", 460, 0.55);
    attachLfo(ctx, oceanLp1.frequency, 0.085, 165);
    attachLfo(ctx, oceanLp2.frequency, 0.085, 150);
    makeLoop(ctx, pinkBuf).connect(oceanLp1).connect(oceanLp2).connect(oceanSwell).connect(this.gains.ocean);

    const oceanDeep = ctx.createGain();
    oceanDeep.gain.value = 0.22;
    makeLoop(ctx, brownBuf).connect(makeFilter(ctx, "lowpass", 150, 0.6)).connect(oceanDeep).connect(this.gains.ocean);

    // 2. RAIN: Soft warm distant rain bed + crisp individual stereo raindrops (zero white-noise hiss!)
    const rainBed = ctx.createGain();
    rainBed.gain.value = 0.26;
    makeLoop(ctx, pinkBuf)
      .connect(makeFilter(ctx, "highpass", 300, 0.6))
      .connect(makeFilter(ctx, "lowpass", 1500, 0.55))
      .connect(makeFilter(ctx, "lowpass", 1700, 0.5))
      .connect(rainBed)
      .connect(this.gains.rain);

    const rainBus = ctx.createGain();
    rainBus.gain.value = 0.7;
    rainBus.connect(this.gains.rain);
    this.rainBus = rainBus;
    this.dropBuffer = createDropBuffer(ctx);

    // 3. BROWN: Velvety, smooth 24dB/oct brown noise (cozy cabin warmth, zero mud or harshness)
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0.52;
    makeLoop(ctx, brownBuf)
      .connect(makeFilter(ctx, "highpass", 48, 0.65))
      .connect(makeFilter(ctx, "lowpass", 260, 0.55))
      .connect(makeFilter(ctx, "lowpass", 340, 0.55))
      .connect(brownGain)
      .connect(this.gains.brown);

    // 4. LO-FI PAD: Evolving warm chord progression through warm filter + gentle stereo room echo
    const padLp = makeFilter(ctx, "lowpass", 820, 0.6);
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
  }

  private scheduleNextRaindrop() {
    if (!this.playing || !this.ctx || !this.rainBus || !this.dropBuffer) return;
    // Spawn a soft stereo droplet only when the rain slider is active.
    if (this.mix.rain > 0.02 && this.ctx.state === "running") {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.dropBuffer;

      // Vary droplet pitch naturally between mellow wooden/leaf drops and soft glass taps.
      const bp = makeFilter(this.ctx, "bandpass", 850 + Math.random() * 1450, 1.5 + Math.random() * 1.4);
      const gain = this.ctx.createGain();
      gain.gain.value = 0.06 + Math.random() * 0.14;

      if (typeof this.ctx.createStereoPanner === "function") {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = (Math.random() * 2 - 1) * 0.72;
        src.connect(bp).connect(gain).connect(pan).connect(this.rainBus);
      } else {
        src.connect(bp).connect(gain).connect(this.rainBus);
      }
      src.start(now);
    }

    // Natural organic spacing: gentle steady cadence (~140ms..420ms, denser as slider goes up).
    const density = 0.4 + this.mix.rain * 0.6;
    const waitMs = (130 + Math.random() * 290) / density;
    this.rainTimer = setTimeout(() => this.scheduleNextRaindrop(), waitMs);
  }

  private playChord() {
    if (!this.playing || !this.ctx || !this.padBus || this.ctx.state !== "running") return;
    if (this.mix.pad <= 0.01) return;

    const chord = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
    this.chordIndex = (this.chordIndex + 1) % LOFI_CHORDS.length;

    const now = this.ctx.currentTime;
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
      triMix.gain.value = 0.14; // Subtle warm Rhodes-like body

      const env = this.ctx.createGain();
      const peak = i === 0 ? 0.085 : 0.062; // Slightly warmer bass note, gentle upper voicing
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
      // Perceptual curve (v^1.35) gives finer gentle control in the lower half of the slider.
      const v = Math.max(0, Math.min(1, mix[ch]));
      const curved = v === 0 ? 0 : Math.pow(v, 1.35) * 0.82;
      this.gains[ch].gain.setTargetAtTime(curved, now, 0.18);
    }
    // If user just turned pad up from 0 while already playing, trigger a chord immediately so they hear it right away.
    if (this.playing && prevPad <= 0.01 && mix.pad > 0.01) {
      this.playChord();
    }
  }

  async setPlaying(on: boolean) {
    this.playing = on;
    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    if (on && !this.ctx) this.init();
    if (!this.ctx || !this.playGain) return;

    if (on) {
      await this.ctx.resume();
      this.setMix(this.mix);
      const now = this.ctx.currentTime;
      this.playGain.gain.cancelScheduledValues(now);
      this.playGain.gain.setValueAtTime(this.playGain.gain.value, now);
      this.playGain.gain.linearRampToValueAtTime(0.85, now + 0.55);
      this.startSchedulers();
    } else {
      this.stopSchedulers();
      const now = this.ctx.currentTime;
      this.playGain.gain.cancelScheduledValues(now);
      this.playGain.gain.setValueAtTime(this.playGain.gain.value, now);
      this.playGain.gain.linearRampToValueAtTime(0, now + 0.35);
      this.suspendTimer = setTimeout(() => {
        if (!this.playing) this.ctx?.suspend().catch(() => {});
      }, 380);
    }
  }

  dispose() {
    this.playing = false;
    this.stopSchedulers();
    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.playGain = null;
    this.rainBus = null;
    this.padBus = null;
  }
}
