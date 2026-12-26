import type {
  BulletState,
  FlagState,
  GameWorldState,
  TankState,
} from '../shared/gameTypes.ts';

export const SNAPSHOT_BUFFER_SIZE = 6;
export const DEFAULT_INTERP_DELAY_MS = 50;
export const MIN_INTERP_DELAY_MS = 28;
export const MAX_INTERP_DELAY_MS = 130;
export const MAX_EXTRAPOLATION_MS = 65;

const TELEPORT_SNAP_DIST_SQ = 120 * 120;

export interface SnapshotEntry {
  world: GameWorldState;
  serverTime: number;
  receivedAt: number;
  lastProcessedSeq?: Record<string, number>;
}

export interface SnapshotDebugStats {
  bufferSize: number;
  interpDelayMs: number;
  jitterMs: number;
  avgIntervalMs: number;
  extrapolatingMs: number;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res <= -Math.PI) res += Math.PI * 2;
  return res;
}

export function shortestAngleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export function lerpAngle(from: number, to: number, t: number): number {
  return normalizeAngle(from + shortestAngleDiff(from, to) * t);
}

function cloneWorldForRender(w: GameWorldState): GameWorldState {
  return {
    ...w,
    tanks: w.tanks.map((t) => ({ ...t })),
    bullets: w.bullets.map((b) => ({ ...b })),
    powerUps: w.powerUps.map((p) => ({ ...p })),
    controlZone: w.controlZone ? { ...w.controlZone } : undefined,
    flags: w.flags ? w.flags.map((f) => ({ ...f })) : undefined,
    teamScores: w.teamScores ? { ...w.teamScores } : undefined,
  };
}

export class SnapshotBuffer {
  private buffer: SnapshotEntry[] = [];
  private clockOffsetMs = 0;
  private hasOffset = false;
  private interpDelayMs = DEFAULT_INTERP_DELAY_MS;
  private avgIntervalMs = 20;
  private jitterMs = 0;
  private lastExtrapolatingMs = 0;

  clear(): void {
    this.buffer = [];
    this.clockOffsetMs = 0;
    this.hasOffset = false;
    this.interpDelayMs = DEFAULT_INTERP_DELAY_MS;
    this.avgIntervalMs = 20;
    this.jitterMs = 0;
    this.lastExtrapolatingMs = 0;
  }

  push(
    world: GameWorldState,
    serverTime: number,
    receivedAt: number,
    lastProcessedSeq?: Record<string, number>
  ): void {
    const cloned = cloneWorldForRender(world);
    const prev = this.buffer[this.buffer.length - 1];

    // Update clock offset estimate (serverTime - clientReceivedAt)
    const sampleOffset = serverTime - receivedAt;
    if (!this.hasOffset || Math.abs(sampleOffset - this.clockOffsetMs) > 600) {
      this.clockOffsetMs = sampleOffset;
      this.hasOffset = true;
    } else {
      this.clockOffsetMs += (sampleOffset - this.clockOffsetMs) * 0.1;
    }

    // Measure interval and network jitter to adapt interpolation delay cleanly
    if (prev && serverTime > prev.serverTime) {
      const arrivalDelta = Math.max(0, receivedAt - prev.receivedAt);
      const serverDelta = Math.max(1, serverTime - prev.serverTime);
      if (arrivalDelta < 500 && serverDelta < 500) {
        this.avgIntervalMs += (arrivalDelta - this.avgIntervalMs) * 0.2;
        const instantJitter = Math.abs(arrivalDelta - serverDelta);
        this.jitterMs += (instantJitter - this.jitterMs) * 0.25;

        const targetDelay = clamp(
          this.avgIntervalMs * 1.35 + this.jitterMs * 1.2,
          MIN_INTERP_DELAY_MS,
          MAX_INTERP_DELAY_MS
        );
        this.interpDelayMs += (targetDelay - this.interpDelayMs) * 0.2;
      }
    }

    // On round change or rematch tick reset, drop older snapshots so entities never interpolate across resets
    if (
      prev &&
      (prev.world.roundNumber !== cloned.roundNumber || serverTime < prev.serverTime - 500)
    ) {
      this.buffer = [];
      this.clockOffsetMs = sampleOffset;
    }

    // Ignore stale out-of-order snapshots
    if (prev && this.buffer.length > 0 && serverTime < prev.serverTime) {
      return;
    }

    this.buffer.push({
      world: cloned,
      serverTime,
      receivedAt,
      lastProcessedSeq,
    });

    while (this.buffer.length > SNAPSHOT_BUFFER_SIZE) {
      this.buffer.shift();
    }
  }

