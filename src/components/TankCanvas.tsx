import { useEffect, useRef } from 'react';
import type {
  ClientInputState,
  GameEvent,
  GameWorldState,
  LaserSegment,
  MazeThemeId,
  PowerUpType,
  TankColorId,
  TankSkinId,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import {
  CELL_SIZE,
  TANK_RADIUS,
  TANK_SPEED,
  getOrganicZonePoints,
  getTerrainZoneAt,
  stepWorld,
  traceLaserSegments,
} from '../shared/tankEngine.ts';
import type { OrganicPoint } from '../shared/tankEngine.ts';
import { soundFx } from '../utils/soundFx.ts';
import {
  drawTankVehicle,
  drawThemedBullet,
  getSkinKillConfig,
  getSkinTrailConfig,
} from './tankSkinRenderer.ts';
import { drawCutBarrelStub, drawRoyalCrown, drawSmilingPoop, drawThroneDais } from './tributeArt.ts';
import type { SnapshotBuffer } from '../net/snapshotBuffer.ts';
import type { TankPredictor } from '../net/prediction.ts';
import { computeMultiplayerTouchLayout } from './touchLayout.ts';
import {
  renderBurningCraterGlow,
  renderParticle,
  spawnBounceVfx,
  spawnExplosionVfx,
  spawnLaserScorchVfx,
  spawnMuzzleFlashVfx,
  spawnShieldHitVfx,
  updateAndEmitBurningSites,
} from './explosionVfx.ts';
import type { BurningSite, Particle } from './explosionVfx.ts';

export interface NetCanvasStats {
  interpDelayMs: number;
  bufferSize: number;
  predErrorPx: number;
  pingMs: number;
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
  touchPlayerCount?: number;
}

const MAX_PARTICLES = 420;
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
  EMP: { full: 'Xung EMP!', color: '#00E5FF' },
  TELEPORT: { full: 'Dịch Chuyển!', color: '#D946EF' },
  OVERDRIVE: { full: 'Quá Tải Cyber!', color: '#FACC15' },
};

const MAZE_THEME_STYLE: Record<
  MazeThemeId,
  {
    backdrop: string;
    floor: string;
    grid: string;
    wall: string;
    banner?: string;
    accent?: string;
  }
