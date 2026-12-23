import type { GameEvent, PowerUpType, TankSkinId, TankSkinMeta } from '../shared/gameTypes.ts';
import { TANK_SKINS } from '../shared/gameTypes.ts';

const SKIN_PROFILE_MAP = new Map<TankSkinId, TankSkinMeta['soundProfile']>(
  TANK_SKINS.map((s) => [s.id, s.soundProfile])
);

class SoundEffects {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private unlockBound = false;

  // Lightweight persistent dual-oscillator engine synthesizer nodes
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineSubGain: GainNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineLfoGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineRunning = false;

  // Cadence & rate-limiting timers
  private lastBellAt = 0;
  private lastTreadAt = 0;
  private lastBounceAt = 0;
  private lastShotAt = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('mr_thank_muted') === '1';
    } catch {
      this.muted = false;
    }
    this.bindAutoUnlock();
  }

  private bindAutoUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (val) {
      this.stopEngine();
    } else {
      this.bindAutoUnlock();
    }
    try {
      localStorage.setItem('mr_thank_muted', val ? '1' : '0');
    } catch {
      // Ignore storage error
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master bus with gentle limiter so layered explosions never clip on phone speakers
      const master = this.ctx.createGain();
      master.gain.value = 0.88;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      master.connect(comp);
      comp.connect(this.ctx.destination);
      this.masterGain = master;
      this.compressor = comp;

      // Reusable 1.0s white noise buffer (zero per-event allocation)
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    return this.masterGain ?? this.compressor ?? ctx.destination;
  }

  private getProfile(skinId?: TankSkinId): TankSkinMeta['soundProfile'] {
    return (skinId && SKIN_PROFILE_MAP.get(skinId)) || 'tank';
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainPeak: number,
    q = 1.0,
    attack = 0.003
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(30, freqStart), startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    // Random offset into cached buffer so consecutive bursts never sound identical
    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.02);
    const offset = Math.random() * maxOffset;
    src.start(startTime, offset, duration + 0.01);
  }

  public updateEngine(active: boolean, speedRatio: number, skinId?: TankSkinId): void {
    if (!active || this.muted) {
      this.stopEngine();
      return;
    }

    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') {
      return;
    }

    if (
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineSubGain ||
      !this.engineLfo ||
      !this.engineLfoGain ||
      !this.engineFilter ||
      !this.engineGain
    ) {
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      gain.gain.value = 0;
      subGain.gain.value = 0.45;
      lfo.type = 'sine';
      lfo.frequency.value = 9;
      lfoGain.gain.value = 3;

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(filter);
      subOsc.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutput(ctx));

      osc.start();
      subOsc.start();
      lfo.start();

      this.engineOsc = osc;
      this.engineSubOsc = subOsc;
      this.engineSubGain = subGain;
      this.engineLfo = lfo;
      this.engineLfoGain = lfoGain;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const profile = this.getProfile(skinId);
    const s = Math.max(0, Math.min(1, speedRatio));
    const now = ctx.currentTime;
    this.engineRunning = true;

    if (profile === 'santa') {
      this.engineOsc.type = 'sine';
      this.engineSubOsc.type = 'triangle';
      this.engineSubGain.gain.setTargetAtTime(0.2, now, 0.08);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(0.8, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(920 + s * 320, now, 0.08);
      this.engineOsc.frequency.setTargetAtTime(140 + s * 78, now, 0.08);
      this.engineSubOsc.frequency.setTargetAtTime(70 + s * 39, now, 0.08);
      this.engineLfo.frequency.setTargetAtTime(4 + s * 5, now, 0.08);
      this.engineLfoGain.gain.setTargetAtTime(1.5, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.014 + s * 0.02, now, 0.08);

      if (s > 0.16 && now - this.lastBellAt > 0.34 - s * 0.12) {
        this.lastBellAt = now;
        this.playSleighBell(ctx, now);
      }
      return;
    }

    if (profile === 'f1') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'square';
      this.engineSubGain.gain.setTargetAtTime(0.18, now, 0.06);
      this.engineFilter.type = 'bandpass';
      this.engineFilter.Q.setTargetAtTime(2.2, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(520 + s * 860, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(145 + s * 225, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(72 + s * 112, now, 0.06);
      this.engineLfo.frequency.setTargetAtTime(14 + s * 18, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(4 + s * 5, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.015 + s * 0.032, now, 0.06);
    } else if (profile === 'supercar') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineSubGain.gain.setTargetAtTime(0.55, now, 0.06);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(1.8, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(290 + s * 520, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(66 + s * 105, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(33 + s * 52, now, 0.06);
      this.engineLfo.frequency.setTargetAtTime(11 + s * 12, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(2.5 + s * 3.5, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.02 + s * 0.038, now, 0.06);
    } else if (profile === 'electric') {
      this.engineOsc.type = 'sine';
      this.engineSubOsc.type = 'triangle';
      this.engineSubGain.gain.setTargetAtTime(0.25, now, 0.06);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(1.0, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(1250 + s * 600, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(220 + s * 280, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(440 + s * 560, now, 0.06);
      this.engineLfo.frequency.setTargetAtTime(6 + s * 8, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(2, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.012 + s * 0.025, now, 0.06);
    } else if (profile === 'scifi') {
      this.engineOsc.type = 'triangle';
      this.engineSubOsc.type = 'sine';
      this.engineSubGain.gain.setTargetAtTime(0.45, now, 0.06);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(2.5, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(640 + s * 300 + Math.sin(now * 6) * 140, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(160 + s * 105, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(80 + s * 52, now, 0.06);
      this.engineLfo.frequency.setTargetAtTime(7 + s * 4, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(8 + s * 6, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.016 + s * 0.026, now, 0.06);
    } else if (profile === 'jet') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineSubGain.gain.setTargetAtTime(0.32, now, 0.07);
      this.engineFilter.type = 'bandpass';
      this.engineFilter.Q.setTargetAtTime(1.4, now, 0.07);
      this.engineFilter.frequency.setTargetAtTime(360 + s * 620, now, 0.07);
      this.engineOsc.frequency.setTargetAtTime(92 + s * 145, now, 0.07);
      this.engineSubOsc.frequency.setTargetAtTime(46 + s * 72, now, 0.07);
      this.engineLfo.frequency.setTargetAtTime(10 + s * 8, now, 0.07);
      this.engineLfoGain.gain.setTargetAtTime(3, now, 0.07);
      this.engineGain.gain.setTargetAtTime(0.015 + s * 0.03, now, 0.07);
      // Soft turbine air whoosh while moving
      if (s > 0.14 && now - this.lastTreadAt > 0.12) {
        this.lastTreadAt = now;
        this.playNoiseBurst(ctx, now, 0.13, 'bandpass', 950 + s * 900, 700 + s * 600, 0.012 + s * 0.024, 1.3, 0.03);
      }
      return;
    } else if (profile === 'kart') {
      this.engineOsc.type = 'triangle';
      this.engineSubOsc.type = 'sawtooth';
      this.engineSubGain.gain.setTargetAtTime(0.3, now, 0.06);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(1.5, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(520 + s * 460, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(96 + s * 112, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(48 + s * 56, now, 0.06);
      this.engineLfo.frequency.setTargetAtTime(12 + s * 14, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(4 + s * 5, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.016 + s * 0.03, now, 0.06);
      if (s > 0.18 && now - this.lastTreadAt > Math.max(0.085, 0.18 - s * 0.09)) {
        this.lastTreadAt = now;
        this.playNoiseBurst(ctx, now, 0.035, 'bandpass', 600 + s * 280, 380, 0.018 + s * 0.018, 2.2);
      }
      return;
    } else {
      // Heavy tank diesel rumble + metallic tread clatter
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineSubGain.gain.setTargetAtTime(0.62, now, 0.06);
      this.engineFilter.type = 'lowpass';
      this.engineFilter.Q.setTargetAtTime(1.7, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(195 + s * 255, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(48 + s * 48, now, 0.06);
      this.engineSubOsc.frequency.setTargetAtTime(24 + s * 24, now, 0.06);
      // Diesel chug modulation
      this.engineLfo.frequency.setTargetAtTime(7.5 + s * 12, now, 0.06);
      this.engineLfoGain.gain.setTargetAtTime(2.6 + s * 4.2, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.02 + s * 0.038, now, 0.06);

      // Rhythmic metallic track-link clatter when rolling or rotating
      if (s > 0.12) {
        const treadInterval = Math.max(0.072, 0.175 - s * 0.095);
        if (now - this.lastTreadAt >= treadInterval) {
          this.lastTreadAt = now;
          const jitter = Math.random() * 140;
          // Deep track thud + crisp link clink
          this.playNoiseBurst(ctx, now, 0.042, 'lowpass', 420 + s * 180, 140, 0.022 + s * 0.026, 1.2);
          this.playNoiseBurst(ctx, now, 0.028, 'bandpass', 1450 + jitter, 980, 0.012 + s * 0.016, 3.2);
        }
      }
      return;
    }

    // Subtle tire/road texture for fast wheel profiles (f1, supercar)
    if ((profile === 'f1' || profile === 'supercar') && s > 0.25) {
      const roadInterval = Math.max(0.09, 0.18 - s * 0.08);
      if (now - this.lastTreadAt >= roadInterval) {
        this.lastTreadAt = now;
        this.playNoiseBurst(ctx, now, 0.05, 'bandpass', 720 + s * 500, 420, 0.01 + s * 0.016, 1.8);
      }
    }
  }

  private playSleighBell(ctx: AudioContext, now: number): void {
    const notes = [1567.98, 1975.53, 2093.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const bell = ctx.createOscillator();
    const g = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    bell.connect(g);
    g.connect(this.getOutput(ctx));
    bell.start(now);
    bell.stop(now + 0.15);
  }

  public stopEngine(): void {
    if (!this.engineRunning || !this.ctx || !this.engineGain) return;
    this.engineRunning = false;
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.045);
  }

  public playShot(skinId?: TankSkinId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastShotAt < 0.03) return;
    this.lastShotAt = now;
    const profile = this.getProfile(skinId);
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (profile === 'santa') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      this.playNoiseBurst(ctx, now, 0.06, 'highpass', 1800, 900, 0.05, 1.0);
      this.playSleighBell(ctx, now);
    } else if (profile === 'scifi' || profile === 'electric') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.11);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this.playNoiseBurst(ctx, now, 0.045, 'bandpass', 2400, 900, 0.06, 2.0);
    } else if (profile === 'f1' || profile === 'supercar' || profile === 'jet') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      this.playNoiseBurst(ctx, now, 0.075, 'lowpass', 1200, 260, 0.11, 1.2);
    } else if (profile === 'kart') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(390, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.1);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      this.playNoiseBurst(ctx, now, 0.05, 'bandpass', 950, 420, 0.07, 1.5);
    } else {
      // Punchy cannon thump + brief muzzle blast
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + Math.random() * 20, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.13);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      this.playNoiseBurst(ctx, now, 0.085, 'lowpass', 1400, 220, 0.14, 1.1);
      this.playNoiseBurst(ctx, now, 0.032, 'highpass', 1900, 1200, 0.06, 0.8);
    }

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBounceAt < 0.038) return;
    this.lastBounceAt = now;
    const out = this.getOutput(ctx);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 680 + Math.random() * 220;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.055);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);

    // Metallic wall ping tick
    this.playNoiseBurst(ctx, now, 0.022, 'bandpass', 2600 + Math.random() * 600, 1800, 0.04, 3.0);
  }

  public playLaser(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutput(ctx);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(1120, now);
    osc1.frequency.exponentialRampToValueAtTime(180, now + 0.28);
    osc2.frequency.setValueAtTime(1680, now);
    osc2.frequency.exponentialRampToValueAtTime(290, now + 0.26);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(out);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.31);
    osc2.stop(now + 0.31);

    // High-energy snap transient
    this.playNoiseBurst(ctx, now, 0.14, 'bandpass', 2800, 620, 0.12, 1.8);
  }

  public playExplosion(killerSkinId?: TankSkinId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const profile = this.getProfile(killerSkinId);
    const out = this.getOutput(ctx);

    // 1. Crisp impact crack transient (cuts through small phone speakers)
    this.playNoiseBurst(ctx, now, 0.058, 'highpass', 1500, 700, 0.24, 0.9, 0.002);

    // 2. Main shockwave rumble sweep
    this.playNoiseBurst(ctx, now, 0.48, 'lowpass', 1250, 75, 0.38, 1.6, 0.005);

    // 3. Secondary sizzling body tail
    this.playNoiseBurst(ctx, now + 0.04, 0.38, 'bandpass', 480, 140, 0.22, 1.1, 0.015);

    // 4. Deep sub-bass punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(142, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.34);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.37);

    // 5. Scattered debris / spark crackle pops
    const pops = 4;
    for (let i = 0; i < pops; i += 1) {
      const delay = 0.065 + i * 0.055 + Math.random() * 0.03;
      const popFreq = 850 + Math.random() * 1450;
      const popGain = 0.08 + Math.random() * 0.05;
      this.playNoiseBurst(ctx, now + delay, 0.032 + Math.random() * 0.025, 'bandpass', popFreq, popFreq * 0.55, popGain, 3.0, 0.002);
    }

    // 6. Signature skin accents
    if (profile === 'santa') {
      this.playSleighBell(ctx, now);
      this.playSleighBell(ctx, now + 0.08);
      this.playSleighBell(ctx, now + 0.16);
    } else if (profile === 'electric') {
      const zap = ctx.createOscillator();
      const zapG = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1040, now);
      zap.frequency.exponentialRampToValueAtTime(210, now + 0.09);
      zap.frequency.exponentialRampToValueAtTime(620, now + 0.18);
      zapG.gain.setValueAtTime(0.13, now);
      zapG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      zap.connect(zapG);
      zapG.connect(out);
      zap.start(now);
      zap.stop(now + 0.23);
    } else if (profile === 'scifi') {
      const beam = ctx.createOscillator();
      const beamG = ctx.createGain();
      beam.type = 'sine';
      beam.frequency.setValueAtTime(920, now);
      beam.frequency.exponentialRampToValueAtTime(125, now + 0.28);
      beamG.gain.setValueAtTime(0.14, now);
      beamG.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      beam.connect(beamG);
      beamG.connect(out);
      beam.start(now);
      beam.stop(now + 0.3);
    } else if (profile === 'kart') {
      const pop = ctx.createOscillator();
      const popG = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(420, now + 0.03);
      pop.frequency.exponentialRampToValueAtTime(840, now + 0.18);
      popG.gain.setValueAtTime(0.13, now + 0.03);
      popG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      pop.connect(popG);
      popG.connect(out);
      pop.start(now + 0.03);
      pop.stop(now + 0.23);
    }
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  public playPickup(powerUp?: PowerUpType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (powerUp === 'LASER') {
      // Bright soaring sci-fi charge chime
      [659.25, 987.77, 1318.51, 1760].forEach((freq, i) => {
        this.playTone(ctx, 'triangle', freq, freq * 1.04, now + i * 0.045, 0.15, 0.12);
      });
      this.playNoiseBurst(ctx, now + 0.05, 0.16, 'bandpass', 2400, 3800, 0.05, 3.2, 0.02);
      return;
    }

    if (powerUp === 'TRIPLE') {
      // Punchy triplet pop arpeggio
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        this.playTone(ctx, 'triangle', freq, freq * 1.08, now + i * 0.042, 0.11, 0.14);
        this.playNoiseBurst(ctx, now + i * 0.042, 0.025, 'highpass', 2200, 1400, 0.04, 1.5);
      });
      return;
    }

    if (powerUp === 'MISSILE') {
      // Tactical lock-on double chirp + heavy arming thump
      this.playTone(ctx, 'sine', 880, 1174.66, now, 0.075, 0.13);
      this.playTone(ctx, 'sine', 1174.66, 880, now + 0.085, 0.085, 0.12);
      this.playTone(ctx, 'triangle', 190, 95, now + 0.04, 0.14, 0.16);
      return;
    }

    if (powerUp === 'GATLING') {
      // Rapid metallic ammo-belt load ratchet + bright ready ping
      for (let i = 0; i < 4; i += 1) {
        this.playNoiseBurst(ctx, now + i * 0.036, 0.022, 'bandpass', 1800 + i * 260, 1100, 0.09, 3.5);
      }
      this.playTone(ctx, 'triangle', 740, 1046.5, now + 0.14, 0.14, 0.12);
      return;
    }

    if (powerUp === 'SHIELD') {
      // Warm protective shimmering chord swell
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        this.playTone(ctx, 'sine', freq, freq, now + i * 0.025, 0.34, 0.09);
      });
      return;
    }

    if (powerUp === 'MINE') {
      // Tactical metallic arming clicks + low lock tone
      this.playTone(ctx, 'square', 220, 180, now, 0.06, 0.08);
      this.playTone(ctx, 'square', 330, 260, now + 0.075, 0.06, 0.08);
      this.playTone(ctx, 'triangle', 150, 110, now + 0.14, 0.13, 0.14);
      return;
    }

    if (powerUp === 'PHASE_BOMB') {
      // Ethereal rising-falling plasma phase warble
      this.playTone(ctx, 'sine', 340, 980, now, 0.14, 0.11);
      this.playTone(ctx, 'triangle', 680, 320, now + 0.1, 0.2, 0.1);
      this.playNoiseBurst(ctx, now + 0.04, 0.18, 'bandpass', 1100, 2400, 0.06, 2.8, 0.02);
      return;
    }

    if (powerUp === 'SPEED') {
      // Bright turbo whoosh + ascending boost notes
      this.playNoiseBurst(ctx, now, 0.24, 'bandpass', 480, 2800, 0.12, 1.8, 0.02);
      [587.33, 880, 1174.66, 1567.98].forEach((freq, i) => {
        this.playTone(ctx, 'sawtooth', freq, freq * 1.12, now + i * 0.038, 0.1, 0.06);
      });
      return;
    }

    if (powerUp === 'EMP') {
      this.playTone(ctx, 'sawtooth', 920, 160, now, 0.28, 0.11);
      this.playTone(ctx, 'sine', 420, 1280, now + 0.04, 0.14, 0.08);
      return;
    }

    if (powerUp === 'TELEPORT') {
      this.playTone(ctx, 'sine', 380, 1600, now, 0.16, 0.11);
      this.playTone(ctx, 'triangle', 1400, 620, now + 0.12, 0.18, 0.09);
      return;
    }

    if (powerUp === 'OVERDRIVE') {
      [523.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
        this.playTone(ctx, 'sawtooth', freq, freq, now + i * 0.03, 0.14, 0.07);
      });
      return;
    }

    // Default joyful ascending chime with octave sparkle
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, freq, now + idx * 0.048, 0.14, 0.11);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTone(ctx, 'sine', 880, 220, now, 0.2, 0.17);
    this.playTone(ctx, 'triangle', 1320, 420, now, 0.14, 0.1);
    // Crystalline shatter bursts
    this.playNoiseBurst(ctx, now, 0.12, 'highpass', 2600, 1100, 0.16, 1.4, 0.002);
    this.playNoiseBurst(ctx, now + 0.035, 0.09, 'bandpass', 3600, 1900, 0.1, 3.5);
  }

  public playRoundWin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, freq, now + idx * 0.07, 0.32, 0.11);
    });
  }

  public playThroneSlam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Massive sub-bass impact slam + thunderous shockwave rumble
    this.playTone(ctx, 'sine', 135, 34, now, 0.65, 0.32);
    this.playTone(ctx, 'sawtooth', 92, 42, now, 0.5, 0.13);
    this.playNoiseBurst(ctx, now, 0.42, 'lowpass', 1400, 140, 0.28, 1.1, 0.004);
    // Secondary crown crash clang
    this.playTone(ctx, 'triangle', 980, 320, now + 0.38, 0.24, 0.14);
    this.playNoiseBurst(ctx, now + 0.38, 0.18, 'bandpass', 2400, 820, 0.18, 2.2, 0.003);
    // Booming regal brassy power chord (D minor / fifths energy)
    const fanfare = [146.83, 220.0, 293.66, 440.0, 587.33];
    fanfare.forEach((freq, idx) => {
      this.playTone(ctx, 'sawtooth', freq * 0.99, freq, now + 0.16 + idx * 0.04, 0.72, 0.055);
      this.playTone(ctx, 'triangle', freq, freq, now + 0.16 + idx * 0.04, 0.76, 0.065);
    });
  }

  public triggerEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shot') this.playShot(ev.skinId);
      else if (ev.type === 'bounce') this.playBounce();
      else if (ev.type === 'explosion') this.playExplosion(ev.killerSkinId ?? ev.skinId);
      else if (ev.type === 'laser') this.playLaser();
      else if (ev.type === 'pickup') this.playPickup(ev.powerUp);
      else if (ev.type === 'capture') {
        if (ev.message?.includes('+1') || ev.message?.includes('Ghi điểm')) {
          this.playRoundWin();
        } else {
          this.playPickup();
        }
      } else if (ev.type === 'shield_break') this.playShieldBreak();
      else if (ev.type === 'round_end' || ev.type === 'match_end') {
        if (ev.winnerId) this.playRoundWin();
      }
    }
  }
}

export const soundFx = new SoundEffects();
