import type { GameEvent, LaserSegment } from '../shared/gameTypes.ts';
import type { SkinKillConfig } from './tankSkinRenderer.ts';

export type ParticleShape =
  | 'circle'
  | 'rect'
  | 'ring'
  | 'star'
  | 'snow'
  | 'bolt'
  | 'fire'
  | 'smoke'
  | 'spark'
  | 'shockwave'
  | 'debris';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: ParticleShape;
  rot: number;
  vRot: number;
  // Optional advanced physics / visuals for fire, smoke, sparks & shockwaves
  drag?: number;
  grow?: number;
  buoyancy?: number;
  swirl?: number;
  layer?: 'under' | 'over';
  heatShift?: boolean;
  seed?: number;
  width?: number;
  accentColor?: string;
}

export interface BurningSite {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  smokeTimer: number;
  flameTimer: number;
  emberTimer: number;
  seed: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Maps particle progress (0 = newborn white-hot, 1 = cooled end-of-life)
 * to realistic flame RGBA gradient stops.
 */
function sampleFlameColors(progress: number): {
  core: string;
  mid: string;
  edge: string;
} {
  const t = clamp01(progress);
  if (t < 0.25) {
    const k = t / 0.25;
    return {
      core: `rgba(255, ${lerpChannel(254, 245, k)}, ${lerpChannel(238, 170, k)}, 1)`,
      mid: `rgba(255, ${lerpChannel(215, 168, k)}, ${lerpChannel(82, 34, k)}, 0.92)`,
      edge: `rgba(${lerpChannel(255, 240, k)}, ${lerpChannel(120, 74, k)}, 12, 0.35)`,
    };
  }
  if (t < 0.62) {
    const k = (t - 0.25) / 0.37;
    return {
      core: `rgba(255, ${lerpChannel(245, 150, k)}, ${lerpChannel(170, 32, k)}, 0.95)`,
      mid: `rgba(${lerpChannel(255, 214, k)}, ${lerpChannel(168, 66, k)}, ${lerpChannel(34, 16, k)}, 0.85)`,
      edge: `rgba(${lerpChannel(240, 145, k)}, ${lerpChannel(74, 28, k)}, ${lerpChannel(12, 14, k)}, 0.28)`,
    };
  }
  const k = (t - 0.62) / 0.38;
  return {
    core: `rgba(${lerpChannel(255, 168, k)}, ${lerpChannel(150, 48, k)}, ${lerpChannel(32, 16, k)}, ${0.82 * (1 - k * 0.45)})`,
    mid: `rgba(${lerpChannel(214, 92, k)}, ${lerpChannel(66, 26, k)}, ${lerpChannel(16, 18, k)}, ${0.65 * (1 - k * 0.5)})`,
    edge: `rgba(${lerpChannel(145, 42, k)}, ${lerpChannel(28, 22, k)}, ${lerpChannel(14, 22, k)}, 0.12)`,
  };
}

/**
 * Stamps a persistent charred blast crater onto the static floor cache canvas.
 */
export function stampScorchCrater(
  fCtx: CanvasRenderingContext2D | null | undefined,
  x: number,
  y: number,
  radius = 28
): void {
  if (!fCtx) return;
  fCtx.save();
  fCtx.translate(x, y);

  // Outer soft soot wash
  const outer = fCtx.createRadialGradient(0, 0, radius * 0.18, 0, 0, radius * 1.38);
  outer.addColorStop(0, 'rgba(18, 13, 10, 0.72)');
  outer.addColorStop(0.45, 'rgba(34, 24, 18, 0.46)');
  outer.addColorStop(0.78, 'rgba(54, 42, 32, 0.18)');
  outer.addColorStop(1, 'rgba(54, 42, 32, 0)');
  fCtx.fillStyle = outer;
  fCtx.beginPath();
  fCtx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
  fCtx.fill();

  // Radial scorch streaks radiating outward from the blast
  const rays = 8 + Math.floor(Math.random() * 4);
  for (let i = 0; i < rays; i += 1) {
    const ang = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
    const len = radius * (0.8 + Math.random() * 0.75);
    const w = 2.6 + Math.random() * 4.2;
    fCtx.save();
    fCtx.rotate(ang);
    const rg = fCtx.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, 'rgba(20, 14, 11, 0.42)');
    rg.addColorStop(0.6, 'rgba(38, 28, 22, 0.18)');
    rg.addColorStop(1, 'rgba(38, 28, 22, 0)');
    fCtx.fillStyle = rg;
    fCtx.beginPath();
    fCtx.moveTo(0, -w * 0.5);
    fCtx.lineTo(len, 0);
    fCtx.lineTo(0, w * 0.5);
    fCtx.closePath();
    fCtx.fill();
    fCtx.restore();
  }

