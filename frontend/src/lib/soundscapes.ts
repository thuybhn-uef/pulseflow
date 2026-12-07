// Procedural ambient soundscapes: 100% Web Audio API, no audio files, no external URLs.

export type Channel = "ocean" | "rain" | "brown" | "pad";
export type Mix = Record<Channel, number>; // 0..1 per channel

export const CHANNELS: Channel[] = ["ocean", "rain", "brown", "pad"];

export const PRESETS = {
  deepCode: { ocean: 0, rain: 0, brown: 0.6, pad: 0.3 },
  rainyCafe: { ocean: 0, rain: 0.7, brown: 0.2, pad: 0.25 },
  quietOcean: { ocean: 0.75, rain: 0, brown: 0.1, pad: 0.15 },
} satisfies Record<string, Mix>;

type Color = "white" | "pink" | "brown";

function noiseBuffer(ctx: AudioContext, color: Color, seconds = 4) {
  const len = ctx.sampleRate * seconds;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (color === "white") d[i] = w * 0.5;
    else if (color === "brown") {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else {
      // Paul Kellet's pink-noise filter.
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }
  return buf;
}

/** Slow sine LFO added onto an AudioParam (param oscillates around its base value by ±depth). */
function lfo(ctx: AudioContext, target: AudioParam, hz: number, depth: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = hz;
  g.gain.value = depth;
  o.connect(g).connect(target);
  o.start();
}

function noise(ctx: AudioContext, color: Color) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, color);
  src.loop = true;
  src.start(0, Math.random() * 3);
  return src;
}

function filter(ctx: AudioContext, type: BiquadFilterType, hz: number, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  return f;
}

export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private gains = {} as Record<Channel, GainNode>;

  /** Must be called from a user gesture (autoplay policy). */
  private init() {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    for (const ch of CHANNELS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(master);
      this.gains[ch] = g;
    }

    // Ocean: brown + pink noise, low-pass, slow swell (~9s waves).
    const oceanSwell = ctx.createGain();
    oceanSwell.gain.value = 0.55;
    lfo(ctx, oceanSwell.gain, 0.11, 0.4);
    const oceanLp = filter(ctx, "lowpass", 650);
    lfo(ctx, oceanLp.frequency, 0.11, 300);
    noise(ctx, "brown").connect(oceanLp);
    noise(ctx, "pink").connect(filter(ctx, "lowpass", 900)).connect(oceanLp);
    oceanLp.connect(oceanSwell).connect(this.gains.ocean);

    // Rain on glass: band-passed white noise with a fast, uneven patter.
    const rainAmp = ctx.createGain();
    rainAmp.gain.value = 0.35;
    lfo(ctx, rainAmp.gain, 6.3, 0.08);
    lfo(ctx, rainAmp.gain, 2.7, 0.06);
    noise(ctx, "white").connect(filter(ctx, "highpass", 900)).connect(filter(ctx, "bandpass", 2600, 0.9)).connect(rainAmp).connect(this.gains.rain);
    const rainBody = ctx.createGain();
    rainBody.gain.value = 0.25;
    noise(ctx, "pink").connect(filter(ctx, "lowpass", 1400)).connect(rainBody).connect(this.gains.rain);

    // Brown noise: warm, steady, low-passed.
    const brownAmp = ctx.createGain();
    brownAmp.gain.value = 0.9;
    noise(ctx, "brown").connect(filter(ctx, "lowpass", 420)).connect(brownAmp).connect(this.gains.brown);

    // Calm lo-fi pad: C major pentatonic drone, each voice breathing at its own rate.
    const padLp = filter(ctx, "lowpass", 1100);
    padLp.connect(this.gains.pad);
    [130.81, 196.0, 220.0, 261.63, 329.63].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? "sine" : "triangle";
      o.frequency.value = hz;
      o.detune.value = (i - 2) * 4;
      const v = ctx.createGain();
      v.gain.value = 0.05;
      lfo(ctx, v.gain, 0.05 + i * 0.023, 0.035);
      o.connect(v).connect(padLp);
      o.start();
    });

    this.ctx = ctx;
    this.master = master;
  }

  setMix(mix: Mix) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const ch of CHANNELS) this.gains[ch].gain.setTargetAtTime(Math.max(0, Math.min(1, mix[ch])), now, 0.15);
  }

  async setPlaying(on: boolean) {
    if (on && !this.ctx) this.init();
    if (!this.ctx) return;
    if (on) await this.ctx.resume();
    else await this.ctx.suspend();
  }

  dispose() {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.master = null;
  }
}