> = {
  classic: {
    backdrop: '#EAE5DA',
    floor: '#F7F4ED',
    grid: '#E8E3D7',
    wall: '#242830',
  },
  desert: {
    backdrop: '#DFCCA4',
    floor: '#F2E0B6',
    grid: '#E5CFA0',
    wall: '#8B5A2B',
    banner: 'Sa mạc · Cát lún hút xe & bão cát',
    accent: '#B45309',
  },
  swamp: {
    backdrop: '#B7C4A4',
    floor: '#CED9BC',
    grid: '#B3C29B',
    wall: '#344731',
    banner: 'Đầm lầy · Bụi cây ẩn nấp & sương nước',
    accent: '#15803D',
  },
  ice: {
    backdrop: '#C6E0F2',
    floor: '#D8EEFB',
    grid: 'rgba(125, 211, 252, 0.38)',
    wall: '#2D6C94',
    banner: 'Băng tuyết · Toàn bản đồ trơn trượt & tuyết rơi',
    accent: '#0284C7',
  },
  factory: {
    backdrop: '#CBD2DA',
    floor: '#E1E6EC',
    grid: '#C5CDD7',
    wall: '#2C3540',
    banner: 'Trạm năng lượng · Đạn x2 & thảm tăng tốc',
    accent: '#0891B2',
  },
  cyberpunk: {
    backdrop: '#090D18',
    floor: '#12182B',
    grid: 'rgba(34, 211, 238, 0.14)',
    wall: '#0F172A',
    banner: 'Cyberpunk · Hộp mini độc quyền & mưa neon',
    accent: '#22D3EE',
  },
  volcano: {
    backdrop: '#21100C',
    floor: '#331B16',
    grid: 'rgba(249, 115, 22, 0.12)',
    wall: '#1C1110',
    banner: 'Núi lửa · Dung nham làm chậm & nung nóng đạn',
    accent: '#F97316',
  },
  the_night: {
    backdrop: '#020306',
    floor: '#10131C',
    grid: 'rgba(148, 163, 184, 0.08)',
    wall: '#07080D',
    banner: 'THE NIGHT · Hắc diện thạch (0.1% hiếm)',
    accent: '#E2E8F0',
  },
  canyon: {
    backdrop: '#C46A42',
    floor: '#E79A6D',
    grid: 'rgba(124, 45, 18, 0.13)',
    wall: '#7C2D12',
    banner: 'Hẻm núi gió · Luồng gió đẩy xe & tăng tốc đạn',
    accent: '#C2410C',
  },
  throne: {
    backdrop: '#2C1810',
    floor: '#F5EDE0',
    grid: 'rgba(217, 119, 6, 0.16)',
    wall: '#451A03',
    banner: 'CÂN HẾT · Ngai vàng trên cao (Đạn bật ngược)',
    accent: '#D97706',
  },
  tribute: {
    backdrop: '#2C1810',
    floor: '#F7EFE2',
    grid: 'rgba(217, 119, 6, 0.14)',
    wall: '#451A03',
    banner: 'Tri Ân · Vua bắn tên lửa Shit đuổi',
    accent: '#F59E0B',
  },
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
  touchPlayerCount = 0,
}: TankCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const burningSitesRef = useRef<BurningSite[]>([]);
  const lasersRef = useRef<LaserTrail[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const lastTreadPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const lastEngineAngleRef = useRef<{ id: string; angle: number } | null>(null);
  const skinTrailTimerRef = useRef<Record<string, number>>({});
  const terrainTrailTimerRef = useRef<Record<string, number>>({});
  const stuckAlertedRef = useRef<Record<string, boolean>>({});
  const biomeBannerRef = useRef<{ text: string; color: string; life: number } | null>(null);
  const shakeRef = useRef<number>(0);
  const hitstopRef = useRef<number>(0);
  const syncTimerRef = useRef<number>(0);
  const lastHudSignatureRef = useRef<string>('');
  const cameraPosRef = useRef<{ x: number; y: number } | null>(null);

  // Offscreen caches for static floor+treads, maze walls, and dark-map vision mask
  const floorCacheRef = useRef<HTMLCanvasElement | null>(null);
  const wallsCacheRef = useRef<HTMLCanvasElement | null>(null);
  const fogCacheRef = useRef<HTMLCanvasElement | null>(null);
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
    touchPlayerCount,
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
    touchPlayerCount,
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
      const { width, height, cellSize, walls, polygonBoundary, theme = 'classic', zones } = world.maze;
      const palette = MAZE_THEME_STYLE[theme] ?? MAZE_THEME_STYLE.classic;

      if (!floorCacheRef.current) {
        floorCacheRef.current = document.createElement('canvas');
      }
      if (!wallsCacheRef.current) {
        wallsCacheRef.current = document.createElement('canvas');
      }

      const drawFloorDecor = (fCtx: CanvasRenderingContext2D) => {
        fCtx.fillStyle = palette.floor;
        fCtx.fillRect(0, 0, width, height);

        fCtx.strokeStyle = palette.grid;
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

        // Subtle desert sand ripples, warm sunlit sheen & scattered cacti / ruin stones
        if (theme === 'desert') {
          const sunGrad = fCtx.createLinearGradient(0, 0, width, height);
          sunGrad.addColorStop(0, 'rgba(255, 241, 198, 0.34)');
          sunGrad.addColorStop(0.55, 'rgba(245, 208, 130, 0.06)');
          sunGrad.addColorStop(1, 'rgba(180, 108, 42, 0.14)');
          fCtx.fillStyle = sunGrad;
          fCtx.fillRect(0, 0, width, height);

          fCtx.strokeStyle = 'rgba(180, 128, 60, 0.16)';
          fCtx.lineWidth = 2;
          for (let y = 30; y < height; y += 72) {
            fCtx.beginPath();
            fCtx.moveTo(0, y);
            for (let x = 0; x <= width; x += 60) {
              fCtx.quadraticCurveTo(x + 30, y + (x % 120 === 0 ? -7 : 7), x + 60, y);
            }
            fCtx.stroke();
          }

          // Decorative tiny desert cacti & sun-bleached sandstone flagstones
          for (let k = 0; k < 12; k += 1) {
            const dx = ((k * 173 + 52) % Math.max(120, width - 90)) + 45;
            const dy = ((k * 127 + 44) % Math.max(120, height - 90)) + 45;
            if (k % 3 === 0) {
              fCtx.fillStyle = 'rgba(166, 118, 64, 0.25)';
              fCtx.fillRect(dx - 8, dy - 6, 16, 12);
              fCtx.fillStyle = 'rgba(229, 190, 134, 0.38)';
              fCtx.fillRect(dx - 7, dy - 5, 14, 3);
            } else {
              fCtx.fillStyle = 'rgba(77, 124, 15, 0.34)';
              fCtx.beginPath();
              fCtx.arc(dx, dy, 4.2, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.fillStyle = 'rgba(101, 163, 13, 0.45)';
              fCtx.beginPath();
              fCtx.arc(dx - 1, dy - 1, 2.1, 0, Math.PI * 2);
              fCtx.fill();
            }
          }
        } else if (theme === 'swamp') {
          // Moody bayou mossy earth patches & dark damp stains
          const bayouGrad = fCtx.createRadialGradient(width * 0.5, height * 0.5, 60, width * 0.5, height * 0.5, Math.max(width, height) * 0.65);
          bayouGrad.addColorStop(0, 'rgba(187, 214, 156, 0.14)');
          bayouGrad.addColorStop(1, 'rgba(42, 62, 34, 0.22)');
          fCtx.fillStyle = bayouGrad;
          fCtx.fillRect(0, 0, width, height);

          for (let k = 0; k < 14; k += 1) {
            const mx = ((k * 163 + 41) % Math.max(120, width - 80)) + 40;
            const my = ((k * 131 + 37) % Math.max(120, height - 80)) + 40;
            fCtx.fillStyle = 'rgba(74, 102, 54, 0.14)';
            fCtx.beginPath();
            fCtx.ellipse(mx, my, 24 + (k % 3) * 10, 14 + (k % 2) * 8, k * 0.6, 0, Math.PI * 2);
            fCtx.fill();
          }
        } else if (theme === 'factory') {
          // Riveted steel floor plates + yellow/black painted industrial hazard lanes
          fCtx.strokeStyle = 'rgba(71, 85, 105, 0.16)';
          fCtx.lineWidth = 1.4;
          for (let gx = 0; gx < width; gx += cellSize * 2) {
            for (let gy = 0; gy < height; gy += cellSize * 2) {
              fCtx.strokeRect(gx + 3, gy + 3, cellSize * 2 - 6, cellSize * 2 - 6);
              fCtx.fillStyle = 'rgba(100, 116, 139, 0.28)';
              fCtx.fillRect(gx + 6, gy + 6, 3, 3);
              fCtx.fillRect(gx + cellSize * 2 - 9, gy + 6, 3, 3);
              fCtx.fillRect(gx + 6, gy + cellSize * 2 - 9, 3, 3);
              fCtx.fillRect(gx + cellSize * 2 - 9, gy + cellSize * 2 - 9, 3, 3);
            }
          }
          // Subtle central industrial walkway stripe
          fCtx.fillStyle = 'rgba(234, 179, 8, 0.16)';
          fCtx.fillRect(0, height * 0.5 - 12, width, 4);
          fCtx.fillRect(0, height * 0.5 + 8, width, 4);
          // Power conduit floor tracks
          fCtx.strokeStyle = 'rgba(8, 145, 178, 0.22)';
          fCtx.lineWidth = 2.5;
          for (let gy = cellSize; gy < height; gy += cellSize * 2) {
            fCtx.beginPath();
            fCtx.moveTo(0, gy);
            fCtx.lineTo(width, gy);
            fCtx.stroke();
          }
        } else if (theme === 'volcano') {
          // Dark charred obsidian ground with glowing molten magma fissure veins
          const lavaAmbient = fCtx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            40,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.65
          );
          lavaAmbient.addColorStop(0, 'rgba(234, 88, 12, 0.18)');
          lavaAmbient.addColorStop(0.55, 'rgba(124, 45, 18, 0.12)');
          lavaAmbient.addColorStop(1, 'rgba(15, 7, 5, 0.45)');
          fCtx.fillStyle = lavaAmbient;
          fCtx.fillRect(0, 0, width, height);

          // Basalt ash cracks with glowing ember veins
          fCtx.lineCap = 'round';
          for (let k = 0; k < 14; k += 1) {
            const sx = ((k * 181 + 38) % Math.max(120, width - 80)) + 40;
            const sy = ((k * 149 + 46) % Math.max(120, height - 80)) + 40;
            const ang = (k * 1.13) % (Math.PI * 2);
            const mx = sx + Math.cos(ang) * 26;
            const my = sy + Math.sin(ang) * 26;
            const ex = mx + Math.cos(ang + 0.55) * 22;
            const ey = my + Math.sin(ang + 0.55) * 22;

            fCtx.strokeStyle = 'rgba(234, 88, 12, 0.28)';
            fCtx.lineWidth = 4;
            fCtx.beginPath();
            fCtx.moveTo(sx, sy);
            fCtx.lineTo(mx, my);
            fCtx.lineTo(ex, ey);
            fCtx.stroke();

            fCtx.strokeStyle = 'rgba(253, 186, 116, 0.48)';
            fCtx.lineWidth = 1.2;
            fCtx.stroke();
          }
        } else if (theme === 'the_night') {
          // Monumental cut obsidian stone floor with glassy sheen, ancient sigils & scattered bone splinters
          const obsGrad = fCtx.createRadialGradient(
            width * 0.5,
            height * 0.5,
            Math.min(width, height) * 0.12,
            width * 0.5,
            height * 0.5,
            Math.max(width, height) * 0.72
          );
          obsGrad.addColorStop(0, '#191E2D');
          obsGrad.addColorStop(0.55, '#10131C');
          obsGrad.addColorStop(1, '#080A10');
          fCtx.fillStyle = obsGrad;
          fCtx.fillRect(0, 0, width, height);

          // Glossy cut obsidian flagstones with faint silver-slate bevels
          for (let gx = 0; gx < width; gx += cellSize) {
            for (let gy = 0; gy < height; gy += cellSize) {
              const tileHash = Math.abs(Math.sin((gx + 13) * 12.9898 + (gy + 7) * 78.233));
              fCtx.fillStyle =
                tileHash > 0.58
                  ? 'rgba(30, 36, 54, 0.34)'
                  : tileHash < 0.25
                    ? 'rgba(6, 8, 14, 0.42)'
                    : 'rgba(19, 23, 36, 0.26)';
              fCtx.fillRect(gx + 2, gy + 2, cellSize - 4, cellSize - 4);
              // Subtle specular glassy diagonal corner sheen
              fCtx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
              fCtx.lineWidth = 1;
              fCtx.beginPath();
              fCtx.moveTo(gx + 4, gy + 14);
              fCtx.lineTo(gx + 14, gy + 4);
              fCtx.stroke();
            }
          }

          // Faint etched cathedral stone rings at wide intervals
          fCtx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
          fCtx.lineWidth = 1.4;
          for (let gx = cellSize * 2; gx < width; gx += cellSize * 3) {
            for (let gy = cellSize * 2; gy < height; gy += cellSize * 3) {
              fCtx.beginPath();
              fCtx.arc(gx, gy, 24, 0, Math.PI * 2);
              fCtx.stroke();
              fCtx.beginPath();
              fCtx.arc(gx, gy, 16, 0, Math.PI * 2);
              fCtx.stroke();
            }
          }

          // Pale silver-violet obsidian fracture veins
          fCtx.strokeStyle = 'rgba(165, 180, 252, 0.13)';
          fCtx.lineWidth = 1.1;
          for (let k = 0; k < 22; k += 1) {
            const fx = ((k * 173 + 41) % Math.max(120, width - 80)) + 40;
            const fy = ((k * 127 + 33) % Math.max(120, height - 80)) + 40;
            fCtx.beginPath();
            fCtx.moveTo(fx - 26, fy - 8);
            fCtx.lineTo(fx - 4, fy + 6);
            fCtx.lineTo(fx + 22, fy - 5);
            fCtx.lineTo(fx + 38, fy + 10);
            fCtx.stroke();
          }

          // Scattered ancient pale bone splinters & tiny ribs resting on obsidian
          fCtx.lineCap = 'round';
          for (let k = 0; k < 28; k += 1) {
            const bx = ((k * 197 + 29) % Math.max(100, width - 60)) + 30;
            const by = ((k * 149 + 47) % Math.max(100, height - 60)) + 30;
            const ang = (k * 1.17) % (Math.PI * 2);
            fCtx.save();
            fCtx.translate(bx, by);
            fCtx.rotate(ang);
            fCtx.strokeStyle = k % 3 === 0 ? 'rgba(226, 224, 214, 0.34)' : 'rgba(148, 163, 184, 0.24)';
            fCtx.lineWidth = 2.1;
            fCtx.beginPath();
            fCtx.moveTo(-6, 0);
            fCtx.lineTo(6, 0);
            fCtx.stroke();
            fCtx.fillStyle = 'rgba(226, 224, 214, 0.32)';
            fCtx.beginPath();
            fCtx.arc(-6, -1.2, 1.3, 0, Math.PI * 2);
            fCtx.arc(-6, 1.2, 1.3, 0, Math.PI * 2);
            fCtx.arc(6, -1.2, 1.3, 0, Math.PI * 2);
            fCtx.arc(6, 1.2, 1.3, 0, Math.PI * 2);
            fCtx.fill();
            fCtx.restore();
          }
        } else if (theme === 'canyon') {
          // Warm terracotta red-rock sandstone strata & topographic canyon contours
          const gorgeGrad = fCtx.createLinearGradient(0, 0, width, height);
          gorgeGrad.addColorStop(0, 'rgba(254, 215, 170, 0.28)');
          gorgeGrad.addColorStop(0.5, 'rgba(234, 88, 12, 0.08)');
          gorgeGrad.addColorStop(1, 'rgba(124, 45, 18, 0.22)');
          fCtx.fillStyle = gorgeGrad;
          fCtx.fillRect(0, 0, width, height);

          // Stratified wavy sandstone bands across floor
          fCtx.strokeStyle = 'rgba(124, 45, 18, 0.16)';
          fCtx.lineWidth = 2.6;
          for (let y = 26; y < height; y += 54) {
            fCtx.beginPath();
            fCtx.moveTo(0, y);
            for (let x = 0; x <= width; x += 68) {
              fCtx.quadraticCurveTo(x + 34, y + ((x + y) % 108 < 54 ? -10 : 10), x + 68, y);
            }
            fCtx.stroke();
          }

          // Dry highland scrub tufts
          for (let k = 0; k < 14; k += 1) {
            const sx = ((k * 179 + 36) % Math.max(120, width - 70)) + 35;
            const sy = ((k * 113 + 52) % Math.max(120, height - 70)) + 35;
            fCtx.fillStyle = 'rgba(120, 53, 15, 0.24)';
            fCtx.beginPath();
            fCtx.arc(sx, sy, 3.6, 0, Math.PI * 2);
            fCtx.fill();
            fCtx.fillStyle = 'rgba(161, 98, 7, 0.32)';
            fCtx.beginPath();
            fCtx.arc(sx + 4, sy + 2, 2.4, 0, Math.PI * 2);
            fCtx.fill();
          }
        } else if (theme === 'ice') {
          // Full-map glossy frozen glacier surface with diagonal crystal sheen & fracture cracks
          const iceSheen = fCtx.createLinearGradient(0, 0, width, height);
          iceSheen.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
          iceSheen.addColorStop(0.28, 'rgba(186, 230, 253, 0.22)');
          iceSheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.42)');
          iceSheen.addColorStop(0.82, 'rgba(125, 211, 252, 0.26)');
          iceSheen.addColorStop(1, 'rgba(224, 242, 254, 0.48)');
          fCtx.fillStyle = iceSheen;
          fCtx.fillRect(0, 0, width, height);

          // Broad diagonal mirror-ice glint bands
          fCtx.fillStyle = 'rgba(255, 255, 255, 0.26)';
          for (let x = -height; x < width + height; x += 210) {
            fCtx.beginPath();
            fCtx.moveTo(x, 0);
            fCtx.lineTo(x + 48, 0);
            fCtx.lineTo(x - height * 0.45 + 48, height);
            fCtx.lineTo(x - height * 0.45, height);
            fCtx.closePath();
            fCtx.fill();
          }

          // Delicate glacial crack lines across the ice sheet
          fCtx.strokeStyle = 'rgba(14, 116, 144, 0.2)';
          fCtx.lineWidth = 1.5;
          fCtx.lineCap = 'round';
          for (let k = 0; k < 12; k += 1) {
            const cx = ((k * 197 + 63) % Math.max(120, width - 80)) + 40;
            const cy = ((k * 139 + 47) % Math.max(120, height - 80)) + 40;
            fCtx.beginPath();
            fCtx.moveTo(cx - 28, cy - 10);
            fCtx.lineTo(cx, cy + 4);
            fCtx.lineTo(cx + 32, cy - 8);
            fCtx.moveTo(cx, cy + 4);
            fCtx.lineTo(cx + 12, cy + 28);
            fCtx.stroke();
          }
        } else if (theme === 'cyberpunk') {
          // Futuristic neon boulevard accent lines & corner circuit nodes
          fCtx.strokeStyle = 'rgba(217, 70, 239, 0.24)';
          fCtx.lineWidth = 1.6;
          for (let gx = cellSize; gx < width; gx += cellSize * 2) {
            fCtx.beginPath();
            fCtx.moveTo(gx, 0);
            fCtx.lineTo(gx, height);
            fCtx.stroke();
          }
          fCtx.fillStyle = 'rgba(34, 211, 238, 0.34)';
          for (let gx = cellSize; gx < width; gx += cellSize) {
            for (let gy = cellSize; gy < height; gy += cellSize) {
              fCtx.fillRect(gx - 2, gy - 2, 4, 4);
            }
          }
          // Subtle holographic target circles at grid intersections
          fCtx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
          fCtx.lineWidth = 1.2;
          for (let gx = cellSize * 2; gx < width; gx += cellSize * 3) {
            for (let gy = cellSize * 2; gy < height; gy += cellSize * 2) {
              fCtx.beginPath();
              fCtx.arc(gx, gy, 14, 0, Math.PI * 2);
              fCtx.stroke();
            }
          }
        } else if (theme === 'throne' || theme === 'tribute') {
          // Grand royal marble hall with crimson velvet carpet walkways to the center dais
          const midX = width / 2;
          const midY = height / 2;
          fCtx.fillStyle = '#991B1B';
          fCtx.fillRect(midX - 28, 0, 56, height);
          fCtx.fillRect(0, midY - 24, width, 48);
          fCtx.strokeStyle = '#F59E0B';
          fCtx.lineWidth = 3;
          fCtx.beginPath();
          fCtx.moveTo(midX - 24, 0);
          fCtx.lineTo(midX - 24, height);
          fCtx.moveTo(midX + 24, 0);
          fCtx.lineTo(midX + 24, height);
          fCtx.moveTo(0, midY - 20);
          fCtx.lineTo(width, midY - 20);
          fCtx.moveTo(0, midY + 20);
          fCtx.lineTo(width, midY + 20);
          fCtx.stroke();
          // Golden ring halo around the base of the elevated dais
          fCtx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
          fCtx.lineWidth = 2.5;
          fCtx.beginPath();
          fCtx.arc(midX, midY, 86, 0, Math.PI * 2);
          fCtx.stroke();
        }

        // Bake terrain zones (sand pits, flooded water, slippery ice, boost pads)
        if (zones && zones.length > 0) {
          for (let i = 0; i < zones.length; i += 1) {
            const z = zones[i];
            const zr = z.radius ?? Math.min(z.w, z.h) * 0.5;
            fCtx.save();
            fCtx.translate(z.x, z.y);

            if (z.kind === 'sand') {
              const pts = getOrganicZonePoints(z, 24);
              const seed = Math.abs(Math.sin(z.x * 12.9898 + z.y * 78.233) * 43758.5453) % 1;
              const angle = seed * Math.PI * 2;
              const cosA = Math.cos(angle);
              const sinA = Math.sin(angle);

              // Outer feathered drifted-sand apron (no hard circle or dashed ring)
              fCtx.save();
              fCtx.scale(1.14, 1.14);
              fCtx.fillStyle = 'rgba(202, 152, 78, 0.28)';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Main organic irregular quicksand drift
              const sandGrad = fCtx.createLinearGradient(-zr * 1.1, -zr * 0.7, zr * 1.1, zr * 0.7);
              sandGrad.addColorStop(0, 'rgba(216, 164, 88, 0.62)');
              sandGrad.addColorStop(0.5, 'rgba(191, 126, 52, 0.68)');
              sandGrad.addColorStop(1, 'rgba(166, 102, 38, 0.62)');
              fCtx.fillStyle = sandGrad;
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();

              // Clipped inner sunken pocket, curved wind ripples, and scattered grit
              fCtx.save();
              traceSmoothClosedPath(fCtx, pts);
              fCtx.clip();

              // Slightly recessed darker inner core to read as quicksand
              fCtx.save();
              fCtx.translate(cosA * zr * 0.08, sinA * zr * 0.06);
              fCtx.scale(0.66, 0.64);
              fCtx.fillStyle = 'rgba(138, 80, 26, 0.34)';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Natural curved wind-blown dune ridges
              fCtx.rotate(angle);
              fCtx.lineCap = 'round';
              for (let r = -2; r <= 2; r += 1) {
                const ry = r * zr * 0.22;
                const span = zr * (1.28 - Math.abs(r) * 0.16);
                const wave = (r % 2 === 0 ? 1 : -1) * zr * 0.1;
                fCtx.strokeStyle = 'rgba(122, 68, 22, 0.32)';
                fCtx.lineWidth = 1.6;
                fCtx.beginPath();
                fCtx.moveTo(-span, ry);
                fCtx.bezierCurveTo(
                  -span * 0.35,
                  ry + wave,
                  span * 0.35,
                  ry - wave,
                  span,
                  ry + 2
                );
                fCtx.stroke();

                fCtx.strokeStyle = 'rgba(246, 214, 152, 0.35)';
                fCtx.lineWidth = 1.0;
                fCtx.beginPath();
                fCtx.moveTo(-span * 0.9, ry - 2);
                fCtx.bezierCurveTo(
                  -span * 0.3,
                  ry + wave - 2,
                  span * 0.3,
                  ry - wave - 2,
                  span * 0.9,
                  ry
                );
                fCtx.stroke();
              }

              // Coarse sand flecks / tiny pebbles inside the drift
              for (let d = 0; d < 18; d += 1) {
                const h1 = (Math.sin(z.x * (d + 1) * 3.17 + z.y * 1.91) * 43758.5453) % 1;
                const h2 = (Math.sin(z.y * (d + 2) * 5.73 + z.x * 2.43) * 29413.127) % 1;
                const fx = ((h1 < 0 ? h1 + 1 : h1) - 0.5) * zr * 2.4;
                const fy = ((h2 < 0 ? h2 + 1 : h2) - 0.5) * zr * 1.25;
                fCtx.fillStyle =
                  d % 3 === 0
                    ? 'rgba(116, 66, 24, 0.42)'
                    : d % 3 === 1
                      ? 'rgba(242, 206, 140, 0.5)'
                      : 'rgba(154, 92, 34, 0.35)';
                fCtx.beginPath();
                fCtx.arc(fx, fy, d % 4 === 0 ? 1.9 : 1.15, 0, Math.PI * 2);
                fCtx.fill();
              }
              fCtx.restore();

              // Detached outer sand wisps so the drift blends into the surrounding desert
              fCtx.save();
              fCtx.rotate(angle);
              fCtx.fillStyle = 'rgba(196, 142, 66, 0.36)';
              fCtx.beginPath();
              fCtx.ellipse(zr * 1.48, zr * 0.14, zr * 0.22, zr * 0.08, 0.25, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.beginPath();
              fCtx.ellipse(-zr * 1.42, -zr * 0.18, zr * 0.18, zr * 0.07, -0.2, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.restore();
            } else if (z.kind === 'water') {
              const pts = getOrganicZonePoints(z, 24);
              const seed = Math.abs(Math.sin(z.x * 12.9898 + z.y * 78.233 + 86.246) * 43758.5453) % 1;

              // Subtle wet-ground shoreline halo underneath
              fCtx.save();
              fCtx.scale(1.06, 1.06);
              fCtx.fillStyle = 'rgba(22, 68, 76, 0.24)';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Crisp darker lower depth lip (matches attached puddle reference style)
              fCtx.save();
              fCtx.translate(0, 3.4);
              fCtx.fillStyle = '#1E7EA9';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Rich, natural non-transparent sky-blue puddle body
              const waterGrad = fCtx.createLinearGradient(-zr * 0.8, -zr * 0.8, zr * 0.9, zr * 0.9);
              waterGrad.addColorStop(0, '#3BB4E8');
              waterGrad.addColorStop(0.55, '#2A9FD6');
              waterGrad.addColorStop(1, '#2088BA');
              fCtx.fillStyle = waterGrad;
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();

              // Glossy curved highlight strip & specular pill clipped inside puddle
              fCtx.save();
              traceSmoothClosedPath(fCtx, pts);
              fCtx.clip();

              fCtx.strokeStyle = 'rgba(155, 228, 255, 0.72)';
              fCtx.lineWidth = Math.max(3.5, zr * 0.11);
              fCtx.lineCap = 'round';
              fCtx.beginPath();
              fCtx.moveTo(-zr * 0.56, -zr * 0.12);
              fCtx.quadraticCurveTo(-zr * 0.44, -zr * 0.48, -zr * 0.04, -zr * 0.48);
              fCtx.stroke();

              // Small companion specular pill near left curve
              fCtx.fillStyle = 'rgba(182, 238, 255, 0.75)';
              fCtx.beginPath();
              fCtx.ellipse(-zr * 0.68, zr * 0.04, zr * 0.08, zr * 0.045, -0.35, 0, Math.PI * 2);
              fCtx.fill();

              // Subtle secondary softer sheen on lower right
              fCtx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
              fCtx.lineWidth = 2.4;
              fCtx.beginPath();
              fCtx.moveTo(zr * 0.14, zr * 0.34);
              fCtx.quadraticCurveTo(zr * 0.42, zr * 0.32, zr * 0.56, zr * 0.14);
              fCtx.stroke();
              fCtx.restore();

              // Detached mini puddle droplet matching the reference puddle illustration
              const dropAng = seed * Math.PI * 0.7 + 0.35;
              const dropX = Math.cos(dropAng) * zr * 1.18;
              const dropY = Math.sin(dropAng) * zr * 0.92;
              const dropR = Math.max(5.5, zr * 0.16);
              fCtx.fillStyle = '#1E7EA9';
              fCtx.beginPath();
              fCtx.ellipse(dropX, dropY + 1.8, dropR * 1.28, dropR * 0.78, 0.15, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.fillStyle = '#2EA4DA';
              fCtx.beginPath();
              fCtx.ellipse(dropX, dropY, dropR * 1.28, dropR * 0.78, 0.15, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.fillStyle = 'rgba(182, 238, 255, 0.68)';
              fCtx.beginPath();
              fCtx.ellipse(dropX - dropR * 0.35, dropY - dropR * 0.22, dropR * 0.35, dropR * 0.18, -0.2, 0, Math.PI * 2);
              fCtx.fill();

              // Floating lily pads & lotus blossoms on Swamp pools!
              if (theme === 'swamp') {
                const padX = -zr * 0.32 + seed * zr * 0.25;
                const padY = zr * 0.12 - seed * zr * 0.18;
                const padR = Math.max(6.5, zr * 0.2);
                fCtx.save();
                fCtx.translate(padX, padY);
                fCtx.rotate(seed * Math.PI * 2);
                fCtx.fillStyle = '#4D7C0F';
                fCtx.beginPath();
                fCtx.moveTo(0, 0);
                fCtx.arc(0, 0, padR, 0.28, Math.PI * 2 - 0.28);
                fCtx.closePath();
                fCtx.fill();
                fCtx.fillStyle = '#84CC16';
                fCtx.beginPath();
                fCtx.arc(-padR * 0.2, -padR * 0.18, padR * 0.32, 0, Math.PI * 2);
                fCtx.fill();
                // Lotus blossom dot
                if (i % 2 === 0) {
                  fCtx.fillStyle = '#F472B6';
                  fCtx.beginPath();
                  fCtx.arc(padR * 0.15, padR * 0.08, padR * 0.3, 0, Math.PI * 2);
                  fCtx.fill();
                  fCtx.fillStyle = '#FEF08A';
                  fCtx.beginPath();
                  fCtx.arc(padR * 0.15, padR * 0.08, padR * 0.12, 0, Math.PI * 2);
                  fCtx.fill();
                }
                fCtx.restore();
              }
            } else if (z.kind === 'lava') {
              const pts = getOrganicZonePoints(z, 24);
              // Scorched volcanic rim halo
              fCtx.save();
              fCtx.scale(1.18, 1.18);
              fCtx.fillStyle = 'rgba(28, 14, 10, 0.72)';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Fiery outer glow edge
              fCtx.save();
              fCtx.scale(1.06, 1.06);
              fCtx.fillStyle = 'rgba(234, 88, 12, 0.55)';
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();
              fCtx.restore();

              // Molten magma body
              const lavaGrad = fCtx.createRadialGradient(-zr * 0.2, -zr * 0.15, zr * 0.1, 0, 0, zr * 1.18);
              lavaGrad.addColorStop(0, '#FEF08A');
              lavaGrad.addColorStop(0.28, '#FACC15');
              lavaGrad.addColorStop(0.58, '#F97316');
              lavaGrad.addColorStop(1, '#B91C1C');
              fCtx.fillStyle = lavaGrad;
              traceSmoothClosedPath(fCtx, pts);
              fCtx.fill();

              // Cooled dark basalt crust islands floating on the magma pool
              fCtx.save();
              traceSmoothClosedPath(fCtx, pts);
              fCtx.clip();
              fCtx.fillStyle = 'rgba(42, 18, 12, 0.72)';
              fCtx.beginPath();
              fCtx.ellipse(-zr * 0.35, zr * 0.18, zr * 0.28, zr * 0.14, 0.4, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.beginPath();
              fCtx.ellipse(zr * 0.36, -zr * 0.2, zr * 0.24, zr * 0.12, -0.3, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.restore();
            } else if (z.kind === 'wind') {
              const flowAngle = z.flowAngle ?? 0;
              fCtx.save();
              fCtx.rotate(flowAngle);
              const windGrad = fCtx.createLinearGradient(-zr, 0, zr, 0);
              windGrad.addColorStop(0, 'rgba(255, 247, 237, 0.04)');
              windGrad.addColorStop(0.5, 'rgba(255, 247, 237, 0.26)');
              windGrad.addColorStop(1, 'rgba(255, 247, 237, 0.06)');
              fCtx.fillStyle = windGrad;
              fCtx.beginPath();
              fCtx.ellipse(0, 0, zr * 1.15, zr * 0.85, 0, 0, Math.PI * 2);
              fCtx.fill();
              fCtx.strokeStyle = 'rgba(255, 237, 213, 0.38)';
              fCtx.lineWidth = 1.6;
              fCtx.setLineDash([8, 8]);
              fCtx.stroke();
              fCtx.setLineDash([]);
              fCtx.restore();
            } else if (z.kind === 'ice') {
              const grad = fCtx.createLinearGradient(-zr, -zr, zr, zr);
              grad.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
              grad.addColorStop(0.5, 'rgba(125, 211, 252, 0.48)');
              grad.addColorStop(1, 'rgba(224, 242, 254, 0.72)');
              fCtx.fillStyle = grad;
              fCtx.beginPath();
              fCtx.arc(0, 0, zr, 0, Math.PI * 2);
              fCtx.fill();

              fCtx.strokeStyle = 'rgba(14, 165, 233, 0.45)';
              fCtx.lineWidth = 2;
              fCtx.stroke();

              // Diagonal crystal sheen stripes
              fCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
              fCtx.lineWidth = 3;
              fCtx.beginPath();
              fCtx.moveTo(-zr * 0.5, zr * 0.2);
              fCtx.lineTo(zr * 0.25, -zr * 0.55);
              fCtx.moveTo(-zr * 0.15, zr * 0.55);
              fCtx.lineTo(zr * 0.55, -zr * 0.15);
              fCtx.stroke();
            } else if (z.kind === 'boost') {
              fCtx.fillStyle = 'rgba(8, 145, 178, 0.18)';
              fCtx.beginPath();
              fCtx.arc(0, 0, zr, 0, Math.PI * 2);
              fCtx.fill();

              fCtx.strokeStyle = 'rgba(6, 182, 212, 0.68)';
              fCtx.lineWidth = 2.4;
              fCtx.setLineDash([8, 6]);
              fCtx.beginPath();
              fCtx.arc(0, 0, zr * 0.92, 0, Math.PI * 2);
              fCtx.stroke();
              fCtx.setLineDash([]);

              // Lightning boost symbol
              fCtx.fillStyle = 'rgba(8, 145, 178, 0.68)';
              fCtx.beginPath();
              fCtx.moveTo(4, -14);
              fCtx.lineTo(-9, 2);
              fCtx.lineTo(-1, 2);
              fCtx.lineTo(-4, 14);
              fCtx.lineTo(9, -2);
              fCtx.lineTo(1, -2);
              fCtx.closePath();
              fCtx.fill();
            }

            fCtx.restore();
          }
        }
      };

      const floorCanvas = floorCacheRef.current;
      floorCanvas.width = width;
      floorCanvas.height = height;
      const fCtx = floorCanvas.getContext('2d');
      if (fCtx) {
        if (polygonBoundary && polygonBoundary.length >= 3) {
          fCtx.fillStyle = palette.backdrop;
          fCtx.fillRect(0, 0, width, height);
          fCtx.save();
          fCtx.beginPath();
          fCtx.moveTo(polygonBoundary[0].x, polygonBoundary[0].y);
          for (let i = 1; i < polygonBoundary.length; i += 1) {
            fCtx.lineTo(polygonBoundary[i].x, polygonBoundary[i].y);
          }
          fCtx.closePath();
          fCtx.clip();
          drawFloorDecor(fCtx);
          fCtx.restore();
        } else {
          drawFloorDecor(fCtx);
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

          wCtx.strokeStyle = palette.wall;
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

        // Theme-specific wall shadows & custom wall materials
        const shadowColor =
          theme === 'ice'
            ? 'rgba(14, 116, 144, 0.24)'
            : theme === 'desert'
              ? 'rgba(94, 56, 24, 0.26)'
              : theme === 'swamp'
                ? 'rgba(20, 36, 18, 0.34)'
                : theme === 'the_night'
                  ? 'rgba(148, 163, 184, 0.12)'
                  : theme === 'volcano'
                    ? 'rgba(234, 88, 12, 0.28)'
                    : theme === 'canyon'
                      ? 'rgba(92, 32, 12, 0.32)'
                      : theme === 'cyberpunk'
                        ? 'rgba(8, 145, 178, 0.28)'
                        : 'rgba(28, 32, 38, 0.16)';
        wCtx.fillStyle = shadowColor;
        for (let i = 0; i < walls.length; i += 1) {
          const w = walls[i];
          wCtx.fillRect(w.x + 2, w.y + 3, w.w, w.h);
        }

        if (theme === 'volcano') {
          // Dark volcanic basalt rock walls veined with glowing molten orange cracks
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#1E110E';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Glowing magma core edge along inner rim
            wCtx.fillStyle = '#EA580C';
            if (isHoriz) {
              wCtx.fillRect(w.x, w.y + w.h - 2, w.w, 2);
            } else {
              wCtx.fillRect(w.x + w.w - 2, w.y, 2, w.h);
            }
            // Bright molten seam cracks
            wCtx.fillStyle = '#FDBA74';
            const span = isHoriz ? w.w : w.h;
            for (let p = 10; p < span - 10; p += 26) {
              if (isHoriz) {
                wCtx.fillRect(w.x + p, w.y + 1, 7, 1.5);
              } else {
                wCtx.fillRect(w.x + 1, w.y + p, 1.5, 7);
              }
            }
          }
        } else if (theme === 'the_night') {
          // Monumental pitch-black obsidian ossuary walls encrusted with pale ivory skulls, ribs & bones
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            const span = isHoriz ? w.w : w.h;

            // Pitch-black obsidian masonry block
            wCtx.fillStyle = '#07080D';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Slightly lifted dark basalt inner ridge for massive 3D stone depth
            wCtx.fillStyle = '#141722';
            wCtx.fillRect(w.x + 1, w.y + 1, Math.max(0, w.w - 2), Math.max(0, w.h - 2));
            // Crisp cold moonlight bevel border so wall silhouette reads clearly in narrow vision
            wCtx.strokeStyle = 'rgba(203, 213, 225, 0.58)';
            wCtx.lineWidth = 1.1;
            wCtx.strokeRect(w.x + 0.5, w.y + 0.5, Math.max(1, w.w - 1), Math.max(1, w.h - 1));

            // Carved ivory bone vertebrae / rib reliefs running along wall spine
            for (let p = 10; p < span - 10; p += 16) {
              const bx = isHoriz ? w.x + p : w.x + w.w * 0.5;
              const by = isHoriz ? w.y + w.h * 0.5 : w.y + p;
              const isSkull = (Math.floor(p / 16) + i) % 3 === 0;
              if (isSkull) {
                // Detailed miniature pale skull embedded in the black wall
                wCtx.fillStyle = '#E5E0D5';
                wCtx.beginPath();
                wCtx.arc(bx, by, 3.8, 0, Math.PI * 2);
                wCtx.fill();
                // Tiny lower jaw notch
                wCtx.fillStyle = '#CFC9BC';
                wCtx.fillRect(bx - 2, by + 2.2, 4, 2);
                // Hollow dark eye sockets
                wCtx.fillStyle = '#07080D';
                wCtx.beginPath();
                wCtx.arc(bx - 1.35, by - 0.3, 0.95, 0, Math.PI * 2);
                wCtx.arc(bx + 1.35, by - 0.3, 0.95, 0, Math.PI * 2);
                wCtx.fill();
              } else {
                // Rib bone cross-brace or crossed femur segment
                wCtx.strokeStyle = '#D6D1C4';
                wCtx.lineWidth = 1.7;
                wCtx.lineCap = 'round';
                wCtx.beginPath();
                if (isHoriz) {
                  wCtx.moveTo(bx - 3.5, by - 2.2);
                  wCtx.lineTo(bx + 3.5, by + 2.2);
                  wCtx.moveTo(bx + 3.5, by - 2.2);
                  wCtx.lineTo(bx - 3.5, by + 2.2);
                } else {
                  wCtx.moveTo(bx - 2.2, by - 3.5);
                  wCtx.lineTo(bx + 2.2, by + 3.5);
                  wCtx.moveTo(bx - 2.2, by + 3.5);
                  wCtx.lineTo(bx + 2.2, by - 3.5);
                }
                wCtx.stroke();
              }
            }
          }
        } else if (theme === 'canyon') {
          // Layered terracotta red-rock cliff walls with sunlit cream-peach top caps
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#8C3315';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Warm sunlit sandstone ledge
            wCtx.fillStyle = '#F5B076';
            wCtx.fillRect(w.x, w.y, isHoriz ? w.w : Math.min(2.4, w.w), isHoriz ? Math.min(2.4, w.h) : w.h);
            // Darker lower cliff band
            wCtx.fillStyle = '#5C1E0B';
            wCtx.fillRect(
              isHoriz ? w.x : w.x + Math.max(0, w.w - 2),
              isHoriz ? w.y + Math.max(0, w.h - 2) : w.y,
              isHoriz ? w.w : 2,
              isHoriz ? 2 : w.h
            );
            // Horizontal strata notch seams
            wCtx.fillStyle = '#B84B20';
            const span = isHoriz ? w.w : w.h;
            for (let p = 14; p < span - 8; p += 24) {
              if (isHoriz) {
                wCtx.fillRect(w.x + p, w.y + 2.4, 2, Math.max(1, w.h - 4.4));
              } else {
                wCtx.fillRect(w.x + 2.4, w.y + p, Math.max(1, w.w - 4.4), 2);
              }
            }
          }
        } else if (theme === 'desert') {
          // Weathered sandstone brick walls with mortar seams & sunlit rim
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#9A6332';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Sunlit top bevel
            wCtx.fillStyle = '#E5BE86';
            wCtx.fillRect(w.x, w.y, isHoriz ? w.w : Math.min(2, w.w), isHoriz ? Math.min(2, w.h) : w.h);
            // Dark bottom base edge
            wCtx.fillStyle = '#6B3E1A';
            wCtx.fillRect(
              isHoriz ? w.x : w.x + Math.max(0, w.w - 1.5),
              isHoriz ? w.y + Math.max(0, w.h - 1.5) : w.y,
              isHoriz ? w.w : 1.5,
              isHoriz ? 1.5 : w.h
            );
            // Carved brick joint notches
            wCtx.fillStyle = '#5E3818';
            const step = 18;
            if (isHoriz) {
              for (let bx = w.x + step; bx < w.x + w.w - 4; bx += step) {
                wCtx.fillRect(bx, w.y, 1.5, w.h);
              }
            } else {
              for (let by = w.y + step; by < w.y + w.h - 4; by += step) {
                wCtx.fillRect(w.x, by, w.w, 1.5);
              }
            }
          }
        } else if (theme === 'swamp') {
          // Mossy ancient stone & driftwood logs
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#364A30';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            wCtx.fillStyle = '#202E1C';
            wCtx.fillRect(
              isHoriz ? w.x : w.x + Math.max(0, w.w - 1.6),
              isHoriz ? w.y + Math.max(0, w.h - 1.6) : w.y,
              isHoriz ? w.w : 1.6,
              isHoriz ? 1.6 : w.h
            );
            // Bark/stone grain & moss patches
            wCtx.fillStyle = '#5B8C3A';
            const span = isHoriz ? w.w : w.h;
            for (let p = 6; p < span - 8; p += 22) {
              if (((i * 7 + p) % 3) === 0) continue;
              const len = 8 + ((i + p) % 5);
              if (isHoriz) {
                wCtx.fillRect(w.x + p, w.y, Math.min(len, w.w - p), Math.min(3, w.h));
                wCtx.fillStyle = '#7FB94A';
                wCtx.fillRect(w.x + p + 1, w.y, Math.min(len * 0.55, w.w - p), 1.4);
                wCtx.fillStyle = '#5B8C3A';
              } else {
                wCtx.fillRect(w.x, w.y + p, Math.min(3, w.w), Math.min(len, w.h - p));
                wCtx.fillStyle = '#7FB94A';
                wCtx.fillRect(w.x, w.y + p + 1, 1.4, Math.min(len * 0.55, w.h - p));
                wCtx.fillStyle = '#5B8C3A';
              }
            }
          }
        } else if (theme === 'ice') {
          // Translucent faceted glacial ice blocks with snow-frosted tops
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#33759D';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Inner crystal core
            wCtx.fillStyle = '#5CAAD4';
            wCtx.fillRect(w.x + 1, w.y + 1, Math.max(1, w.w - 2), Math.max(1, w.h - 2));
            // Frosted specular top cap
            wCtx.fillStyle = '#E6F5FE';
            wCtx.fillRect(w.x, w.y, isHoriz ? w.w : Math.min(2.2, w.w), isHoriz ? Math.min(2.2, w.h) : w.h);
            // Diagonal glint facets along long blocks
            wCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            const span = isHoriz ? w.w : w.h;
            for (let p = 10; p < span - 10; p += 28) {
              if (isHoriz) {
                wCtx.beginPath();
                wCtx.moveTo(w.x + p, w.y + w.h);
                wCtx.lineTo(w.x + p + 6, w.y);
                wCtx.lineTo(w.x + p + 11, w.y);
                wCtx.lineTo(w.x + p + 5, w.y + w.h);
                wCtx.closePath();
                wCtx.fill();
              } else {
                wCtx.beginPath();
                wCtx.moveTo(w.x, w.y + p);
                wCtx.lineTo(w.x + w.w, w.y + p + 5);
                wCtx.lineTo(w.x + w.w, w.y + p + 10);
                wCtx.lineTo(w.x, w.y + p + 5);
                wCtx.closePath();
                wCtx.fill();
              }
            }
          }
        } else if (theme === 'factory') {
          // Industrial gunmetal steel barriers with hazard stripes & glowing cyan conduit
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            const isHoriz = w.w >= w.h;
            wCtx.fillStyle = '#2A3441';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
            // Yellow caution stripes on ends
            wCtx.fillStyle = '#EAB308';
            if (isHoriz && w.w >= 20) {
              wCtx.fillRect(w.x + 2, w.y + 0.5, 5, Math.max(1, w.h - 1));
              wCtx.fillRect(w.x + w.w - 7, w.y + 0.5, 5, Math.max(1, w.h - 1));
            } else if (!isHoriz && w.h >= 20) {
              wCtx.fillRect(w.x + 0.5, w.y + 2, Math.max(1, w.w - 1), 5);
              wCtx.fillRect(w.x + 0.5, w.y + w.h - 7, Math.max(1, w.w - 1), 5);
            }
            // Thin glowing cyan energy conduit down the center
            wCtx.fillStyle = '#22D3EE';
            if (isHoriz) {
              wCtx.fillRect(w.x + 9, w.y + w.h * 0.5 - 0.8, Math.max(0, w.w - 18), 1.6);
            } else {
              wCtx.fillRect(w.x + w.w * 0.5 - 0.8, w.y + 9, 1.6, Math.max(0, w.h - 18));
            }
            // Metallic top rim bevel
            wCtx.fillStyle = 'rgba(203, 213, 225, 0.32)';
            wCtx.fillRect(w.x, w.y, w.w, Math.min(1.5, w.h));
          }
        } else if (theme === 'cyberpunk') {
          // Dark obsidian neon circuit walls with cyan glow & magenta node caps
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            wCtx.fillStyle = '#0B1120';
            wCtx.fillRect(w.x, w.y, w.w, w.h);
          }
          wCtx.strokeStyle = '#22D3EE';
          wCtx.lineWidth = 1.8;
          wCtx.shadowColor = '#22D3EE';
          wCtx.shadowBlur = 7;
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            wCtx.strokeRect(w.x + 0.5, w.y + 0.5, Math.max(1, w.w - 1), Math.max(1, w.h - 1));
          }
          wCtx.shadowBlur = 0;
          wCtx.fillStyle = '#E879F9';
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            if (i % 2 === 0) {
              wCtx.fillRect(w.x, w.y, Math.min(8, w.w), Math.min(2.2, w.h));
            }
          }
        } else if (theme === 'throne' || theme === 'tribute') {
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            if (theme === 'throne' && w.w >= 90 && w.h >= 70) {
              drawThroneDais(wCtx, w.x, w.y, w.w, w.h);
            } else {
              wCtx.fillStyle = '#3B1D0E';
              wCtx.fillRect(w.x, w.y, w.w, w.h);
              wCtx.fillStyle = '#F59E0B';
              if (w.w >= w.h) {
                wCtx.fillRect(w.x, w.y + w.h * 0.5 - 1, w.w, 2);
              } else {
                wCtx.fillRect(w.x + w.w * 0.5 - 1, w.y, 2, w.h);
              }
            }
          }
        } else {
          wCtx.fillStyle = palette.wall;
          for (let i = 0; i < walls.length; i += 1) {
            const w = walls[i];
            wCtx.fillRect(w.x, w.y, w.w, w.h);
          }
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
        spawnMuzzleFlashVfx(ev, pushParticle);
      } else if (ev.type === 'bounce') {
        spawnBounceVfx(ev, pushParticle);
      } else if (ev.type === 'explosion') {
        shakeRef.current = Math.min(16, shakeRef.current + 10.5);
        hitstopRef.current = 0.045;
        const killSkin = ev.killerSkinId ?? ev.skinId ?? 'classic';
        const kCfg = getSkinKillConfig(killSkin);

        spawnExplosionVfx(
          ev,
          palColor,
          kCfg,
          pushParticle,
          burningSitesRef.current,
          floorCacheRef.current?.getContext('2d')
        );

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
        spawnLaserScorchVfx(ev.segments, pushParticle);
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
            layer: 'over',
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
        shakeRef.current = Math.min(11, shakeRef.current + 6);
        spawnShieldHitVfx(ev, pushParticle);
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
        touchPlayerCount: activeTouchPlayers,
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

      const activeTheme: MazeThemeId = renderWorld.maze.theme ?? 'classic';
      const activeThemeStyle = MAZE_THEME_STYLE[activeTheme] ?? MAZE_THEME_STYLE.classic;
      const mazeKey = `${renderWorld.roundNumber}_${renderWorld.gameMode}_${activeTheme}_${renderWorld.maze.width}_${renderWorld.maze.height}_${renderWorld.maze.walls.length}_${renderWorld.maze.bushes?.length ?? 0}_${renderWorld.maze.zones?.length ?? 0}_${renderWorld.maze.polygonBoundary?.length ?? 0}`;
      if (cachedMazeKeyRef.current !== mazeKey) {
        cachedMazeKeyRef.current = mazeKey;
        lastTreadPosRef.current = {};
        skinTrailTimerRef.current = {};
        terrainTrailTimerRef.current = {};
        stuckAlertedRef.current = {};
        burningSitesRef.current = [];
        particlesRef.current = [];
        cameraPosRef.current = null;
        rebuildStaticCaches(renderWorld);
        if (currMode !== 'attract' && activeThemeStyle.banner) {
          biomeBannerRef.current = {
            text: activeThemeStyle.banner,
            color: activeThemeStyle.accent ?? '#1C2026',
            life: 2.8,
          };
        } else {
          biomeBannerRef.current = null;
        }
      }
      if (biomeBannerRef.current) {
        biomeBannerRef.current.life -= dt;
        if (biomeBannerRef.current.life <= 0) biomeBannerRef.current = null;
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

        // Biome terrain interaction particles (water ripples/splashes, sand dust, ice sparks, boost trail, bush leaves)
        if (moving) {
          const nextTerr = (terrainTrailTimerRef.current[t.id] ?? 0) - dt;
          if (nextTerr <= 0) {
            const zone = getTerrainZoneAt(renderWorld.maze, t.x, t.y);
            if (zone === 'water') {
              terrainTrailTimerRef.current[t.id] = 0.14;
              pushParticle({
                x: t.x,
                y: t.y,
                vx: 0,
                vy: 0,
                life: 0.55,
                maxLife: 0.55,
                size: 8,
                color: '#38BDF8',
                shape: 'ring',
                rot: 0,
                vRot: 0,
              });
              for (let s = 0; s < 2; s += 1) {
                const side = s === 0 ? 1 : -1;
                const ang = t.angle + Math.PI + side * (0.6 + Math.random() * 0.4);
                pushParticle({
                  x: t.x - Math.cos(t.angle) * 6,
                  y: t.y - Math.sin(t.angle) * 6,
                  vx: Math.cos(ang) * (35 + Math.random() * 25),
                  vy: Math.sin(ang) * (35 + Math.random() * 25),
                  life: 0.28,
                  maxLife: 0.28,
                  size: 2.2,
                  color: s === 0 ? '#E0F2FE' : '#0EA5E9',
                  shape: 'circle',
                  rot: 0,
                  vRot: 0,
                });
              }
            } else if (zone === 'sand') {
              const sink = Math.min(1, Math.max(0, t.sandSink ?? 0));
              terrainTrailTimerRef.current[t.id] = sink > 0.45 ? 0.07 : 0.11;
              const burstCount = sink > 0.5 ? 2 : 1;
              for (let b = 0; b < burstCount; b += 1) {
                pushParticle({
                  x: t.x - Math.cos(t.angle) * (10 + b * 4) + (Math.random() - 0.5) * 14,
                  y: t.y - Math.sin(t.angle) * (10 + b * 4) + (Math.random() - 0.5) * 14,
                  vx: -t.vx * 0.15 + (Math.random() - 0.5) * (24 + sink * 28),
                  vy: -t.vy * 0.15 + (Math.random() - 0.5) * (24 + sink * 28),
                  life: 0.36 + sink * 0.16,
                  maxLife: 0.52,
                  size: 3.4 + sink * 2.4 + Math.random() * 2,
                  color: b === 0 ? '#C29350' : '#9A6326',
                  shape: 'circle',
                  rot: 0,
                  vRot: 0,
                });
              }
            } else if (zone === 'ice' || activeTheme === 'ice') {
              terrainTrailTimerRef.current[t.id] = 0.07;
              pushParticle({
                x: t.x - Math.cos(t.angle) * 12 + (Math.random() - 0.5) * 16,
                y: t.y - Math.sin(t.angle) * 12 + (Math.random() - 0.5) * 16,
                vx: -t.vx * 0.16 + (Math.random() - 0.5) * 32,
                vy: -t.vy * 0.16 + (Math.random() - 0.5) * 32,
                life: 0.32,
                maxLife: 0.32,
                size: 3.1,
                color: Math.random() < 0.5 ? '#BAE6FD' : '#FFFFFF',
                shape: 'snow',
                rot: Math.random() * Math.PI,
                vRot: 6,
              });
            } else if (zone === 'lava') {
              terrainTrailTimerRef.current[t.id] = 0.065;
              pushParticle({
                x: t.x - Math.cos(t.angle) * 10 + (Math.random() - 0.5) * 14,
                y: t.y - Math.sin(t.angle) * 10 + (Math.random() - 0.5) * 14,
                vx: -t.vx * 0.14 + (Math.random() - 0.5) * 30,
                vy: -t.vy * 0.14 - 22 - Math.random() * 24,
                life: 0.42,
                maxLife: 0.42,
                size: 4 + Math.random() * 2.5,
                color: Math.random() < 0.45 ? '#FEF08A' : '#F97316',
                shape: 'fire',
                rot: 0,
                vRot: 0,
                layer: 'over',
              });
              pushParticle({
                x: t.x + (Math.random() - 0.5) * 12,
                y: t.y + (Math.random() - 0.5) * 12,
                vx: (Math.random() - 0.5) * 18,
                vy: -28 - Math.random() * 20,
                life: 0.58,
                maxLife: 0.58,
                size: 5 + Math.random() * 3,
                color: '#292524',
                shape: 'smoke',
                rot: 0,
                vRot: 0,
                grow: 8,
                layer: 'over',
              });
            } else if (zone === 'wind') {
              terrainTrailTimerRef.current[t.id] = 0.09;
              pushParticle({
                x: t.x + (Math.random() - 0.5) * 18,
                y: t.y + (Math.random() - 0.5) * 18,
                vx: (Math.random() - 0.5) * 20,
                vy: (Math.random() - 0.5) * 20,
                life: 0.28,
                maxLife: 0.28,
                size: 2.6,
                color: '#FFF7ED',
                shape: 'circle',
                rot: 0,
                vRot: 0,
              });
            } else if (zone === 'boost') {
              terrainTrailTimerRef.current[t.id] = 0.06;
              pushParticle({
                x: t.x - Math.cos(t.angle) * 14 + (Math.random() - 0.5) * 10,
                y: t.y - Math.sin(t.angle) * 14 + (Math.random() - 0.5) * 10,
                vx: -t.vx * 0.22,
                vy: -t.vy * 0.22,
                life: 0.24,
                maxLife: 0.24,
                size: 3,
                color: '#22D3EE',
                shape: 'bolt',
                rot: t.angle,
                vRot: 0,
              });
            } else if (renderWorld.maze.bushes?.length) {
              const inBush = renderWorld.maze.bushes.some(
                (b) =>
                  t.x >= b.x - 14 &&
                  t.x <= b.x + b.w + 14 &&
                  t.y >= b.y - 14 &&
                  t.y <= b.y + b.h + 14
              );
              if (inBush) {
                terrainTrailTimerRef.current[t.id] = 0.16;
                pushParticle({
                  x: t.x + (Math.random() - 0.5) * 18,
                  y: t.y + (Math.random() - 0.5) * 18,
                  vx: (Math.random() - 0.5) * 28,
                  vy: (Math.random() - 0.5) * 28,
                  life: 0.45,
                  maxLife: 0.45,
                  size: 3.6,
                  color: Math.random() < 0.5 ? '#4D7C0F' : '#22C55E',
                  shape: 'rect',
                  rot: Math.random() * Math.PI,
                  vRot: (Math.random() - 0.5) * 6,
                });
              }
            }
          } else {
            terrainTrailTimerRef.current[t.id] = nextTerr;
          }
        }
      }

      if (!isPaused) {
        updateAndEmitBurningSites(burningSitesRef.current, dt, pushParticle);
      }

      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const p = particlesRef.current[i];
        p.life -= dt;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(p.drag ?? 0.94, dt * 60);
        if (p.buoyancy) {
          p.vy -= p.buoyancy * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.swirl) {
          p.x += Math.sin(timeSec * 3.8 + (p.seed ?? 0)) * p.swirl * dt;
        }
        p.vx *= dragPow;
        p.vy *= dragPow;
        if (p.grow) {
          p.size += p.grow * dt;
        }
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

      ctx.fillStyle = activeThemeStyle.backdrop;
      ctx.fillRect(0, 0, viewW, viewH);

      const compactView = viewW < 720 || viewH < 460;
      const touchInsets =
        currMode !== 'attract' && activeTouchPlayers >= 2
          ? computeMultiplayerTouchLayout(activeTouchPlayers, viewW, viewH).canvasInsets
          : null;
      const baseTopPad = currMode === 'attract' ? 16 : compactView ? 42 : 60;
      const baseSidePad = compactView ? 8 : 20;
      const baseBottomPad = compactView ? 8 : 20;
      const topPad = touchInsets ? Math.max(baseTopPad, touchInsets.top) : baseTopPad;
      const leftPad = touchInsets ? Math.max(baseSidePad, touchInsets.left) : baseSidePad;
      const rightPad = touchInsets ? Math.max(baseSidePad, touchInsets.right) : baseSidePad;
      const bottomPad = touchInsets ? Math.max(baseBottomPad, touchInsets.bottom) : baseBottomPad;
      const availW = Math.max(200, viewW - leftPad - rightPad);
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
        offsetX = leftPad + (availW - arenaW) / 2 + (currMode === 'attract' ? viewW * 0.12 : 0);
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

      if (burningSitesRef.current.length > 0) {
        renderBurningCraterGlow(ctx, burningSitesRef.current, timeSec);
      }

      // Live shimmering ripple animation over flooded water patches and boost pads
      if (renderWorld.maze.zones && renderWorld.maze.zones.length > 0) {
        for (let i = 0; i < renderWorld.maze.zones.length; i += 1) {
          const z = renderWorld.maze.zones[i];
          const zr = z.radius ?? Math.min(z.w, z.h) * 0.5;
          if (z.kind === 'water') {
            const wavePhase = ((timeSec * 0.45 + i * 0.37) % 1);
            ctx.save();
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.globalAlpha = (1 - wavePhase) * 0.48;
            ctx.beginPath();
            ctx.ellipse(
              z.x,
              z.y,
              zr * (0.16 + wavePhase * 0.46),
              zr * (0.11 + wavePhase * 0.3),
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            ctx.restore();
          } else if (z.kind === 'lava') {
            const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.1 + i * 1.4);
            const bubblePhase = (timeSec * 0.85 + i * 0.43) % 1;
            ctx.save();
            ctx.translate(z.x, z.y);
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.6;
            ctx.globalAlpha = 0.35 + pulse * 0.4;
            ctx.beginPath();
            ctx.arc(Math.sin(i * 2.1) * zr * 0.32, Math.cos(i * 1.7) * zr * 0.22, 3 + bubblePhase * 9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#F97316';
            ctx.globalAlpha = 0.14 + pulse * 0.12;
            ctx.beginPath();
            ctx.arc(0, 0, zr * (0.9 + pulse * 0.22), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (z.kind === 'wind') {
            const flow = z.flowAngle ?? 0;
            ctx.save();
            ctx.translate(z.x, z.y);
            ctx.rotate(flow);
            ctx.strokeStyle = 'rgba(255, 247, 237, 0.72)';
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (let s = -1; s <= 1; s += 1) {
              const p = (timeSec * 1.25 + i * 0.23 + (s + 1) * 0.33) % 1;
              const cx = (p - 0.5) * zr * 1.85;
              const cy = s * zr * 0.38;
              ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
              ctx.beginPath();
              ctx.moveTo(cx - 12, cy);
              ctx.lineTo(cx + 8, cy);
              ctx.moveTo(cx + 2, cy - 6);
              ctx.lineTo(cx + 9, cy);
              ctx.lineTo(cx + 2, cy + 6);
              ctx.stroke();
            }
            ctx.restore();
          } else if (z.kind === 'boost') {
            const pulse = (timeSec * 1.4 + i * 0.25) % 1;
            ctx.save();
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 2;
            ctx.globalAlpha = (1 - pulse) * 0.65;
            ctx.beginPath();
            ctx.arc(z.x, z.y, zr * (0.4 + pulse * 0.58), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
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
        const isCyberMini =
          pu.type === 'EMP' || pu.type === 'TELEPORT' || pu.type === 'OVERDRIVE';
        const bob = Math.sin(pu.bobPhase) * (isCyberMini ? 2.6 : 2);
        ctx.save();
        ctx.translate(pu.x, pu.y + bob);

        if (isCyberMini) {
          // Exclusive compact glowing Cyberpunk mini-box
          ctx.shadowColor = meta.color;
          ctx.shadowBlur = 10 + Math.sin(timeSec * 6 + i) * 3;
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = meta.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-13, -13, 26, 26, 5);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Mini corner LEDs
          ctx.fillStyle = meta.color;
          ctx.fillRect(-10.5, -10.5, 2.2, 2.2);
          ctx.fillRect(8.3, -10.5, 2.2, 2.2);
          ctx.fillRect(-10.5, 8.3, 2.2, 2.2);
          ctx.fillRect(8.3, 8.3, 2.2, 2.2);

          ctx.save();
          ctx.scale(1.0, 1.0);
          drawPowerUpCanvasIcon(ctx, pu.type, meta.color);
          ctx.restore();
          ctx.restore();
          continue;
        }

        ctx.fillStyle = 'rgba(28, 32, 38, 0.16)';
        ctx.beginPath();
        ctx.roundRect(-15, -13, 32, 32, 6);
        ctx.fill();

        ctx.fillStyle =
          activeTheme === 'cyberpunk' || activeTheme === 'the_night' ? '#1E293B' : '#FFFFFF';
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-16, -16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle =
          activeTheme === 'cyberpunk' || activeTheme === 'the_night'
            ? 'rgba(255, 255, 255, 0.35)'
            : 'rgba(28, 32, 38, 0.22)';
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
        if (activeTheme === 'tribute' && b.kind === 'missile') {
          const bob = Math.sin(timeSec * 10 + i * 1.3) * 2.2;
          drawSmilingPoop(ctx, b.x, b.y + bob, 1.04, timeSec, true);
          continue;
        }
        const ownerSkin = ownerSkinMap.get(b.ownerId) ?? 'classic';
        const isDarkTheme = activeTheme === 'the_night' || activeTheme === 'cyberpunk';
        if (b.superheated) {
          ctx.save();
          const ang = Math.atan2(b.vy, b.vx);
          const gx = b.x - Math.cos(ang) * 9;
          const gy = b.y - Math.sin(ang) * 9;
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius + 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (isDarkTheme) {
          // Dark-map bullet visibility protection: luminous halo + crisp white-hot rim so dark bullets never vanish
          ctx.save();
          const bPal = TANK_PALETTES[b.color as TankColorId];
          const glowHex =
            activeTheme === 'cyberpunk' ? bPal?.light ?? '#67E8F9' : '#FEF3C7';
          const spdSq = b.vx * b.vx + b.vy * b.vy;
          if (spdSq > 16) {
            const ang = Math.atan2(b.vy, b.vx);
            ctx.strokeStyle =
              activeTheme === 'cyberpunk'
                ? 'rgba(34, 211, 238, 0.55)'
                : 'rgba(226, 232, 240, 0.52)';
            ctx.lineWidth = b.radius * 1.45;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x - Math.cos(ang) * 10, b.y - Math.sin(ang) * 10);
            ctx.stroke();
          }
          ctx.fillStyle = glowHex;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius + 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.1;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius + 3.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawThemedBullet(ctx, b, ownerSkin, timeSec);
      }

      // Pass 1: under-tank floor/driving trail particles
      for (let i = 0; i < particlesRef.current.length; i += 1) {
        const p = particlesRef.current[i];
        if (p.layer === 'over') continue;
        renderParticle(ctx, p, timeSec);
      }

      for (let i = 0; i < renderWorld.tanks.length; i += 1) {
        const tank = renderWorld.tanks[i];
        if (!tank.alive) continue;
        const pal = TANK_PALETTES[tank.color as TankColorId];
        const isSelf = focusId && tank.id === focusId;

        const sink = Math.min(1, Math.max(0, tank.sandSink ?? 0));
        if (currMode !== 'attract') {
          if (sink >= 0.72 && !stuckAlertedRef.current[tank.id]) {
            stuckAlertedRef.current[tank.id] = true;
            calloutsRef.current.push({
              x: tank.x,
              y: tank.y - 24,
              text: 'MẮC KẸT!',
              color: '#92400E',
              life: 1.05,
              maxLife: 1.05,
            });
          } else if (sink < 0.35) {
            stuckAlertedRef.current[tank.id] = false;
          }
        }

        const isStraining = sink > 0.4 && (tank.vx * tank.vx + tank.vy * tank.vy > 4);
        const jitterX = isStraining ? (Math.random() - 0.5) * 2.2 * sink : 0;
        const jitterY = isStraining ? (Math.random() - 0.5) * 2.2 * sink : 0;

        ctx.save();
        ctx.translate(tank.x + jitterX, tank.y + jitterY);

        if (sink > 0.05) {
          // Recessed churning quicksand pit underneath the sinking tank
          ctx.save();
          ctx.fillStyle = `rgba(122, 68, 22, ${0.28 + sink * 0.42})`;
          ctx.beginPath();
          ctx.ellipse(0, 2, TANK_RADIUS + 5 + sink * 4, TANK_RADIUS + 3 + sink * 2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (sink > 0.42) {
            ctx.rotate(timeSec * 0.9);
            ctx.strokeStyle = `rgba(216, 164, 88, ${0.42 + sink * 0.32})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, TANK_RADIUS + 3.5 + sink * 2.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }

        if (tank.team && (renderWorld.gameMode === 'ctf' || renderWorld.gameMode === 'tdm')) {
          ctx.strokeStyle = tank.team === 'red' ? '#D93829' : '#2563EB';
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        const isDarkTheme = activeTheme === 'the_night' || activeTheme === 'cyberpunk';
        if (isDarkTheme) {
          // Dark-map skin visibility protection: soft luminous underglow + crisp rim ring so dark/black skins pop clearly
          const haloGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, TANK_RADIUS + 14);
          haloGrad.addColorStop(
            0,
            activeTheme === 'the_night'
              ? 'rgba(248, 250, 252, 0.34)'
              : 'rgba(226, 232, 240, 0.24)'
          );
          haloGrad.addColorStop(0.55, `${pal.light ?? '#E2E8F0'}33`);
          haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = pal.light ?? '#F8FAFC';
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 3.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (isSelf) {
          ctx.strokeStyle = isDarkTheme ? '#F8FAFC' : pal.body;
          ctx.globalAlpha = isDarkTheme ? 0.55 : 0.25;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (tank.disabled) {
          ctx.save();
          ctx.strokeStyle = 'rgba(107, 114, 128, 0.85)';
          ctx.fillStyle = 'rgba(156, 163, 175, 0.16)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, TANK_RADIUS + 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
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

        const isTributeKing =
          activeTheme === 'tribute' && renderWorld.throneTankId === tank.id;
        const isTributeLoser =
          activeTheme === 'tribute' && renderWorld.throneTankId !== tank.id;
        ctx.save();
        if (tank.onThrone) {
          // Royal golden spotlight & elevated scale so the king visibly sits above the arena
          const halo = ctx.createRadialGradient(0, -6, 6, 0, -6, 46);
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
          halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, -6, 46, 0, Math.PI * 2);
          ctx.fill();
          ctx.translate(0, -8);
          ctx.scale(1.18, 1.18);
        } else if (isTributeKing) {
          const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 38);
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
          halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, 38, 0, Math.PI * 2);
          ctx.fill();
        } else if (sink > 0.04) {
          // Slightly shrink tank into the ground as it sinks into quicksand
          const sinkScale = 1 - sink * 0.18;
          ctx.scale(sinkScale, sinkScale);
          ctx.translate(0, sink * 2.2);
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
        if (isTributeLoser) {
          drawCutBarrelStub(ctx);
        }
        ctx.restore();

        if (tank.onThrone || isTributeKing) {
          drawRoyalCrown(ctx, 0, -28, 0.92, timeSec);
        }

        if (sink > 0.18) {
          // Sand creeping up over the tank's lower treads
          ctx.fillStyle = `rgba(176, 114, 44, ${Math.min(0.86, 0.25 + sink * 0.62)})`;
          ctx.beginPath();
          ctx.ellipse(0, TANK_RADIUS * 0.45, TANK_RADIUS * (0.95 + sink * 0.12), 4 + sink * 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (currMode !== 'attract') {
          ctx.save();
          ctx.font = tank.onThrone
            ? '800 10px "Plus Jakarta Sans", sans-serif'
            : '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          const label = tank.onThrone ? `CÂN HẾT · ${tank.name}` : tank.name;
          const labelY = tank.onThrone ? tank.y - 46 : tank.y - 21;
          ctx.fillStyle = tank.onThrone
            ? 'rgba(120, 53, 15, 0.92)'
            : activeTheme === 'cyberpunk' || activeTheme === 'the_night'
              ? 'rgba(10, 14, 24, 0.9)'
              : 'rgba(247, 244, 237, 0.82)';
          const tw = ctx.measureText(label).width;
          ctx.fillRect(tank.x - tw / 2 - 5, labelY - 10, tw + 10, 14);
          ctx.fillStyle = tank.onThrone
            ? '#FEF08A'
            : activeTheme === 'cyberpunk' || activeTheme === 'the_night'
              ? '#F1F5F9'
              : '#1C2026';
          ctx.fillText(label, tank.x, labelY);
          ctx.restore();
        }
      }

      // Draw CTF Flags (either at base, dropped on map, or carried by a tank)
      if (renderWorld.flags) {
        const isDarkFlags = activeTheme === 'the_night' || activeTheme === 'cyberpunk';
        for (const flag of renderWorld.flags) {
          const teamHex = flag.team === 'red' ? '#D93829' : '#2563EB';
          const fx = flag.carrierId ? flag.x + 12 : flag.x;
          const fy = flag.carrierId ? flag.y - 12 : flag.y;
          ctx.save();
          ctx.translate(fx, fy);

          ctx.fillStyle = isDarkFlags ? 'rgba(226, 232, 240, 0.18)' : 'rgba(28, 32, 38, 0.2)';
          ctx.beginPath();
          ctx.ellipse(0, 6, 7, 3, 0, 0, Math.PI * 2);
          ctx.fill();

          // Flagpole
          ctx.strokeStyle = isDarkFlags ? '#E2E8F0' : '#1C2026';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.lineTo(0, -15);
          ctx.stroke();

          // Waving pennant
          const wave = Math.sin(timeSec * 8 + (flag.team === 'red' ? 0 : 2)) * 2;
          ctx.fillStyle = teamHex;
          ctx.strokeStyle = isDarkFlags ? '#F8FAFC' : '#1C2026';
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

      // Overhead passable swamp tree canopies (tanks can drive underneath and hide!)
      if (renderWorld.maze.bushes && renderWorld.maze.bushes.length > 0) {
        const selfTank = focusId
          ? renderWorld.tanks.find((tk) => tk.id === focusId && tk.alive)
          : renderWorld.tanks.find((tk) => !tk.isBot && tk.alive);
        for (let i = 0; i < renderWorld.maze.bushes.length; i += 1) {
          const b = renderWorld.maze.bushes[i];
          const isHoriz = b.w >= b.h;
          const selfInside =
            selfTank !== undefined &&
            selfTank.x >= b.x - 18 &&
            selfTank.x <= b.x + b.w + 18 &&
            selfTank.y >= b.y - 18 &&
            selfTank.y <= b.y + b.h + 18;
          ctx.save();
          ctx.globalAlpha = selfInside ? 0.38 : 0.94;
          const count = 4;
          for (let k = 0; k < count; k += 1) {
            const tPos = (k + 0.5) / count;
            const sway = Math.sin(timeSec * 1.9 + i * 1.3 + k) * 1.2;
            const cx = isHoriz ? b.x + b.w * tPos : b.x + b.w * 0.5 + sway;
            const cy = isHoriz ? b.y + b.h * 0.5 + sway : b.y + b.h * tPos;
            const r = 13 + ((i + k) % 2) * 2.5;
            ctx.fillStyle = k % 2 === 0 ? '#2F5D28' : '#3E7333';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = k % 2 === 0 ? '#4E8C3B' : '#65A30D';
            ctx.beginPath();
            ctx.arc(cx - 2.5, cy - 2.5, r * 0.62, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Live ambient regional atmosphere (excluding throne & tribute)
      if (activeTheme !== 'classic' && activeTheme !== 'throne' && activeTheme !== 'tribute') {
        const mw = renderWorld.maze.width;
        const mh = renderWorld.maze.height;
        ctx.save();
        if (activeTheme === 'volcano') {
          // Rising glowing magma embers & dark ash specks
          for (let i = 0; i < 24; i += 1) {
            const seed = i * 73.13;
            const px = (seed * 9.7 + Math.sin(timeSec * 1.4 + i) * 28) % mw;
            const py = mh - ((timeSec * (26 + (i % 5) * 8) + seed * 11) % mh);
            const alpha = Math.sin((py / mh) * Math.PI) * 0.85;
            ctx.globalAlpha = Math.max(0.08, alpha);
            ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#F97316' : '#57534E';
            ctx.beginPath();
            ctx.arc(px < 0 ? px + mw : px, py, i % 3 === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeTheme === 'ice') {
          // Gentle diagonal snowfall + sparkling diamond frost glints
          for (let i = 0; i < 28; i += 1) {
            const seed = i * 59.3;
            const px = (seed * 13 + timeSec * (14 + (i % 4) * 5) + Math.sin(timeSec * 1.2 + i) * 14) % mw;
            const py = (seed * 7 + timeSec * (24 + (i % 5) * 7)) % mh;
            ctx.globalAlpha = 0.45 + (i % 3) * 0.16;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(px, py, i % 4 === 0 ? 2.4 : 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeTheme === 'desert') {
          // Warm diagonal blowing sandstorm wisps
          ctx.strokeStyle = 'rgba(217, 165, 92, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          for (let i = 0; i < 16; i += 1) {
            const px = ((timeSec * (120 + (i % 4) * 35) + i * 97) % (mw + 120)) - 60;
            const py = ((i * 61 + timeSec * 18) % mh);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + 28 + (i % 3) * 14, py + 5);
            ctx.stroke();
          }
        } else if (activeTheme === 'swamp') {
          // Moody drifting bayou mist patches + glowing dusk fireflies
          for (let i = 0; i < 6; i += 1) {
            const mx = ((i * 190 + timeSec * (9 + (i % 2) * 5)) % (mw + 160)) - 80;
            const my = ((i * 97 + 40) % mh);
            ctx.fillStyle = 'rgba(220, 236, 200, 0.1)';
            ctx.beginPath();
            ctx.ellipse(mx, my, 85, 28, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          for (let i = 0; i < 14; i += 1) {
            const fx = ((i * 137 + Math.sin(timeSec * 0.9 + i) * 38) % mw + mw) % mw;
            const fy = ((i * 89 + Math.cos(timeSec * 1.1 + i * 1.3) * 28) % mh + mh) % mh;
            const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * 3.2 + i * 1.7));
            ctx.globalAlpha = glow * 0.85;
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeTheme === 'the_night') {
          // Fine suspended catacomb dust motes drifting across the obsidian darkness (lit inside tank vision)
          for (let i = 0; i < 64; i += 1) {
            const dx =
              ((i * 113 + timeSec * (5 + (i % 4) * 2.5) + Math.sin(timeSec * 0.7 + i) * 18) % mw +
                mw) %
              mw;
            const dy =
              ((i * 79 + timeSec * (3.5 + (i % 3) * 1.8) + Math.cos(timeSec * 0.5 + i * 1.3) * 14) %
                mh +
                mh) %
              mh;
            const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * 2.1 + i * 1.9));
            ctx.globalAlpha = twinkle * (i % 5 === 0 ? 0.75 : 0.42);
            ctx.fillStyle = i % 4 === 0 ? '#FEF3C7' : '#CBD5E1';
            ctx.beginPath();
            ctx.arc(dx, dy, i % 6 === 0 ? 1.8 : 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeTheme === 'canyon') {
          // Sweeping high-gale dust ribbons across the gorge
          ctx.strokeStyle = 'rgba(255, 237, 213, 0.38)';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          for (let i = 0; i < 14; i += 1) {
            const px = ((timeSec * (160 + (i % 4) * 35) + i * 113) % (mw + 140)) - 70;
            const py = ((i * 67 + Math.sin(timeSec * 2 + i) * 14) % mh + mh) % mh;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.quadraticCurveTo(px + 22, py - 4, px + 44, py);
            ctx.stroke();
          }
        } else if (activeTheme === 'factory') {
          // Subtle rising industrial steam wisps & pulsing energy node glints
          for (let i = 0; i < 10; i += 1) {
            const p = (timeSec * 0.65 + i * 0.31) % 1;
            const sx = ((i * 157 + 60) % Math.max(120, mw - 80)) + 40;
            const sy = ((i * 113 + 50) % Math.max(120, mh - 80)) + 40 - p * 30;
            ctx.globalAlpha = (1 - p) * 0.24;
            ctx.fillStyle = '#F1F5F9';
            ctx.beginPath();
            ctx.arc(sx, sy, 6 + p * 12, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (activeTheme === 'cyberpunk') {
          // Glowing data pulses racing along grid boulevards + diagonal cyber-rain streaks
          const cs = renderWorld.maze.cellSize;
          ctx.lineCap = 'round';
          for (let gx = cs; gx < mw; gx += cs * 2) {
            const py = ((timeSec * 150 + gx * 1.7) % (mh + 60)) - 30;
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(gx, py);
            ctx.lineTo(gx, py + 28);
            ctx.stroke();
          }
          ctx.lineWidth = 1.1;
          for (let i = 0; i < 20; i += 1) {
            const rx = ((i * 97 + timeSec * 130) % (mw + 60)) - 30;
            const ry = ((i * 71 + timeSec * 290) % (mh + 60)) - 30;
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.26)' : 'rgba(232, 121, 249, 0.24)';
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 8, ry + 18);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Pass 2: smoke, shockwaves, debris & kill flair over tanks and bushes
      for (let i = 0; i < particlesRef.current.length; i += 1) {
        const p = particlesRef.current[i];
        if (p.layer !== 'over' || p.shape === 'fire' || p.shape === 'spark') continue;
        renderParticle(ctx, p, timeSec);
      }

      // Pass 3: glowing additive fireballs & hot spark streaks shining through smoke
      for (let i = 0; i < particlesRef.current.length; i += 1) {
        const p = particlesRef.current[i];
        if (p.layer !== 'over' || (p.shape !== 'fire' && p.shape !== 'spark')) continue;
        renderParticle(ctx, p, timeSec);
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

      // "The Night" pitch-black narrow vision mask: centered on tank(s), wide enough to see only the nearest wall
      if (activeTheme === 'the_night') {
        const mw = renderWorld.maze.width;
        const mh = renderWorld.maze.height;
        const cs = renderWorld.maze.cellSize;
        if (!fogCacheRef.current) {
          fogCacheRef.current = document.createElement('canvas');
        }
        const fogCanvas = fogCacheRef.current;
        if (fogCanvas.width !== mw || fogCanvas.height !== mh) {
          fogCanvas.width = mw;
          fogCanvas.height = mh;
        }
        const fCtx = fogCanvas.getContext('2d');
        if (fCtx) {
          fCtx.globalCompositeOperation = 'source-over';
          fCtx.clearRect(0, 0, mw, mh);
          fCtx.fillStyle = 'rgba(2, 3, 6, 0.992)';
          fCtx.fillRect(0, 0, mw, mh);

          // Determine vision centers: focused alive tank in Solo/LAN, or all alive tanks on shared-screen local/TV
          const focusedAlive = focusId
            ? renderWorld.tanks.find((tk) => tk.id === focusId && tk.alive)
            : undefined;
          const visionTanks = focusedAlive
            ? [focusedAlive]
            : renderWorld.tanks.filter((tk) => tk.alive);

          const visionOuter = cs * 1.24; // ~104px: tank + closest adjacent wall only
          fCtx.globalCompositeOperation = 'destination-out';
          for (let i = 0; i < visionTanks.length; i += 1) {
            const vt = visionTanks[i];
            const g = fCtx.createRadialGradient(
              vt.x,
              vt.y,
              cs * 0.14,
              vt.x,
              vt.y,
              visionOuter
            );
            g.addColorStop(0, 'rgba(0, 0, 0, 1)');
            g.addColorStop(0.52, 'rgba(0, 0, 0, 0.96)');
            g.addColorStop(0.78, 'rgba(0, 0, 0, 0.52)');
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            fCtx.fillStyle = g;
            fCtx.beginPath();
            fCtx.arc(vt.x, vt.y, visionOuter, 0, Math.PI * 2);
            fCtx.fill();
          }

          // Subtle brief glow where explosions burn in the dark
          for (let i = 0; i < burningSitesRef.current.length; i += 1) {
            const bs = burningSitesRef.current[i];
            const br = 44 * clamp01(bs.life / bs.maxLife);
            if (br < 8) continue;
            const bg = fCtx.createRadialGradient(bs.x, bs.y, 4, bs.x, bs.y, br);
            bg.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
            bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            fCtx.fillStyle = bg;
            fCtx.beginPath();
            fCtx.arc(bs.x, bs.y, br, 0, Math.PI * 2);
            fCtx.fill();
          }
          fCtx.globalCompositeOperation = 'source-over';
          ctx.drawImage(fogCanvas, 0, 0);

          // Delicate cold moonlight halo around each tank's sight circle
          ctx.save();
          for (let i = 0; i < visionTanks.length; i += 1) {
            const vt = visionTanks[i];
            const moonRim = ctx.createRadialGradient(
              vt.x,
              vt.y,
              cs * 0.65,
              vt.x,
              vt.y,
              visionOuter
            );
            moonRim.addColorStop(0, 'rgba(203, 213, 225, 0)');
            moonRim.addColorStop(0.55, 'rgba(148, 163, 184, 0.08)');
            moonRim.addColorStop(1, 'rgba(2, 3, 6, 0)');
            ctx.fillStyle = moonRim;
            ctx.beginPath();
            ctx.arc(vt.x, vt.y, visionOuter, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      ctx.restore();

      // Subtle fading biome label when a special themed round starts
      if (biomeBannerRef.current && currMode !== 'attract') {
        const b = biomeBannerRef.current;
        const alpha = b.life > 0.6 ? 1 : clamp01(b.life / 0.6);
        const isDarkBanner = activeTheme === 'the_night' || activeTheme === 'cyberpunk';
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.globalAlpha = alpha * 0.94;
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(b.text).width;
        const bw = tw + 26;
        const bh = 28;
        const bx = (viewW - bw) / 2;
        const by = compactView ? 48 : 66;
        ctx.fillStyle = isDarkBanner ? '#0B0F19' : '#FAF8F4';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.color;
        ctx.textAlign = 'center';
        ctx.fillText(b.text, viewW / 2, by + 18);
        ctx.restore();
      }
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
  } else if (type === 'EMP') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'TELEPORT') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6.5, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6.5, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#F0ABFC';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'OVERDRIVE') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -8.2);
    ctx.lineTo(2.4, -2.2);
    ctx.lineTo(8.2, -2.2);
    ctx.lineTo(3.4, 1.6);
    ctx.lineTo(5.2, 7.6);
    ctx.lineTo(0, 4);
    ctx.lineTo(-5.2, 7.6);
    ctx.lineTo(-3.4, 1.6);
    ctx.lineTo(-8.2, -2.2);
    ctx.lineTo(-2.4, -2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function traceSmoothClosedPath(
  ctx: CanvasRenderingContext2D,
  pts: OrganicPoint[]
): void {
  if (pts.length < 3) return;
  const last = pts[pts.length - 1];
  const first = pts[0];
  ctx.beginPath();
  ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
  for (let i = 0; i < pts.length; i += 1) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
  }
  ctx.closePath();
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