  getLatest(): SnapshotEntry | null {
    return this.buffer.length > 0 ? this.buffer[this.buffer.length - 1] : null;
  }

  getStats(): SnapshotDebugStats {
    return {
      bufferSize: this.buffer.length,
      interpDelayMs: this.interpDelayMs,
      jitterMs: this.jitterMs,
      avgIntervalMs: this.avgIntervalMs,
      extrapolatingMs: this.lastExtrapolatingMs,
    };
  }

  sample(nowClientMs: number): GameWorldState | null {
    if (this.buffer.length === 0) {
      this.lastExtrapolatingMs = 0;
      return null;
    }

    const renderServerTime = nowClientMs + this.clockOffsetMs - this.interpDelayMs;
    const first = this.buffer[0];
    const latest = this.buffer[this.buffer.length - 1];

    if (renderServerTime <= first.serverTime) {
      this.lastExtrapolatingMs = 0;
      return cloneWorldForRender(first.world);
    }

    if (renderServerTime >= latest.serverTime) {
      const overMs = renderServerTime - latest.serverTime;
      const clampedExtraMs = Math.min(overMs, MAX_EXTRAPOLATION_MS);
      this.lastExtrapolatingMs = clampedExtraMs;
      return extrapolateWorld(latest.world, clampedExtraMs / 1000);
    }

    this.lastExtrapolatingMs = 0;
    for (let i = 0; i < this.buffer.length - 1; i += 1) {
      const a = this.buffer[i];
      const b = this.buffer[i + 1];
      if (renderServerTime >= a.serverTime && renderServerTime <= b.serverTime) {
        const span = b.serverTime - a.serverTime;
        const alpha = span > 0 ? clamp((renderServerTime - a.serverTime) / span, 0, 1) : 1;
        return interpolateSnapshots(a.world, b.world, alpha);
      }
    }

    return cloneWorldForRender(latest.world);
  }
}

