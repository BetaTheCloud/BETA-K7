/**
 * Procedural Web Audio Atmospheric Soundscape Engine for the Campus Weather Diorama.
 * Synthesizes warm, natural, non-fatiguing weather ambience completely offline:
 *   - Dynamic Mediterranean breeze / wind gusts tied to real wind speed
 *   - Dual-layer soft rainfall texture + hushed winter snow air
 *   - Distant rolling thunder triggered in sync with storm lightning flashes
 *   - Soft clear-night distant cricket harmonics
 * Default state is OFF; cleanly fades in/out and disposes on unmount.
 */

export interface DioramaAudioParams {
  windSpeedKmh: number;
  rainAmount: number;
  snowAmount: number;
  stormAmount: number;
  daylight: number;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, pink));
    }

    // Seamless crossfade at loop seam so looping is completely inaudible
    const fadeLen = Math.min(4096, Math.floor(length * 0.05));
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      data[length - fadeLen + i] = data[length - fadeLen + i] * (1 - t) + data[i] * t;
    }
  }
  return buffer;
}

function createBrownNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.03 * white) / 1.03;
    data[i] = Math.max(-1, Math.min(1, last * 3.2));
  }
  return buffer;
}

export class DioramaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainBodyGain: GainNode | null = null;
  private rainMistGain: GainNode | null = null;
  private nightGain: GainNode | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private cricketTimer: number | null = null;
  private enabled = false;
  private latestParams: DioramaAudioParams = {
    windSpeedKmh: 10,
    rainAmount: 0,
    snowAmount: 0,
    stormAmount: 0,
    daylight: 1,
  };

  private init() {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    const pinkBuf = createPinkNoiseBuffer(ctx, 4.5);
    this.brownBuffer = createBrownNoiseBuffer(ctx, 3.0);

    // 1. Wind / Breeze Bed (modulated resonant bandpass pink noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 1.4;

    // Gentle organic gust LFO modulating wind filter frequency
    const gustLfo = ctx.createOscillator();
    gustLfo.type = 'sine';
    gustLfo.frequency.value = 0.14;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 65;
    gustLfo.connect(gustDepth);
    gustDepth.connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.08;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);

    windSrc.start();
    gustLfo.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    // 2. Soft Rainfall Bed (warm body + crisp mist layer)
    const rainBodySrc = ctx.createBufferSource();
    rainBodySrc.buffer = pinkBuf;
    rainBodySrc.loop = true;
    const rainBodyFilter = ctx.createBiquadFilter();
    rainBodyFilter.type = 'lowpass';
    rainBodyFilter.frequency.value = 1350;
    const rainBodyGain = ctx.createGain();
    rainBodyGain.gain.value = 0.0001;

    rainBodySrc.connect(rainBodyFilter);
    rainBodyFilter.connect(rainBodyGain);
    rainBodyGain.connect(master);
    rainBodySrc.start(0, 1.1);
    this.rainBodyGain = rainBodyGain;

    const rainMistSrc = ctx.createBufferSource();
    rainMistSrc.buffer = pinkBuf;
    rainMistSrc.loop = true;
    const rainMistFilter = ctx.createBiquadFilter();
    rainMistFilter.type = 'bandpass';
    rainMistFilter.frequency.value = 3400;
    rainMistFilter.Q.value = 0.65;
    const rainMistGain = ctx.createGain();
    rainMistGain.gain.value = 0.0001;

    rainMistSrc.connect(rainMistFilter);
    rainMistFilter.connect(rainMistGain);
    rainMistGain.connect(master);
    rainMistSrc.start(0, 2.3);
    this.rainMistGain = rainMistGain;

    // 3. Soft Clear Night Ambience Bus (distant gentle crickets)
    const nightGain = ctx.createGain();
    nightGain.gain.value = 0.0001;
    nightGain.connect(master);
    this.nightGain = nightGain;

    this.scheduleCricket();
  }

  private scheduleCricket() {
    if (this.cricketTimer !== null) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    if (!this.ctx) return;

    const delayMs = 950 + Math.random() * 1450;
    this.cricketTimer = window.setTimeout(() => {
      this.playCricketChirp();
      if (this.ctx) this.scheduleCricket();
    }, delayMs);
  }

  private playCricketChirp() {
    if (!this.enabled || !this.ctx || !this.nightGain) return;
    const p = this.latestParams;
    const nightClear = (1 - p.daylight) * (1 - Math.min(1, p.rainAmount * 2 + p.snowAmount * 2));
    if (nightClear < 0.35) return;

    const now = this.ctx.currentTime;
    const pulses = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 4150 + Math.random() * 260;

    for (let i = 0; i < pulses; i++) {
      const t0 = now + i * 0.058;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, t0 + 0.032);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.012 * nightClear, t0 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);

      osc.connect(env);
      env.connect(this.nightGain);
      osc.start(t0);
      osc.stop(t0 + 0.046);
    }
  }

  public setEnabled(on: boolean) {
    this.enabled = on;
    if (on) {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.32, now, 0.35);
      }
      this.applyParams();
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.2);
    }
  }

  public update(params: DioramaAudioParams) {
    this.latestParams = params;
    if (this.enabled && this.ctx) {
      this.applyParams();
    }
  }

  private applyParams() {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.rainBodyGain || !this.rainMistGain || !this.nightGain) {
      return;
    }
    const p = this.latestParams;
    const now = this.ctx.currentTime;
    const windNorm = Math.max(0, Math.min(1, (p.windSpeedKmh - 4) / 48));

    // Wind shifts tone & presence smoothly (snow softens higher frequencies)
    const targetWindFreq = (195 + windNorm * 380) * (1 - p.snowAmount * 0.35);
    const targetWindGain = 0.07 + windNorm * 0.24 + p.snowAmount * 0.05;
    this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.45);
    this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.45);

    // Rain layers crossfade smoothly
    const rainBody = p.rainAmount > 0.03 ? 0.06 + p.rainAmount * 0.32 : 0.0001;
    const rainMist = p.rainAmount > 0.03 ? 0.03 + p.rainAmount * 0.16 : 0.0001;
    this.rainBodyGain.gain.setTargetAtTime(rainBody, now, 0.4);
    this.rainMistGain.gain.setTargetAtTime(rainMist, now, 0.4);

    // Night cricket bus
    const nightLevel = (1 - p.daylight) > 0.45 && p.rainAmount < 0.15 && p.snowAmount < 0.15 ? 0.85 : 0.0001;
    this.nightGain.gain.setTargetAtTime(nightLevel, now, 0.6);
  }

  public triggerThunder(intensity = 0.85) {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.brownBuffer) return;

    // Speed-of-sound natural delay after visual flash
    const delaySec = 0.28 + Math.random() * 0.55;
    const startAt = this.ctx.currentTime + delaySec;

    const src = this.ctx.createBufferSource();
    src.buffer = this.brownBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(165, startAt);
    filter.frequency.exponentialRampToValueAtTime(52, startAt + 2.4);

    const env = this.ctx.createGain();
    const peak = Math.min(0.7, 0.32 + intensity * 0.35);
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(peak, startAt + 0.14);
    env.gain.exponentialRampToValueAtTime(peak * 0.42, startAt + 0.65);
    env.gain.linearRampToValueAtTime(peak * 0.58, startAt + 0.95);
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + 2.7);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    src.start(startAt);
    src.stop(startAt + 2.8);
  }

  public dispose() {
    this.enabled = false;
    if (this.cricketTimer !== null) {
      window.clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.rainBodyGain = null;
    this.rainMistGain = null;
    this.nightGain = null;
    this.brownBuffer = null;
  }
}
