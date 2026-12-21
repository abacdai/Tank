import { useEffect, useRef } from 'react';
import type {
  ClientInputState,
  GameEvent,
  GameWorldState,
  LaserSegment,
  PowerUpType,
  TankColorId,
  TankSkinId,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import {
  CELL_SIZE,
  TANK_RADIUS,
  TANK_SPEED,
  stepWorld,
  traceLaserSegments,
} from '../shared/tankEngine.ts';
import { soundFx } from '../utils/soundFx.ts';
import {
  drawTankVehicle,
  drawThemedBullet,
  getSkinKillConfig,
  getSkinTrailConfig,
} from './tankSkinRenderer.ts';
import type { SnapshotBuffer } from '../net/snapshotBuffer.ts';
import type { TankPredictor } from '../net/prediction.ts';

export interface NetCanvasStats {
  interpDelayMs: number;
  bufferSize: number;
  predErrorPx: number;
  pingMs: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'rect' | 'ring' | 'star' | 'snow' | 'bolt';
  rot: number;
  vRot: number;
}

interface LaserTrail {
  segments: LaserSegment[];
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TankCanvasProps {
  mode: 'attract' | 'local' | 'remote';
  worldRef: React.MutableRefObject<GameWorldState | null>;
  eventQueueRef: React.MutableRefObject<GameEvent[]>;
  localInputsRef: React.MutableRefObject<Record<string, ClientInputState>>;
  paused?: boolean;
  onLocalWorldSync?: (world: GameWorldState) => void;
  focusTankId?: string | null;
  snapshotBufferRef?: React.MutableRefObject<SnapshotBuffer | null>;
  predictorRef?: React.MutableRefObject<TankPredictor | null>;
  currentSeqRef?: React.MutableRefObject<number>;
  netDebugStatsRef?: React.MutableRefObject<NetCanvasStats>;
}

const MAX_PARTICLES = 140;
const EMPTY_CANVAS_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

const POWERUP_LABELS: Record<PowerUpType, { full: string; color: string }> = {
  LASER: { full: 'Tia Laser!', color: '#D93829' },
  TRIPLE: { full: 'Đạn Chùm 3!', color: '#D97706' },
  MISSILE: { full: 'Tên Lửa Tầm Nhiệt!', color: '#2563EB' },
  GATLING: { full: 'Súng Máy!', color: '#374151' },
  SHIELD: { full: 'Khiên Bảo Vệ!', color: '#059669' },
  MINE: { full: 'Mìn Nổ!', color: '#B45309' },
  PHASE_BOMB: { full: 'Bom Xuyên Tường!', color: '#7C3AED' },
  SPEED: { full: 'Tăng Tốc!', color: '#0891B2' },
};

export function TankCanvas({
  mode,
  worldRef,
  eventQueueRef,
  localInputsRef,
  paused = false,
  onLocalWorldSync,
  focusTankId = null,
  snapshotBufferRef,
  predictorRef,
  currentSeqRef,
  netDebugStatsRef,
}: TankCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const lasersRef = useRef<LaserTrail[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const lastTreadPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const lastEngineAngleRef = useRef<{ id: string; angle: number } | null>(null);
  const skinTrailTimerRef = useRef<Record<string, number>>({});
  const shakeRef = useRef<number>(0);
  const hitstopRef = useRef<number>(0);
  const syncTimerRef = useRef<number>(0);
  const lastHudSignatureRef = useRef<string>('');
  const cameraPosRef = useRef<{ x: number; y: number } | null>(null);

  // Offscreen caches for static floor+treads and maze walls
  const floorCacheRef = useRef<HTMLCanvasElement | null>(null);
  const wallsCacheRef = useRef<HTMLCanvasElement | null>(null);
  const cachedMazeKeyRef = useRef<string>('');

  const propsRef = useRef({
    mode,
    paused,
    onLocalWorldSync,
    focusTankId,
    snapshotBufferRef,
    predictorRef,
    currentSeqRef,
    netDebugStatsRef,
  });
  propsRef.current = {
    mode,
    paused,
    onLocalWorldSync,
    focusTankId,
    snapshotBufferRef,
    predictorRef,
    currentSeqRef,
    netDebugStatsRef,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      const targetW = Math.max(1, Math.floor(w * dpr));
      const targetH = Math.max(1, Math.floor(h * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const rebuildStaticCaches = (world: GameWorldState) => {
      const { width, height, cellSize, walls, polygonBoundary } = world.maze;
      if (!floorCacheRef.current) {
        floorCacheRef.current = document.createElement('canvas');
      }
      if (!wallsCacheRef.current) {
        wallsCacheRef.current = document.createElement('canvas');
      }

      const floorCanvas = floorCacheRef.current;
      floorCanvas.width = width;
      floorCanvas.height = height;
      const fCtx = floorCanvas.getContext('2d');
      if (fCtx) {
        if (polygonBoundary && polygonBoundary.length >= 3) {
          fCtx.fillStyle = '#EAE5DA';
          fCtx.fillRect(0, 0, width, height);
          fCtx.save();
          fCtx.beginPath();
          fCtx.moveTo(polygonBoundary[0].x, polygonBoundary[0].y);
          for (let i = 1; i < polygonBoundary.length; i += 1) {
            fCtx.lineTo(polygonBoundary[i].x, polygonBoundary[i].y);
          }
          fCtx.closePath();
          fCtx.clip();
          fCtx.fillStyle = '#F7F4ED';
          fCtx.fillRect(0, 0, width, height);

          fCtx.strokeStyle = '#E8E3D7';
          fCtx.lineWidth = 1;
          fCtx.beginPath();
          const step = cellSize / 2;
          for (let gx = step; gx < width; gx += step) {
            fCtx.moveTo(gx, 0);
            fCtx.lineTo(gx, height);
          }
          for (let gy = step; gy < height; gy += step) {
            fCtx.moveTo(0, gy);
            fCtx.lineTo(width, gy);
          }
          fCtx.stroke();
          fCtx.restore();
        } else {
          fCtx.fillStyle = '#F7F4ED';
          fCtx.fillRect(0, 0, width, height);

          fCtx.strokeStyle = '#E8E3D7';
          fCtx.lineWidth = 1;
          fCtx.beginPath();
          const step = cellSize / 2;
          for (let gx = step; gx < width; gx += step) {
            fCtx.moveTo(gx, 0);
            fCtx.lineTo(gx, height);
          }
          for (let gy = step; gy < height; gy += step) {
            fCtx.moveTo(0, gy);
            fCtx.lineTo(width, gy);
          }
          fCtx.stroke();
        }
      }

      const wallsCanvas = wallsCacheRef.current;
      wallsCanvas.width = width + 6;
      wallsCanvas.height = height + 6;
      const wCtx = wallsCanvas.getContext('2d');
      if (wCtx) {
        wCtx.clearRect(0, 0, wallsCanvas.width, wallsCanvas.height);

        if (polygonBoundary && polygonBoundary.length >= 3) {
          wCtx.save();
          wCtx.lineJoin = 'round';
          wCtx.lineCap = 'round';
          wCtx.strokeStyle = 'rgba(28, 32, 38, 0.14)';
          wCtx.lineWidth = 9;
          wCtx.beginPath();
          wCtx.moveTo(polygonBoundary[0].x + 3, polygonBoundary[0].y + 4);
          for (let i = 1; i < polygonBoundary.length; i += 1) {
            wCtx.lineTo(polygonBoundary[i].x + 3, polygonBoundary[i].y + 4);
          }
          wCtx.closePath();
          wCtx.stroke();

          wCtx.strokeStyle = '#242830';
          wCtx.lineWidth = 7;
          wCtx.beginPath();
          wCtx.moveTo(polygonBoundary[0].x, polygonBoundary[0].y);
          for (let i = 1; i < polygonBoundary.length; i += 1) {
            wCtx.lineTo(polygonBoundary[i].x, polygonBoundary[i].y);
          }
          wCtx.closePath();
          wCtx.stroke();
          wCtx.restore();
        }

        wCtx.fillStyle = 'rgba(28, 32, 38, 0.13)';
        for (let i = 0; i < walls.length; i += 1) {
          const w = walls[i];
          wCtx.fillRect(w.x + 2, w.y + 3, w.w, w.h);
        }
        wCtx.fillStyle = '#242830';
        for (let i = 0; i < walls.length; i += 1) {
          const w = walls[i];
          wCtx.fillRect(w.x, w.y, w.w, w.h);
        }
      }
    };

    const pushParticle = (p: Particle) => {
      if (particlesRef.current.length >= MAX_PARTICLES) {
        particlesRef.current.shift();
      }
      particlesRef.current.push(p);
    };

    const spawnParticles = (ev: GameEvent) => {
      const palColor = ev.color ? TANK_PALETTES[ev.color].body : '#242830';
      if (ev.type === 'shot') {
        for (let i = 0; i < 5; i += 1) {
          const ang = (ev.angle ?? 0) + (Math.random() - 0.5) * 0.8;
          const spd = 45 + Math.random() * 85;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.2 + Math.random() * 0.1,
            maxLife: 0.3,
            size: 2.4 + Math.random() * 2.2,
            color: i < 3 ? '#F59E0B' : '#6B7280',
            shape: 'circle',
            rot: 0,
            vRot: 0,
          });
        }
      } else if (ev.type === 'bounce') {
        for (let i = 0; i < 4; i += 1) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 35 + Math.random() * 70;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.16 + Math.random() * 0.08,
            maxLife: 0.24,
            size: 1.8 + Math.random() * 1.4,
            color: '#F59E0B',
            shape: 'circle',
            rot: 0,
            vRot: 0,
          });
        }
      } else if (ev.type === 'explosion') {
        shakeRef.current = Math.min(14, shakeRef.current + 9);
        hitstopRef.current = 0.04;
        const killSkin = ev.killerSkinId ?? ev.skinId ?? 'classic';
        const kCfg = getSkinKillConfig(killSkin);

        pushParticle({
          x: ev.x,
          y: ev.y,
          vx: 0,
          vy: 0,
          life: 0.44,
          maxLife: 0.44,
          size: 11,
          color: kCfg.ringColor,
          shape: 'ring',
          rot: 0,
          vRot: 0,
        });
        pushParticle({
          x: ev.x,
          y: ev.y,
          vx: 0,
          vy: 0,
          life: 0.34,
          maxLife: 0.34,
          size: 6,
          color: kCfg.colors[0] ?? palColor,
          shape: 'ring',
          rot: 0,
          vRot: 0,
        });

        for (let i = 0; i < kCfg.count; i += 1) {
          const ang = (i / kCfg.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const spd = (0.35 + Math.random() * 0.78) * kCfg.speed;
          const isDebris = i < 6;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.45 + Math.random() * 0.42,
            maxLife: 0.87,
            size: isDebris ? 3.8 + Math.random() * 4 : 3.2 + Math.random() * 4.5,
            color: isDebris
              ? kCfg.debrisColor
              : kCfg.colors[i % kCfg.colors.length],
            shape: isDebris ? 'rect' : kCfg.shape,
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 12,
          });
        }

        if (kCfg.label) {
          calloutsRef.current.push({
            x: ev.x,
            y: ev.y - 16,
            text: kCfg.label,
            color: kCfg.ringColor,
            life: 1.05,
            maxLife: 1.05,
          });
        }
      } else if (ev.type === 'laser' && ev.segments) {
        shakeRef.current = Math.min(10, shakeRef.current + 4);
        lasersRef.current.push({
          segments: ev.segments,
          color: palColor,
          life: 0.4,
          maxLife: 0.4,
        });
      } else if (ev.type === 'pickup' && ev.powerUp) {
        const meta = POWERUP_LABELS[ev.powerUp];
        calloutsRef.current.push({
          x: ev.x,
          y: ev.y - 18,
          text: meta.full,
          color: meta.color,
          life: 1.2,
          maxLife: 1.2,
        });
      } else if (ev.type === 'capture') {
        const cColor = ev.color ? TANK_PALETTES[ev.color].body : '#D97706';
        for (let i = 0; i < 14; i += 1) {
          const ang = (i / 14) * Math.PI * 2;
          const spd = 70 + Math.random() * 75;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.45,
            maxLife: 0.45,
            size: 3.4,
            color: i % 2 === 0 ? cColor : '#FACC15',
            shape: 'star',
            rot: Math.random() * Math.PI,
            vRot: 6,
          });
        }
        if (ev.message) {
          calloutsRef.current.push({
            x: ev.x,
            y: ev.y - 20,
            text: ev.message,
            color: cColor,
            life: 1.35,
            maxLife: 1.35,
          });
        }
      } else if (ev.type === 'shield_break') {
        shakeRef.current = Math.min(10, shakeRef.current + 5);
        for (let i = 0; i < 10; i += 1) {
          const ang = (i / 10) * Math.PI * 2;
          const spd = 75 + Math.random() * 65;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.32,
            maxLife: 0.32,
            size: 3,
            color: '#10B981',
            shape: 'circle',
            rot: 0,
            vRot: 0,
          });
        }
      }
    };

    resizeCanvas();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resizeCanvas())
        : null;
    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resizeCanvas);

    const tick = (rafNow: number) => {
      rafId = requestAnimationFrame(tick);
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      void rafNow;

      const world = worldRef.current;
      const {
        mode: currMode,
        paused: isPaused,
        onLocalWorldSync: syncCb,
        focusTankId: focusId,
        snapshotBufferRef: snapBufRef,
        predictorRef: predRef,
        currentSeqRef: seqRefObj,
        netDebugStatsRef: debugStatsRef,
      } = propsRef.current;

      if (!world) return;

      let renderWorld: GameWorldState = world;

      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - dt);
      }

      if (!isPaused && (currMode === 'local' || currMode === 'attract')) {
        if (hitstopRef.current <= 0) {
          const events = stepWorld(world, localInputsRef.current, dt);
          if (events.length > 0) {
            eventQueueRef.current.push(...events);
          }
        }
      } else if (currMode === 'remote') {
        const snapBuf = snapBufRef?.current ?? null;
        const pred = predRef?.current ?? null;
        const sampled = snapBuf?.sample(now);
        renderWorld = sampled ?? {
          ...world,
          tanks: world.tanks.map((t) => ({ ...t })),
          bullets: world.bullets.map((b) => ({ ...b })),
          powerUps: world.powerUps.map((p) => ({ ...p })),
          controlZone: world.controlZone ? { ...world.controlZone } : undefined,
          flags: world.flags ? world.flags.map((f) => ({ ...f })) : undefined,
          teamScores: world.teamScores ? { ...world.teamScores } : undefined,
        };

        if (pred) {
          const myInp =
            (focusId ? localInputsRef.current[focusId] : undefined) ??
            localInputsRef.current.p1 ??
            EMPTY_CANVAS_INPUT;
          pred.step(
            dt,
            myInp,
            seqRefObj?.current ?? 0,
            renderWorld.maze,
            !isPaused && renderWorld.phase === 'PLAYING'
          );

          if (focusId) {
            const selfIdx = renderWorld.tanks.findIndex((t) => t.id === focusId);
            if (selfIdx !== -1) {
              const renderedSelf = pred.getRenderTank(renderWorld.tanks[selfIdx]);
              renderWorld.tanks[selfIdx] = renderedSelf;
              if (renderWorld.flags) {
                for (let fi = 0; fi < renderWorld.flags.length; fi += 1) {
                  if (renderWorld.flags[fi].carrierId === focusId && renderedSelf.alive) {
                    renderWorld.flags[fi].x = renderedSelf.x;
                    renderWorld.flags[fi].y = renderedSelf.y;
                  }
                }
              }
            }
          }
        }

        if (debugStatsRef?.current) {
          const snapStats = snapBuf?.getStats();
          const predStats = pred?.getStats();
          if (snapStats) {
            debugStatsRef.current.interpDelayMs = snapStats.interpDelayMs;
            debugStatsRef.current.bufferSize = snapStats.bufferSize;
          }
          if (predStats) {
            debugStatsRef.current.predErrorPx = predStats.lastErrorPx;
          }
        }
      }

      const mazeKey = `${renderWorld.roundNumber}_${renderWorld.gameMode}_${renderWorld.maze.width}_${renderWorld.maze.height}_${renderWorld.maze.walls.length}_${renderWorld.maze.polygonBoundary?.length ?? 0}`;
      if (cachedMazeKeyRef.current !== mazeKey) {
        cachedMazeKeyRef.current = mazeKey;
        lastTreadPosRef.current = {};
        skinTrailTimerRef.current = {};
        cameraPosRef.current = null;
        rebuildStaticCaches(renderWorld);
      }

      if (eventQueueRef.current.length > 0) {
        const batch = eventQueueRef.current.splice(0, eventQueueRef.current.length);
        if (currMode !== 'attract') {
          soundFx.triggerEvents(batch);
        }
        for (let i = 0; i < batch.length; i += 1) {
          spawnParticles(batch[i]);
        }
      }

      if (currMode === 'local' && syncCb) {
        syncTimerRef.current += dt;
        const teamSig = renderWorld.teamScores ? `${renderWorld.teamScores.red}:${renderWorld.teamScores.blue}` : '';
        const sig = `${renderWorld.phase}|${renderWorld.roundNumber}|${renderWorld.gameMode}|${teamSig}|${renderWorld.tanks
          .map((t) => `${t.score}:${t.alive ? 1 : 0}:${t.activePowerUp ?? ''}:${t.powerUpAmmo}:${t.hasShield ? 1 : 0}`)
          .join(',')}`;
        if (sig !== lastHudSignatureRef.current || syncTimerRef.current >= 0.25) {
          lastHudSignatureRef.current = sig;
          syncTimerRef.current = 0;
          syncCb({ ...renderWorld, tanks: renderWorld.tanks.map((t) => ({ ...t })) });
        }
      }

      const timeSec = now * 0.001;

      // Update themed engine audio only for focused/primary player in active gameplay
      if (currMode !== 'attract' && !isPaused && renderWorld.phase === 'PLAYING') {
        const engineTank =
          (focusId ? renderWorld.tanks.find((t) => t.id === focusId) : renderWorld.tanks[0]) ?? null;
        if (engineTank && engineTank.alive) {
          const linearRatio = Math.hypot(engineTank.vx, engineTank.vy) / TANK_SPEED;
          let turnRatio = 0;
          const prevEng = lastEngineAngleRef.current;
          if (prevEng && prevEng.id === engineTank.id && dt > 0.0001) {
            let delta = Math.abs(engineTank.angle - prevEng.angle) % (Math.PI * 2);
            if (delta > Math.PI) delta = Math.PI * 2 - delta;
            turnRatio = Math.min(0.65, (delta / dt) / 3.8);
          }
          lastEngineAngleRef.current = { id: engineTank.id, angle: engineTank.angle };
          soundFx.updateEngine(true, Math.min(1, Math.max(linearRatio, turnRatio)), engineTank.skinId ?? 'classic');
        } else {
          lastEngineAngleRef.current = null;
          soundFx.updateEngine(false, 0);
        }
      } else {
        lastEngineAngleRef.current = null;
        soundFx.updateEngine(false, 0);
      }

      // Stamp floor marks directly onto offscreen floor canvas + emit lightweight skin cosmetic trails
      const fCtx = floorCacheRef.current?.getContext('2d');
      for (let i = 0; i < renderWorld.tanks.length; i += 1) {
        const t = renderWorld.tanks[i];
        if (!t.alive) continue;
        const skin = t.skinId ?? 'classic';
        const trailCfg = getSkinTrailConfig(skin);
        const moving = t.vx * t.vx + t.vy * t.vy > 180;

        if (fCtx && trailCfg.floorMark !== 'none' && moving) {
          const prev = lastTreadPosRef.current[t.id];
          if (!prev || (t.x - prev.x) ** 2 + (t.y - prev.y) ** 2 > 130) {
            lastTreadPosRef.current[t.id] = { x: t.x, y: t.y };
            fCtx.save();
            fCtx.translate(t.x, t.y);
            fCtx.rotate(t.angle);
            if (trailCfg.floorMark === 'snow') {
              fCtx.fillStyle = trailCfg.floorColor;
              fCtx.fillRect(-4, -11, 7, 3.5);
              fCtx.fillRect(-4, 7.5, 7, 3.5);
            } else if (trailCfg.floorMark === 'web') {
              fCtx.strokeStyle = trailCfg.floorColor;
              fCtx.lineWidth = 1.2;
              fCtx.beginPath();
              fCtx.moveTo(-4, -9);
              fCtx.lineTo(2, 9);
              fCtx.stroke();
            } else if (trailCfg.floorMark === 'rainbow') {
              const rainbow = ['#EF4444', '#FACC15', '#22C55E', '#3B82F6'];
              fCtx.fillStyle = rainbow[Math.floor(timeSec * 8) % rainbow.length];
              fCtx.globalAlpha = 0.22;
              fCtx.fillRect(-4, -10.5, 6, 3);
              fCtx.fillRect(-4, 7.5, 6, 3);
            } else if (trailCfg.floorMark === 'electric') {
              fCtx.fillStyle = trailCfg.floorColor;
              fCtx.fillRect(-4, -10.5, 6, 2.2);
              fCtx.fillRect(-4, 8.3, 6, 2.2);
            } else if (trailCfg.floorMark === 'tire') {
              fCtx.fillStyle = trailCfg.floorColor;
              fCtx.fillRect(-3, -11.5, 6, 2.5);
              fCtx.fillRect(-3, 9, 6, 2.5);
            } else {
              fCtx.fillStyle = trailCfg.floorColor;
              fCtx.fillRect(-3, -12, 6, 3.2);
              fCtx.fillRect(-3, 8.8, 6, 3.2);
            }
            fCtx.restore();
          }
        }

        // Cosmetic skin trail particles (strictly visual, throttled)
        if (skin !== 'classic') {
          const nextEmit = (skinTrailTimerRef.current[t.id] ?? 0) - dt;
          if (nextEmit <= 0 && (moving || trailCfg.emitWhileIdle)) {
            skinTrailTimerRef.current[t.id] = trailCfg.interval;
            const backX = t.x - Math.cos(t.angle) * 15;
            const backY = t.y - Math.sin(t.angle) * 15;
            const chosenColor =
              trailCfg.colors[Math.floor(Math.random() * trailCfg.colors.length)];

            if (trailCfg.particleShape === 'ring') {
              pushParticle({
                x: t.x,
                y: t.y,
                vx: 0,
                vy: 0,
                life: trailCfg.life,
                maxLife: trailCfg.life,
                size: trailCfg.size,
                color: chosenColor,
                shape: 'ring',
                rot: 0,
                vRot: 0,
              });
            } else if (trailCfg.particleShape === 'snow') {
              pushParticle({
                x: t.x + (Math.random() - 0.5) * 22,
                y: t.y + (Math.random() - 0.5) * 22,
                vx: -t.vx * 0.12 + (Math.random() - 0.5) * 16,
                vy: -t.vy * 0.12 + 12 + Math.random() * 10,
                life: trailCfg.life,
                maxLife: trailCfg.life,
                size: trailCfg.size,
                color: chosenColor,
                shape: 'snow',
                rot: Math.random() * Math.PI,
                vRot: (Math.random() - 0.5) * 4,
              });
            } else {
              const perpX = -Math.sin(t.angle) * ((Math.random() - 0.5) * 12);
              const perpY = Math.cos(t.angle) * ((Math.random() - 0.5) * 12);
              pushParticle({
                x: backX + perpX,
                y: backY + perpY,
                vx:
                  -Math.cos(t.angle) * trailCfg.speed +
                  (Math.random() - 0.5) * 16,
                vy:
                  -Math.sin(t.angle) * trailCfg.speed +
                  (Math.random() - 0.5) * 16,
                life: trailCfg.life,
                maxLife: trailCfg.life,
                size: trailCfg.size,
                color: chosenColor,
                shape: trailCfg.particleShape,
                rot: t.angle + (Math.random() - 0.5) * 1.2,
                vRot: (Math.random() - 0.5) * 6,
              });
            }
          } else {
            skinTrailTimerRef.current[t.id] = nextEmit;
          }
        }
      }

      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.life -= dt;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.rot += p.vRot * dt;
      }

      for (let i = lasersRef.current.length - 1; i >= 0; i -= 1) {
        lasersRef.current[i].life -= dt;
        if (lasersRef.current[i].life <= 0) lasersRef.current.splice(i, 1);
      }

      for (let i = calloutsRef.current.length - 1; i >= 0; i -= 1) {
        const c = calloutsRef.current[i];
        c.life -= dt;
        c.y -= 24 * dt;
        if (c.life <= 0) calloutsRef.current.splice(i, 1);
      }

      if (shakeRef.current > 0.1) {
        shakeRef.current *= Math.pow(0.015, dt);
      } else {
        shakeRef.current = 0;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const viewW = canvas.width / dpr;
      const viewH = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#EAE5DA';
      ctx.fillRect(0, 0, viewW, viewH);

      const compactView = viewW < 720 || viewH < 460;
      const topPad = currMode === 'attract' ? 16 : compactView ? 42 : 60;
      const sidePad = compactView ? 8 : 20;
      const bottomPad = compactView ? 8 : 20;
      const availW = Math.max(200, viewW - sidePad * 2);
      const availH = Math.max(180, viewH - topPad - bottomPad);

      const fullFitScale = Math.min(availW / renderWorld.maze.width, availH / renderWorld.maze.height);
      const useFollowCamera = currMode === 'remote' && renderWorld.tanks.length > 4;

      let scale = fullFitScale;
      let offsetX: number;
      let offsetY: number;

      if (useFollowCamera) {
        const ref4pWidth = 12 * CELL_SIZE;
        const ref4pHeight = 8 * CELL_SIZE;
        const ref4pScale = Math.min(availW / ref4pWidth, availH / ref4pHeight);
        scale = Math.max(fullFitScale, ref4pScale);

        const focusTank =
          (focusId ? renderWorld.tanks.find((t) => t.id === focusId) : null) ??
          renderWorld.tanks.find((t) => t.alive) ??
          renderWorld.tanks[0] ??
          null;

        const fallbackX = renderWorld.maze.width / 2;
        const fallbackY = renderWorld.maze.height / 2;

        let targetX = cameraPosRef.current?.x ?? fallbackX;
        let targetY = cameraPosRef.current?.y ?? fallbackY;

        if (focusTank && (focusTank.alive || cameraPosRef.current === null)) {
          targetX = focusTank.x;
          targetY = focusTank.y;
        }

        const halfVisW = availW / (2 * scale);
        const halfVisH = availH / (2 * scale);
        const edgePad = 24;

        if (renderWorld.maze.width * scale <= availW) {
          targetX = renderWorld.maze.width / 2;
        } else {
          const minX = halfVisW - edgePad;
          const maxX = renderWorld.maze.width - halfVisW + edgePad;
          targetX = minX <= maxX ? Math.max(minX, Math.min(maxX, targetX)) : renderWorld.maze.width / 2;
        }

        if (renderWorld.maze.height * scale <= availH) {
          targetY = renderWorld.maze.height / 2;
        } else {
          const minY = halfVisH - edgePad;
          const maxY = renderWorld.maze.height - halfVisH + edgePad;
          targetY = minY <= maxY ? Math.max(minY, Math.min(maxY, targetY)) : renderWorld.maze.height / 2;
        }

        if (!cameraPosRef.current) {
          cameraPosRef.current = { x: targetX, y: targetY };
        } else {
          const followFactor = 1 - Math.exp(-14 * dt);
          cameraPosRef.current.x += (targetX - cameraPosRef.current.x) * followFactor;
          cameraPosRef.current.y += (targetY - cameraPosRef.current.y) * followFactor;
        }

        offsetX = viewW / 2 - cameraPosRef.current.x * scale;
        offsetY = topPad + availH / 2 - cameraPosRef.current.y * scale;
      } else {
        cameraPosRef.current = null;
        const arenaW = renderWorld.maze.width * scale;
        const arenaH = renderWorld.maze.height * scale;
        offsetX = (viewW - arenaW) / 2 + (currMode === 'attract' ? viewW * 0.12 : 0);
        offsetY = topPad + (availH - arenaH) / 2;
      }

      const shakeX = shakeRef.current > 0 ? (Math.random() - 0.5) * shakeRef.current : 0;
      const shakeY = shakeRef.current > 0 ? (Math.random() - 0.5) * shakeRef.current : 0;

      ctx.translate(offsetX + shakeX, offsetY + shakeY);
      ctx.scale(scale, scale);

      if (!renderWorld.maze.polygonBoundary) {
        ctx.fillStyle = 'rgba(28, 32, 38, 0.1)';
        ctx.fillRect(6, 8, renderWorld.maze.width, renderWorld.maze.height);
      }

      if (floorCacheRef.current) {
        ctx.drawImage(floorCacheRef.current, 0, 0);
      }

      // Draw Control Zone (Chiếm Điểm) on the arena floor
      if (renderWorld.controlZone) {
        const cz = renderWorld.controlZone;
        const ownerHex = cz.ownerColor ? TANK_PALETTES[cz.ownerColor].body : '#64748B';
        const capHex = cz.capturingColor ? TANK_PALETTES[cz.capturingColor].body : ownerHex;

        ctx.save();
        ctx.translate(cz.x, cz.y);

        ctx.fillStyle = cz.ownerColor ? `${ownerHex}22` : 'rgba(100, 116, 139, 0.12)';
        ctx.beginPath();
        ctx.arc(0, 0, cz.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = cz.contested ? '#D97706' : ownerHex;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, cz.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (cz.progress > 0.02) {
          ctx.strokeStyle = capHex;
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, cz.radius - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cz.progress);
          ctx.stroke();
        }

        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = cz.contested ? '#D97706' : ownerHex;
        ctx.fillText(
          cz.contested ? 'TRANH CHẤP!' : cz.ownerId ? 'ĐANG GIỮ ĐIỂM' : 'CHIẾM ĐIỂM',
          0,
          4
        );
        ctx.restore();
      }

      // Draw CTF Home Base Pads under walls/tanks
      if (renderWorld.flags) {
        for (const flag of renderWorld.flags) {
          const teamHex = flag.team === 'red' ? '#D93829' : '#2563EB';
          ctx.save();
          ctx.translate(flag.homeX, flag.homeY);
          ctx.fillStyle = `${teamHex}1F`;
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = teamHex;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = 0; i < renderWorld.powerUps.length; i += 1) {
        const pu = renderWorld.powerUps[i];
        const meta = POWERUP_LABELS[pu.type];
        const bob = Math.sin(pu.bobPhase) * 2;
        ctx.save();
        ctx.translate(pu.x, pu.y + bob);

        ctx.fillStyle = 'rgba(28, 32, 38, 0.16)';
        ctx.beginPath();
        ctx.roundRect(-15, -13, 32, 32, 6);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-16, -16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(28, 32, 38, 0.22)';
        ctx.fillRect(-12.5, -12.5, 2.2, 2.2);
        ctx.fillRect(10.3, -12.5, 2.2, 2.2);
        ctx.fillRect(-12.5, 10.3, 2.2, 2.2);
        ctx.fillRect(10.3, 10.3, 2.2, 2.2);

        ctx.save();
        ctx.scale(1.2, 1.2);
        drawPowerUpCanvasIcon(ctx, pu.type, meta.color);
        ctx.restore();
        ctx.restore();
      }

      if (wallsCacheRef.current) {
        ctx.drawImage(wallsCacheRef.current, 0, 0);
      }

      // Live bouncing aim sightline for tanks carrying LASER
      if (mode !== 'attract' && renderWorld.phase === 'PLAYING') {
        for (let i = 0; i < renderWorld.tanks.length; i += 1) {
          const tank = renderWorld.tanks[i];
          if (!tank.alive || tank.activePowerUp !== 'LASER') continue;
          const shouldShowGuide =
            mode === 'remote' ? tank.id === focusTankId : !tank.isBot;
          if (!shouldShowGuide) continue;

          const previewSegs = traceLaserSegments(tank, renderWorld.maze);
          if (previewSegs.length === 0) continue;

          const guideColor = TANK_PALETTES[tank.color].body;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          for (let j = 0; j < previewSegs.length; j += 1) {
            const seg = previewSegs[j];
            ctx.moveTo(seg.x1, seg.y1);
            ctx.lineTo(seg.x2, seg.y2);
          }

          // Soft halo for readability against parchment floor
          ctx.strokeStyle = guideColor;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 4.5;
          ctx.stroke();

          // Animated dashed laser line
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -timeSec * 48;
          ctx.strokeStyle = guideColor;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.9;
          ctx.stroke();
          ctx.setLineDash([]);

          // Bounce points and final endpoint marker
          for (let j = 0; j < previewSegs.length; j += 1) {
            const seg = previewSegs[j];
            const isEnd = j === previewSegs.length - 1;
            ctx.globalAlpha = isEnd ? 0.9 : 0.6;
            ctx.fillStyle = isEnd ? '#FFFFFF' : guideColor;
            ctx.beginPath();
            ctx.arc(seg.x2, seg.y2, isEnd ? 3.5 : 2.6, 0, Math.PI * 2);
            ctx.fill();
            if (isEnd) {
              ctx.strokeStyle = guideColor;
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      for (let i = 0; i < lasersRef.current.length; i += 1) {
        const laser = lasersRef.current[i];
        const alpha = laser.life / laser.maxLife;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let j = 0; j < laser.segments.length; j += 1) {
          const seg = laser.segments[j];
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
        }
        ctx.strokeStyle = laser.color;
        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = 9 * alpha;
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3 * alpha;
        ctx.stroke();
        ctx.restore();
      }

      const ownerSkinMap = new Map<string, TankSkinId>();
      for (let i = 0; i < renderWorld.tanks.length; i += 1) {
        const tk = renderWorld.tanks[i];
        ownerSkinMap.set(tk.id, tk.skinId ?? 'classic');
      }

      for (let i = 0; i < renderWorld.bullets.length; i += 1) {
        const b = renderWorld.bullets[i];
        const ownerSkin = ownerSkinMap.get(b.ownerId) ?? 'classic';
        drawThemedBullet(ctx, b, ownerSkin, timeSec);
      }

      for (let i = 0; i < particlesRef.current.length; i += 1) {
        const p = particlesRef.current[i];
        const alpha = clamp01(p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        if (p.shape === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.size + (1 - alpha) * 18, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'rect') {
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else if (p.shape === 'snow') {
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
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -1, p.size * 2, 2);
          ctx.fillRect(-1, -p.size, 2, p.size * 2);
        } else if (p.shape === 'bolt') {
          ctx.rotate(p.rot);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-p.size, -1);
          ctx.lineTo(0, 1.5);
          ctx.lineTo(p.size, -1);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = 0; i < renderWorld.tanks.length; i += 1) {
        const tank = renderWorld.tanks[i];
        if (!tank.alive) continue;
        const pal = TANK_PALETTES[tank.color as TankColorId];
        const isSelf = focusId && tank.id === focusId;

        ctx.save();
        ctx.translate(tank.x, tank.y);

        if (tank.team && (renderWorld.gameMode === 'ctf' || renderWorld.gameMode === 'tdm')) {
          ctx.strokeStyle = tank.team === 'red' ? '#D93829' : '#2563EB';
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (isSelf) {
          ctx.strokeStyle = pal.body;
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (tank.hasShield) {
          ctx.strokeStyle = '#10B981';
          ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        if ((tank.speedTimer ?? 0) > 0) {
          const pulse = 0.55 + Math.sin(timeSec * 16) * 0.2;
          ctx.save();
          ctx.strokeStyle = '#06B6D4';
          ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -timeSec * 40;
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + (tank.hasShield ? 10 : 7), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.rotate(tank.angle);
        if ((tank.speedTimer ?? 0) > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.85)';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          const streakShift = (timeSec * 40) % 10;
          ctx.beginPath();
          ctx.moveTo(-TANK_RADIUS - 2, -6);
          ctx.lineTo(-TANK_RADIUS - 10 - streakShift * 0.6, -6);
          ctx.moveTo(-TANK_RADIUS - 3, 0);
          ctx.lineTo(-TANK_RADIUS - 13 - streakShift * 0.7, 0);
          ctx.moveTo(-TANK_RADIUS - 2, 6);
          ctx.lineTo(-TANK_RADIUS - 10 - streakShift * 0.6, 6);
          ctx.stroke();
          ctx.restore();
        }
        drawTankVehicle(ctx, tank.skinId ?? 'classic', pal, tank.recoil, tank.activePowerUp, timeSec);
        ctx.restore();

        if (currMode !== 'attract') {
          ctx.save();
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(247, 244, 237, 0.82)';
          const tw = ctx.measureText(tank.name).width;
          ctx.fillRect(tank.x - tw / 2 - 4, tank.y - 31, tw + 8, 13);
          ctx.fillStyle = '#1C2026';
          ctx.fillText(tank.name, tank.x, tank.y - 21);
          ctx.restore();
        }
      }

      // Draw CTF Flags (either at base, dropped on map, or carried by a tank)
      if (renderWorld.flags) {
        for (const flag of renderWorld.flags) {
          const teamHex = flag.team === 'red' ? '#D93829' : '#2563EB';
          const fx = flag.carrierId ? flag.x + 12 : flag.x;
          const fy = flag.carrierId ? flag.y - 12 : flag.y;
          ctx.save();
          ctx.translate(fx, fy);

          ctx.fillStyle = 'rgba(28, 32, 38, 0.2)';
          ctx.beginPath();
          ctx.ellipse(0, 6, 7, 3, 0, 0, Math.PI * 2);
          ctx.fill();

          // Flagpole
          ctx.strokeStyle = '#1C2026';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.lineTo(0, -15);
          ctx.stroke();

          // Waving pennant
          const wave = Math.sin(timeSec * 8 + (flag.team === 'red' ? 0 : 2)) * 2;
          ctx.fillStyle = teamHex;
          ctx.strokeStyle = '#1C2026';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -15);
          ctx.lineTo(15, -10 + wave);
          ctx.lineTo(0, -4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = 0; i < calloutsRef.current.length; i += 1) {
        const c = calloutsRef.current[i];
        const alpha = clamp01(c.life / 0.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      soundFx.stopEngine();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [worldRef, eventQueueRef, localInputsRef]);

  return (
    <canvas
      ref={canvasRef}
      className="block h-full w-full touch-none select-none"
      aria-label="Sân đấu xe tăng Mr Thank"
    />
  );
}

function drawPowerUpCanvasIcon(
  ctx: CanvasRenderingContext2D,
  type: PowerUpType,
  color: string
): void {
  ctx.save();
  if (type === 'LASER') {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.lineTo(1, 0);
    ctx.lineTo(7, -6);
    ctx.stroke();

    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.lineTo(1, 0);
    ctx.lineTo(7, -6);
    ctx.stroke();

    ctx.fillStyle = '#1C2026';
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-4, 8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7, -6);
    ctx.lineTo(8.5, -2.5);
    ctx.moveTo(7, -6);
    ctx.lineTo(3.5, -7.5);
    ctx.stroke();
  } else if (type === 'TRIPLE') {
    ctx.strokeStyle = 'rgba(28, 32, 38, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.lineTo(-2, -6);
    ctx.moveTo(-7, 5);
    ctx.lineTo(4, -2);
    ctx.moveTo(-7, 5);
    ctx.lineTo(6, 5);
    ctx.stroke();

    const dots = [
      { x: -1.5, y: -6.5 },
      { x: 4.5, y: -2 },
      { x: 6.5, y: 5 },
    ];
    for (const d of dots) {
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1C2026';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (type === 'MISSILE') {
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-11, -2.2);
    ctx.lineTo(-11, 2.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1C2026';
    ctx.beginPath();
    ctx.moveTo(-7, -2.5);
    ctx.lineTo(-9, -5.5);
    ctx.lineTo(-4.5, -2.5);
    ctx.moveTo(-7, 2.5);
    ctx.lineTo(-9, 5.5);
    ctx.lineTo(-4.5, 2.5);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-7, -2.8, 10, 5.6, 1.5);
    ctx.fill();

    ctx.fillStyle = '#D93829';
    ctx.beginPath();
    ctx.moveTo(3, -2.8);
    ctx.lineTo(8.5, 0);
    ctx.lineTo(3, 2.8);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'GATLING') {
    ctx.fillStyle = '#1C2026';
    ctx.fillRect(-8, -4.5, 8, 2.2);
    ctx.fillRect(-8, -1.1, 9, 2.2);
    ctx.fillRect(-8, 2.3, 8, 2.2);
    ctx.fillStyle = color;
    ctx.fillRect(-9, -5.2, 3, 10.4);

    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(2.5, -4.3, 4.2, 2, 1);
    ctx.roundRect(4.5, -1, 4.2, 2, 1);
    ctx.roundRect(2.5, 2.3, 4.2, 2, 1);
    ctx.fill();
  } else if (type === 'SHIELD') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#065F46';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(7, -5);
    ctx.lineTo(7, 0.5);
    ctx.quadraticCurveTo(7, 6, 0, 8.5);
    ctx.quadraticCurveTo(-7, 6, -7, 0.5);
    ctx.lineTo(-7, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.2, 0.2);
    ctx.lineTo(-0.7, 2.8);
    ctx.lineTo(3.6, -2.4);
    ctx.stroke();
  } else if (type === 'MINE') {
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#374151';
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'PHASE_BOMB') {
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E0E7FF';
    ctx.beginPath();
    ctx.arc(-1.6, -1.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'SPEED') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1C2026';
    ctx.lineWidth = 1.3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(1.5, -8.5);
    ctx.lineTo(-5.5, 1);
    ctx.lineTo(-0.5, 1);
    ctx.lineTo(-2, 8.5);
    ctx.lineTo(5.8, -1.2);
    ctx.lineTo(0.8, -1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