function interpolateSnapshots(
  prev: GameWorldState,
  next: GameWorldState,
  alpha: number
): GameWorldState {
  if (prev.roundNumber !== next.roundNumber) {
    return cloneWorldForRender(next);
  }

  const prevTankMap = new Map<string, TankState>();
  for (let i = 0; i < prev.tanks.length; i += 1) {
    prevTankMap.set(prev.tanks[i].id, prev.tanks[i]);
  }

  const tanks: TankState[] = next.tanks.map((nt) => {
    const pt = prevTankMap.get(nt.id);
    if (!pt || !pt.alive || !nt.alive) {
      return { ...nt };
    }
    const dx = nt.x - pt.x;
    const dy = nt.y - pt.y;
    if (dx * dx + dy * dy > TELEPORT_SNAP_DIST_SQ) {
      return { ...nt };
    }
    return {
      ...nt,
      x: lerp(pt.x, nt.x, alpha),
      y: lerp(pt.y, nt.y, alpha),
      vx: lerp(pt.vx, nt.vx, alpha),
      vy: lerp(pt.vy, nt.vy, alpha),
      angle: lerpAngle(pt.angle, nt.angle, alpha),
      recoil: lerp(pt.recoil, nt.recoil, alpha),
      ...(nt.z !== undefined || pt.z !== undefined
        ? { z: lerp(pt.z ?? 0, nt.z ?? 0, alpha) }
        : {}),
      ...(nt.cameraYaw !== undefined || pt.cameraYaw !== undefined
        ? {
            cameraYaw: lerpAngle(
              pt.cameraYaw ?? pt.angle,
              nt.cameraYaw ?? nt.angle,
              alpha
            ),
          }
        : {}),
      ...(nt.cameraPitch !== undefined || pt.cameraPitch !== undefined
        ? { cameraPitch: lerp(pt.cameraPitch ?? 0, nt.cameraPitch ?? 0, alpha) }
        : {}),
    };
  });

  const prevBulletMap = new Map<string, BulletState>();
  for (let i = 0; i < prev.bullets.length; i += 1) {
    prevBulletMap.set(prev.bullets[i].id, prev.bullets[i]);
  }

  const bullets: BulletState[] = next.bullets.map((nb) => {
    const pb = prevBulletMap.get(nb.id);
    if (!pb) {
      return { ...nb };
    }
    const dx = nb.x - pb.x;
    const dy = nb.y - pb.y;
    if (dx * dx + dy * dy > TELEPORT_SNAP_DIST_SQ) {
      return { ...nb };
    }
    return {
      ...nb,
      x: lerp(pb.x, nb.x, alpha),
      y: lerp(pb.y, nb.y, alpha),
      vx: lerp(pb.vx, nb.vx, alpha),
      vy: lerp(pb.vy, nb.vy, alpha),
      ...(nb.z !== undefined || pb.z !== undefined
        ? { z: lerp(pb.z ?? 0, nb.z ?? 0, alpha) }
        : {}),
      ...(nb.vz !== undefined || pb.vz !== undefined
        ? { vz: lerp(pb.vz ?? 0, nb.vz ?? 0, alpha) }
        : {}),
    };
  });

  let flags: FlagState[] | undefined;
  if (next.flags) {
    const prevFlagMap = new Map<string, FlagState>();
    if (prev.flags) {
      for (const pf of prev.flags) prevFlagMap.set(pf.team, pf);
    }
    flags = next.flags.map((nf) => {
      const pf = prevFlagMap.get(nf.team);
      if (!pf) return { ...nf };
      const dx = nf.x - pf.x;
      const dy = nf.y - pf.y;
      if (dx * dx + dy * dy > TELEPORT_SNAP_DIST_SQ) {
        return { ...nf };
      }
      return {
        ...nf,
        x: lerp(pf.x, nf.x, alpha),
        y: lerp(pf.y, nf.y, alpha),
      };
    });
  }

  const controlZone = next.controlZone
    ? {
        ...next.controlZone,
        progress: prev.controlZone
          ? lerp(prev.controlZone.progress, next.controlZone.progress, alpha)
          : next.controlZone.progress,
      }
    : undefined;

  return {
    ...next,
    tanks,
    bullets,
    powerUps: next.powerUps.map((p) => ({ ...p })),
    teamScores: next.teamScores ? { ...next.teamScores } : undefined,
    controlZone,
    flags,
  };
}

function extrapolateWorld(world: GameWorldState, dtSec: number): GameWorldState {
  const res = cloneWorldForRender(world);
  if (dtSec <= 0 || world.phase === 'WAITING' || world.phase === 'MATCH_END') {
    return res;
  }

  for (let i = 0; i < res.tanks.length; i += 1) {
    const t = res.tanks[i];
    if (!t.alive) continue;
    t.x += t.vx * dtSec;
    t.y += t.vy * dtSec;
    if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dtSec * 6);
  }

  for (let i = 0; i < res.bullets.length; i += 1) {
    const b = res.bullets[i];
    b.x += b.vx * dtSec;
    b.y += b.vy * dtSec;
    if (b.z !== undefined && b.vz !== undefined) {
      b.z += b.vz * dtSec;
    }
  }

  if (res.flags) {
    const tankMap = new Map(res.tanks.map((t) => [t.id, t]));
    for (const flag of res.flags) {
      if (flag.carrierId) {
        const carrier = tankMap.get(flag.carrierId);
        if (carrier && carrier.alive) {
          flag.x = carrier.x;
          flag.y = carrier.y;
        }
      }
    }
  }

  return res;
}
