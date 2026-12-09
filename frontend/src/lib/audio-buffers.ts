// Procedural noise buffers for the soundscape engine (seamless loops, raindrop impulses).

export type NoiseColor = "pink" | "brown";

/** Creates a 12-second true stereo noise buffer with cosine crossfade so loops never click. */
export function createSeamlessStereoNoise(ctx: AudioContext, color: NoiseColor, seconds = 12): AudioBuffer {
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
export function createDropBuffer(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 0.045); // 45ms gentle droplet impulse
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i / len;
    // Fast smooth attack (first 12%), exponential warm decay.
    const env = t < 0.12 ? Math.sin((t / 0.12) * Math.PI * 0.5) : Math.exp(-6.5 * (t - 0.12));
    d[i] = (Math.random() * 2 - 1) * env * 0.9;
  }
  return buf;
}
