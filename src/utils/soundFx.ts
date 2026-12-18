import type { GameEvent, TankSkinId, TankSkinMeta } from '../shared/gameTypes.ts';
import { TANK_SKINS } from '../shared/gameTypes.ts';

const SKIN_PROFILE_MAP = new Map<TankSkinId, TankSkinMeta['soundProfile']>(
  TANK_SKINS.map((s) => [s.id, s.soundProfile])
);

class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  // Lightweight persistent engine synthesizer nodes
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineRunning = false;
  private lastBellAt = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('mr_thank_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    if (val) {
      this.stopEngine();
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
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getProfile(skinId?: TankSkinId): TankSkinMeta['soundProfile'] {
    return (skinId && SKIN_PROFILE_MAP.get(skinId)) || 'tank';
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

    if (!this.engineOsc || !this.engineFilter || !this.engineGain) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    const profile = this.getProfile(skinId);
    const s = Math.max(0, Math.min(1, speedRatio));
    const now = ctx.currentTime;
    this.engineRunning = true;

    if (profile === 'santa') {
      // Soft sleigh glide + cheerful jingle bells while moving
      this.engineOsc.type = 'sine';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(900, now, 0.08);
      this.engineOsc.frequency.setTargetAtTime(140 + s * 75, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.012 + s * 0.018, now, 0.08);

      if (s > 0.2 && now - this.lastBellAt > 0.34 - s * 0.1) {
        this.lastBellAt = now;
        this.playSleighBell(ctx, now);
      }
      return;
    }

    if (profile === 'f1') {
      this.engineOsc.type = 'sawtooth';
      this.engineFilter.type = 'bandpass';
      this.engineFilter.frequency.setTargetAtTime(480 + s * 780, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(135 + s * 210, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.012 + s * 0.028, now, 0.07);
    } else if (profile === 'supercar') {
      this.engineOsc.type = 'sawtooth';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(280 + s * 420, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(64 + s * 98, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.016 + s * 0.032, now, 0.07);
    } else if (profile === 'electric') {
      this.engineOsc.type = 'sine';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(1100, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(210 + s * 240, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.01 + s * 0.022, now, 0.07);
    } else if (profile === 'scifi') {
      this.engineOsc.type = 'triangle';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(650 + Math.sin(now * 6) * 120, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(165 + s * 95 + Math.sin(now * 8) * 12, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.014 + s * 0.024, now, 0.07);
    } else if (profile === 'jet') {
      this.engineOsc.type = 'sawtooth';
      this.engineFilter.type = 'bandpass';
      this.engineFilter.frequency.setTargetAtTime(340 + s * 520, now, 0.07);
      this.engineOsc.frequency.setTargetAtTime(88 + s * 130, now, 0.07);
      this.engineGain.gain.setTargetAtTime(0.014 + s * 0.028, now, 0.07);
    } else if (profile === 'kart') {
      this.engineOsc.type = 'triangle';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(520 + s * 400, now, 0.06);
      this.engineOsc.frequency.setTargetAtTime(92 + s * 105, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.014 + s * 0.026, now, 0.07);
    } else {
      // tank
      this.engineOsc.type = 'sawtooth';
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.setTargetAtTime(210 + s * 190, now, 0.07);
      this.engineOsc.frequency.setTargetAtTime(50 + s * 48, now, 0.07);
      this.engineGain.gain.setTargetAtTime(0.016 + s * 0.028, now, 0.07);
    }
  }

  private playSleighBell(ctx: AudioContext, now: number): void {
    const notes = [1567.98, 1975.53, 2093.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const bell = ctx.createOscillator();
    const g = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.026, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    bell.connect(g);
    g.connect(ctx.destination);
    bell.start(now);
    bell.stop(now + 0.15);
  }

  public stopEngine(): void {
    if (!this.engineRunning || !this.ctx || !this.engineGain) return;
    this.engineRunning = false;
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
  }

  public playShot(skinId?: TankSkinId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const profile = this.getProfile(skinId);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (profile === 'santa') {
      // Snowball whoosh + soft bell sparkle
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      this.playSleighBell(ctx, now);
    } else if (profile === 'scifi' || profile === 'electric') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (profile === 'f1' || profile === 'supercar' || profile === 'jet') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.1);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (profile === 'kart') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.1);
      gain.gain.setValueAtTime(0.17, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 660 + Math.random() * 180;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.06);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playLaser(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playExplosion(killerSkinId?: TankSkinId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const profile = this.getProfile(killerSkinId);

    const bufferSize = Math.floor(ctx.sampleRate * 0.36);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.11));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.34);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    subGain.gain.setValueAtTime(0.26, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.29);

    if (profile === 'santa') {
      this.playSleighBell(ctx, now);
      this.playSleighBell(ctx, now + 0.08);
      this.playSleighBell(ctx, now + 0.16);
    } else if (profile === 'electric') {
      const zap = ctx.createOscillator();
      const zapG = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(960, now);
      zap.frequency.exponentialRampToValueAtTime(220, now + 0.09);
      zap.frequency.exponentialRampToValueAtTime(540, now + 0.18);
      zapG.gain.setValueAtTime(0.11, now);
      zapG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      zap.connect(zapG);
      zapG.connect(ctx.destination);
      zap.start(now);
      zap.stop(now + 0.22);
    } else if (profile === 'scifi') {
      const beam = ctx.createOscillator();
      const beamG = ctx.createGain();
      beam.type = 'sine';
      beam.frequency.setValueAtTime(880, now);
      beam.frequency.exponentialRampToValueAtTime(135, now + 0.26);
      beamG.gain.setValueAtTime(0.12, now);
      beamG.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      beam.connect(beamG);
      beamG.connect(ctx.destination);
      beam.start(now);
      beam.stop(now + 0.28);
    } else if (profile === 'kart') {
      const pop = ctx.createOscillator();
      const popG = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(420, now + 0.03);
      pop.frequency.exponentialRampToValueAtTime(780, now + 0.18);
      popG.gain.setValueAtTime(0.12, now + 0.03);
      popG.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      pop.connect(popG);
      popG.connect(ctx.destination);
      pop.start(now + 0.03);
      pop.stop(now + 0.22);
    }
  }

  public playPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.11, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.13);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.18);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playRoundWin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.11, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.29);
    });
  }

  public triggerEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shot') this.playShot(ev.skinId);
      else if (ev.type === 'bounce') this.playBounce();
      else if (ev.type === 'explosion') this.playExplosion(ev.killerSkinId ?? ev.skinId);
      else if (ev.type === 'laser') this.playLaser();
      else if (ev.type === 'pickup') this.playPickup();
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
