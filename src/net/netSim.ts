export interface NetSimConfig {
  debug: boolean;
  lagMs: number;
  jitterMs: number;
  lossPct: number;
}

export function parseNetSimConfig(search: string): NetSimConfig {
  const params = new URLSearchParams(search);
  const debug = params.get('netdebug') === '1' || params.get('netdebug') === 'true';
  const lagRaw = Number(params.get('lag') ?? 0);
  const jitterRaw = Number(params.get('jitter') ?? 0);
  const lossRaw = Number(params.get('loss') ?? 0);

  return {
    debug,
    lagMs: Number.isFinite(lagRaw) ? Math.max(0, Math.min(1000, lagRaw)) : 0,
    jitterMs: Number.isFinite(jitterRaw) ? Math.max(0, Math.min(500, jitterRaw)) : 0,
    lossPct: Number.isFinite(lossRaw) ? Math.max(0, Math.min(90, lossRaw)) : 0,
  };
}

export function getNetSimConfig(): NetSimConfig {
  if (typeof window === 'undefined') {
    return { debug: false, lagMs: 0, jitterMs: 0, lossPct: 0 };
  }
  return parseNetSimConfig(window.location.search);
}

export class NetImpairmentSimulator {
  private readonly cfg: NetSimConfig;
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(cfg: NetSimConfig) {
    this.cfg = cfg;
  }

  get isActive(): boolean {
    return this.cfg.lagMs > 0 || this.cfg.jitterMs > 0 || this.cfg.lossPct > 0;
  }

  get config(): NetSimConfig {
    return this.cfg;
  }

  schedule(
    allowDrop: boolean,
    fn: () => void,
    rng: () => number = Math.random
  ): void {
    if (allowDrop && this.cfg.lossPct > 0 && rng() * 100 < this.cfg.lossPct) {
      return;
    }

    if (this.cfg.lagMs <= 0 && this.cfg.jitterMs <= 0) {
      fn();
      return;
    }

    // One-way delay (half of nominal RTT lag when symmetric, or full specified per-leg delay;
    // since ?lag=80&jitter=40 is commonly passed per leg/RTT, split evenly per leg or apply half?
    // Wait: applying half lag per direction yields total RTT ≈ lagMs; wait: prompt says "vd ?lag=80&jitter=40&loss=3",
    // let's apply ~half lag per leg so 80ms = ~80ms one-way OR wait: if user tests ?lag=80 expecting 80ms RTT vs 80ms one-way,
    // applying lagMs/2 per direction gives ~80ms RTT ping, whereas jitterMs/2 per direction gives ~40ms RTT jitter!
    // Even clearer: let's document exact per-leg math so ping HUD clearly shows actual RTT.)
    const oneWayLag = this.cfg.lagMs * 0.5;
    const oneWayJitter = (rng() * 2 - 1) * (this.cfg.jitterMs * 0.5);
    const delayMs = Math.max(0, oneWayLag + oneWayJitter);

    if (delayMs < 1) {
      fn();
      return;
    }

    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, delayMs);
    this.timers.add(id);
  }

  dispose(): void {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
  }
}