  // Charred inner crater rim & pit
  const pit = fCtx.createRadialGradient(-2, -2, 1, 0, 0, radius * 0.58);
  pit.addColorStop(0, 'rgba(12, 9, 7, 0.78)');
  pit.addColorStop(0.7, 'rgba(28, 20, 15, 0.55)');
  pit.addColorStop(1, 'rgba(28, 20, 15, 0)');
  fCtx.fillStyle = pit;
  fCtx.beginPath();
  fCtx.arc(0, 0, radius * 0.58, 0, Math.PI * 2);
  fCtx.fill();

  // Subtle ash flecks around crater perimeter
  for (let i = 0; i < 10; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const dist = radius * (0.42 + Math.random() * 0.78);
    fCtx.fillStyle = i % 3 === 0 ? 'rgba(92, 74, 62, 0.35)' : 'rgba(24, 18, 15, 0.42)';
    fCtx.beginPath();
    fCtx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 1 + Math.random() * 1.8, 0, Math.PI * 2);
    fCtx.fill();
  }

  fCtx.restore();
}

export function spawnExplosionVfx(
  ev: GameEvent,
  palColor: string,
  kCfg: SkinKillConfig,
  pushParticle: (p: Particle) => void,
  burningSites?: BurningSite[],
  floorCtx?: CanvasRenderingContext2D | null
): void {
  const { x, y } = ev;

  // 1) Persistent scorch crater on the maze floor
  stampScorchCrater(floorCtx, x, y, 27 + Math.random() * 6);

  // 2) Lingering burning crater emitter (flickering flame + curling dark smoke)
  if (burningSites) {
    if (burningSites.length >= 12) {
      burningSites.shift();
    }
    burningSites.push({
      x,
      y,
      life: 3.1 + Math.random() * 1.0,
      maxLife: 4.1,
      radius: 14 + Math.random() * 4,
      smokeTimer: 0.04,
      flameTimer: 0.02,
      emberTimer: 0.06,
      seed: Math.random() * Math.PI * 2,
    });
  }

  // 3) Expanding crisp shockwave rings
  pushParticle({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.42,
    maxLife: 0.42,
    size: 10,
    grow: 145,
    color: kCfg.ringColor || '#F97316',
    accentColor: '#FEF08A',
    shape: 'shockwave',
    rot: 0,
    vRot: 0,
    layer: 'over',
  });
  pushParticle({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.28,
    maxLife: 0.28,
    size: 6,
    grow: 118,
    color: '#FFFBEB',
    accentColor: '#FB923C',
    shape: 'shockwave',
    rot: 0,
    vRot: 0,
    layer: 'over',
  });

  // 4) Blinding white-gold center flash bloom
  pushParticle({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.22,
    maxLife: 0.22,
    size: 24,
    grow: 75,
    color: '#FFFBEB',
    shape: 'fire',
    heatShift: true,
    rot: 0,
    vRot: 0,
    drag: 0.9,
    layer: 'over',
    seed: Math.random() * 10,
  });

  // 5) Billowing layered smoke plume (drawn beneath bright fire puffs)
  const smokeCount = 13;
  for (let i = 0; i < smokeCount; i += 1) {
    const ang = (i / smokeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const spd = 18 + Math.random() * 58;
    const warm = i < 4;
    const life = 0.85 + Math.random() * 0.72;
    pushParticle({
      x: x + Math.cos(ang) * (4 + Math.random() * 9),
      y: y + Math.sin(ang) * (4 + Math.random() * 9),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 8,
      life,
      maxLife: life,
      size: 9 + Math.random() * 7,
      grow: 16 + Math.random() * 12,
      buoyancy: 18 + Math.random() * 16,
      swirl: 10 + Math.random() * 12,
      drag: 0.92,
      color: warm
        ? '#4B3A32'
        : i % 2 === 0
          ? '#343130'
          : '#524E4C',
      accentColor: warm ? '#8C4E2C' : '#6E6A67',
      shape: 'smoke',
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 1.4,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // 6) Layered fireball puffs (white-hot -> gold -> orange -> deep red)
  const fireCount = 11;
  for (let i = 0; i < fireCount; i += 1) {
    const ang = (i / fireCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.52;
    const spd = 28 + Math.random() * 92;
    const life = 0.34 + Math.random() * 0.34;
    pushParticle({
      x: x + Math.cos(ang) * (2 + Math.random() * 6),
      y: y + Math.sin(ang) * (2 + Math.random() * 6),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 11 + Math.random() * 9,
      grow: 14 + Math.random() * 10,
      buoyancy: 22 + Math.random() * 18,
      drag: 0.89,
      color: '#FF9E2C',
      shape: 'fire',
      heatShift: true,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 2.5,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // 7) Fast glowing hot sparks & ember streaks
  const sparkCount = 18;
  for (let i = 0; i < sparkCount; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 115 + Math.random() * 175;
    const life = 0.32 + Math.random() * 0.44;
    pushParticle({
      x: x + Math.cos(ang) * 4,
      y: y + Math.sin(ang) * 4,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 3 + Math.random() * 4.5,
      color: i % 3 === 0 ? '#FEF9C3' : i % 3 === 1 ? '#FDBA74' : '#F97316',
      drag: 0.91,
      buoyancy: 14,
      shape: 'spark',
      rot: ang,
      vRot: 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // 8) Tumbling charred metal & tank armor debris
  const debrisCount = 9;
  for (let i = 0; i < debrisCount; i += 1) {
    const ang = (i / debrisCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    const spd = 65 + Math.random() * 115;
    const life = 0.55 + Math.random() * 0.45;
    pushParticle({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 4.5 + Math.random() * 4.2,
      width: 2.2 + Math.random() * 2.4,
      color: i % 3 === 0 ? palColor : kCfg.debrisColor || '#2B2522',
      accentColor: i % 2 === 0 ? '#FB923C' : '#181412',
      drag: 0.92,
      shape: 'debris',
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 16,
      layer: 'over',
    });
  }

  // 9) Preserve skin signature kill flourish particles
  const flairCount = Math.min(8, Math.max(4, Math.floor(kCfg.count * 0.45)));
  for (let i = 0; i < flairCount; i += 1) {
    const ang = (i / flairCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const spd = (0.4 + Math.random() * 0.7) * kCfg.speed;
    const life = 0.48 + Math.random() * 0.36;
    pushParticle({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 3.4 + Math.random() * 3.8,
      color: kCfg.colors[i % kCfg.colors.length] ?? palColor,
      shape: kCfg.shape,
      rot: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 12,
      layer: 'over',
    });
  }
}

export function spawnShieldHitVfx(
  ev: GameEvent,
  pushParticle: (p: Particle) => void
): void {
  const { x, y } = ev;

  // Expanding emerald + gold impact shockwave
  pushParticle({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.34,
    maxLife: 0.34,
    size: 16,
    grow: 72,
    color: '#10B981',
    accentColor: '#FDE68A',
    shape: 'shockwave',
    rot: 0,
    vRot: 0,
    layer: 'over',
  });

  // Quick fiery impact puffs from shell detonation against armor shield
  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
    const spd = 28 + Math.random() * 52;
    const life = 0.24 + Math.random() * 0.16;
    pushParticle({
      x: x + Math.cos(ang) * 9,
      y: y + Math.sin(ang) * 9,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 7 + Math.random() * 4.5,
      grow: 10,
      drag: 0.9,
      buoyancy: 14,
      color: '#F59E0B',
      shape: 'fire',
      heatShift: true,
      rot: 0,
      vRot: 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // Soft curling gray smoke around shield break
  for (let i = 0; i < 6; i += 1) {
    const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
    const spd = 24 + Math.random() * 42;
    const life = 0.5 + Math.random() * 0.35;
    pushParticle({
      x: x + Math.cos(ang) * 10,
      y: y + Math.sin(ang) * 10,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 6,
      life,
      maxLife: life,
      size: 6 + Math.random() * 4,
      grow: 12,
      buoyancy: 16,
      swirl: 8,
      drag: 0.92,
      color: '#6B7280',
      accentColor: '#9CA3AF',
      shape: 'smoke',
      rot: 0,
      vRot: 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // Hot orange sparks + emerald shield shards
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
    const spd = 85 + Math.random() * 95;
    const isShard = i % 2 === 0;
    const life = 0.28 + Math.random() * 0.22;
    pushParticle({
      x: x + Math.cos(ang) * 8,
      y: y + Math.sin(ang) * 8,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: isShard ? 3.8 + Math.random() * 2.5 : 3 + Math.random() * 3,
      width: isShard ? 2.1 : undefined,
      color: isShard ? '#34D399' : '#FDE047',
      accentColor: isShard ? '#065F46' : '#F97316',
      drag: 0.91,
      shape: isShard ? 'debris' : 'spark',
      rot: ang,
      vRot: isShard ? (Math.random() - 0.5) * 15 : 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }
}

export function spawnBounceVfx(
  ev: GameEvent,
  pushParticle: (p: Particle) => void
): void {
  const { x, y } = ev;

  // Tiny spark core flash
  pushParticle({
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.14,
    maxLife: 0.14,
    size: 5.5,
    grow: 18,
    color: '#FDE047',
    shape: 'fire',
    heatShift: true,
    rot: 0,
    vRot: 0,
    layer: 'over',
  });

  // 2 small dust/smoke puffs at wall contact
  for (let i = 0; i < 2; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 16 + Math.random() * 28;
    const life = 0.34 + Math.random() * 0.18;
    pushParticle({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 4,
      life,
      maxLife: life,
      size: 4 + Math.random() * 2.5,
      grow: 8,
      buoyancy: 10,
      drag: 0.91,
      color: '#78716C',
      accentColor: '#A8A29E',
      shape: 'smoke',
      rot: 0,
      vRot: 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }

  // Snappy ricochet sparks
  for (let i = 0; i < 6; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 65 + Math.random() * 95;
    const life = 0.18 + Math.random() * 0.14;
    pushParticle({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 2.2 + Math.random() * 2.8,
      color: i < 3 ? '#FEF08A' : '#F97316',
      drag: 0.9,
      shape: 'spark',
      rot: ang,
      vRot: 0,
      layer: 'over',
    });
  }
}

export function spawnMuzzleFlashVfx(
  ev: GameEvent,
  pushParticle: (p: Particle) => void
): void {
  const baseAng = ev.angle ?? 0;

  // Core muzzle flame burst
  pushParticle({
    x: ev.x + Math.cos(baseAng) * 3,
    y: ev.y + Math.sin(baseAng) * 3,
    vx: Math.cos(baseAng) * 38,
    vy: Math.sin(baseAng) * 38,
    life: 0.15,
    maxLife: 0.15,
    size: 7.5,
    grow: 18,
    color: '#FDE047',
    shape: 'fire',
    heatShift: true,
    rot: baseAng,
    vRot: 0,
    drag: 0.86,
    layer: 'over',
  });

  // Directional glowing muzzle sparks
  for (let i = 0; i < 4; i += 1) {
    const ang = baseAng + (Math.random() - 0.5) * 0.65;
    const spd = 85 + Math.random() * 95;
    const life = 0.16 + Math.random() * 0.12;
    pushParticle({
      x: ev.x,
      y: ev.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life,
      maxLife: life,
      size: 2.4 + Math.random() * 2.2,
      color: i < 2 ? '#FEF08A' : '#FB923C',
      drag: 0.88,
      shape: 'spark',
      rot: ang,
      vRot: 0,
      layer: 'over',
    });
  }

  // Soft curling gunsmoke puffs
  for (let i = 0; i < 3; i += 1) {
    const ang = baseAng + (Math.random() - 0.5) * 0.9;
    const spd = 22 + Math.random() * 44;
    const life = 0.42 + Math.random() * 0.25;
    pushParticle({
      x: ev.x + Math.cos(ang) * 2,
      y: ev.y + Math.sin(ang) * 2,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 4,
      life,
      maxLife: life,
      size: 4.5 + Math.random() * 2.6,
      grow: 9,
      buoyancy: 12,
      swirl: 6,
      drag: 0.91,
      color: '#6B7280',
      accentColor: '#9CA3AF',
      shape: 'smoke',
      rot: 0,
      vRot: 0,
      layer: 'over',
      seed: Math.random() * Math.PI * 2,
    });
  }
}

export function spawnLaserScorchVfx(
  segments: LaserSegment[],
  pushParticle: (p: Particle) => void
): void {
  const maxSparksPerBeam = 6;
  const totalLen = segments.reduce(
    (sum, s) => sum + Math.hypot(s.x2 - s.x1, s.y2 - s.y1),
    0
  );
  if (totalLen <= 0) return;
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    // Impact spark + tiny smoke at each bounce vertex
    const bx = s.x2;
    const by = s.y2;
    for (let k = 0; k < 2; k += 1) {
      const ang = Math.random() * Math.PI * 2;
      pushParticle({
        x: bx,
        y: by,
        vx: Math.cos(ang) * (50 + Math.random() * 65),
        vy: Math.sin(ang) * (50 + Math.random() * 65),
        life: 0.22 + Math.random() * 0.14,
        maxLife: 0.36,
        size: 3.2,
        color: k === 0 ? '#FEF08A' : '#F97316',
        shape: 'spark',
        drag: 0.9,
        rot: ang,
        vRot: 0,
        layer: 'over',
      });
    }
    if (i < maxSparksPerBeam) {
      pushParticle({
        x: bx,
        y: by,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 14,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 4.5 + Math.random() * 2,
        grow: 8,
        buoyancy: 14,
        drag: 0.93,
        color: '#524E4C',
        accentColor: '#9CA3AF',
        shape: 'smoke',
        rot: 0,
        vRot: 0,
        layer: 'over',
        seed: Math.random() * Math.PI * 2,
      });
    }
  }
}

export function updateAndEmitBurningSites(
  sites: BurningSite[],
  dt: number,
  pushParticle: (p: Particle) => void
): void {
  for (let i = sites.length - 1; i >= 0; i -= 1) {
    const s = sites[i];
    s.life -= dt;
    if (s.life <= 0) {
      sites.splice(i, 1);
      continue;
    }
    const lifeRatio = clamp01(s.life / s.maxLife);

    // Rising dark smoke plume continues longest
    s.smokeTimer -= dt;
    if (s.smokeTimer <= 0) {
      s.smokeTimer = 0.12 + (1 - lifeRatio) * 0.14;
      const ox = (Math.random() - 0.5) * s.radius * 0.8;
      const oy = (Math.random() - 0.5) * s.radius * 0.55;
      const pLife = 0.85 + Math.random() * 0.6;
      pushParticle({
        x: s.x + ox,
        y: s.y + oy,
        vx: (Math.random() - 0.5) * 14,
        vy: -14 - Math.random() * 16,
        life: pLife,
        maxLife: pLife,
        size: 6.5 + Math.random() * 5,
        grow: 11 + Math.random() * 6,
        buoyancy: 16,
        swirl: 9 + Math.random() * 7,
        drag: 0.96,
        color: lifeRatio > 0.45 ? '#3C3633' : '#57534E',
        accentColor: lifeRatio > 0.55 ? '#6B4226' : '#78716C',
        shape: 'smoke',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.1,
        layer: 'over',
        seed: Math.random() * Math.PI * 2,
      });
    }

    // Flickering flames over the crater during the first ~62% of the site lifetime
    if (lifeRatio > 0.36) {
      s.flameTimer -= dt;
      if (s.flameTimer <= 0) {
        s.flameTimer = 0.08 + (1 - lifeRatio) * 0.1;
        const ox = (Math.random() - 0.5) * s.radius * 0.72;
        const oy = (Math.random() - 0.5) * s.radius * 0.5;
        const fLife = 0.24 + Math.random() * 0.2;
        pushParticle({
          x: s.x + ox,
          y: s.y + oy,
          vx: (Math.random() - 0.5) * 16,
          vy: -18 - Math.random() * 22,
          life: fLife,
          maxLife: fLife,
          size: (5 + Math.random() * 4.5) * (0.55 + lifeRatio * 0.5),
          grow: 4,
          buoyancy: 16,
          drag: 0.92,
          color: '#FF9E2C',
          shape: 'fire',
          heatShift: true,
          rot: 0,
          vRot: 0,
          layer: 'over',
          seed: Math.random() * Math.PI * 2,
        });
      }

      // Occasional floating embers
      s.emberTimer -= dt;
      if (s.emberTimer <= 0) {
        s.emberTimer = 0.18 + Math.random() * 0.14;
        const ox = (Math.random() - 0.5) * s.radius * 0.9;
        const oy = (Math.random() - 0.5) * s.radius * 0.7;
        const eLife = 0.45 + Math.random() * 0.35;
        pushParticle({
          x: s.x + ox,
          y: s.y + oy,
          vx: (Math.random() - 0.5) * 32,
          vy: -26 - Math.random() * 28,
          life: eLife,
          maxLife: eLife,
          size: 2.2 + Math.random() * 1.8,
          color: Math.random() < 0.45 ? '#FEF08A' : '#F97316',
          buoyancy: 12,
          swirl: 10,
          drag: 0.96,
          shape: 'spark',
          rot: -Math.PI / 2,
          vRot: 0,
          layer: 'over',
          seed: Math.random() * Math.PI * 2,
        });
      }
    }
  }
}

/**
 * Draws soft flickering warm firelight inside fresh blast craters on the maze floor.
 */
export function renderBurningCraterGlow(
  ctx: CanvasRenderingContext2D,
  sites: BurningSite[],
  timeSec: number
): void {
  for (let i = 0; i < sites.length; i += 1) {
    const s = sites[i];
    const ratio = clamp01(s.life / s.maxLife);
    if (ratio < 0.28) continue;
    const flicker = 0.86 + Math.sin(timeSec * 19 + s.seed) * 0.14;
    const glowR = s.radius * (1.25 + ratio * 0.45) * flicker;
    ctx.save();
    ctx.globalAlpha = clamp01((ratio - 0.28) / 0.72) * 0.58 * flicker;
    const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, glowR);
    g.addColorStop(0, 'rgba(255, 224, 120, 0.95)');
    g.addColorStop(0.38, 'rgba(249, 115, 22, 0.55)');
    g.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderParticle(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  timeSec: number
): void {
  const alpha = clamp01(p.life / p.maxLife);
  const progress = 1 - alpha;

  ctx.save();
  ctx.translate(p.x, p.y);

  if (p.shape === 'fire') {
    const fadeAlpha = p.heatShift ? Math.pow(alpha, 0.72) : alpha;
    const radius = Math.max(1.5, p.size);
    const flicker = 0.92 + Math.sin(timeSec * 24 + (p.seed ?? 0)) * 0.08;
    const r = radius * flicker;
    ctx.globalAlpha = clamp01(fadeAlpha);
    ctx.globalCompositeOperation = 'lighter';

    const stops = sampleFlameColors(progress);
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, stops.core);
    grad.addColorStop(0.45, stops.mid);
    grad.addColorStop(1, stops.edge);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.shape === 'smoke') {
    // Fade in quickly on birth, linger thick in midlife, dissolve smoothly
    const fadeIn = clamp01(progress / 0.14);
    const fadeOut = Math.pow(alpha, 1.15);
    ctx.globalAlpha = fadeIn * fadeOut * 0.62;
    const r = Math.max(2, p.size);

    // Underside shadow lobe
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Soft highlight crown lobe for 3D billowing smoke feel
    ctx.fillStyle = p.accentColor ?? '#78716C';
    ctx.globalAlpha = fadeIn * fadeOut * 0.36;
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.24, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.shape === 'spark') {
    const spd = Math.hypot(p.vx, p.vy);
    const ang = spd > 6 ? Math.atan2(p.vy, p.vx) : p.rot;
    const streakLen = Math.max(p.size, Math.min(20, p.size * 1.15 + spd * 0.048));
    ctx.rotate(ang);
    ctx.globalAlpha = clamp01(alpha * 1.1);
    ctx.globalCompositeOperation = 'lighter';

    const sg = ctx.createLinearGradient(-streakLen, 0, streakLen * 0.4, 0);
    sg.addColorStop(0, 'rgba(249, 115, 22, 0)');
    sg.addColorStop(0.65, p.color);
    sg.addColorStop(1, '#FFFBEB');
    ctx.strokeStyle = sg;
    ctx.lineWidth = Math.max(1.4, p.size * 0.38);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-streakLen, 0);
    ctx.lineTo(streakLen * 0.4, 0);
    ctx.stroke();
  } else if (p.shape === 'shockwave') {
    ctx.globalAlpha = alpha * 0.9;
    const ringW = Math.max(1.2, 6.5 * alpha);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = ringW;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.stroke();

    if (p.accentColor) {
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = p.accentColor;
      ctx.lineWidth = Math.max(0.8, ringW * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, p.size - ringW * 0.65), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (p.shape === 'debris') {
    ctx.globalAlpha = clamp01(alpha * 1.2);
    ctx.rotate(p.rot);
    const w = p.size;
    const h = p.width ?? p.size * 0.55;
    ctx.fillStyle = p.color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = p.accentColor ?? '#111111';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  } else if (p.shape === 'ring') {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.size + progress * 18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (p.shape === 'rect') {
    ctx.globalAlpha = alpha;
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
  } else if (p.shape === 'snow') {
    ctx.globalAlpha = alpha;
    ctx.rotate(p.rot);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-p.size, 0);
    ctx.lineTo(p.size, 0);
    ctx.moveTo(0, -p.size);
    ctx.lineTo(0, p.size);
    ctx.stroke();
  } else if (p.shape === 'star') {
    ctx.globalAlpha = alpha;
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size, -1, p.size * 2, 2);
    ctx.fillRect(-1, -p.size, 2, p.size * 2);
  } else if (p.shape === 'bolt') {
    ctx.globalAlpha = alpha;
    ctx.rotate(p.rot);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-p.size, -1);
    ctx.lineTo(0, 1.5);
    ctx.lineTo(p.size, -1);
    ctx.stroke();
  } else {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
