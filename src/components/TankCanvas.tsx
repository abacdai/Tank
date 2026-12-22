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
  touchPlayerCount?: number;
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
    banner: 'Sa mạc · Vùng cát làm chậm',
    accent: '#B45309',
  },
  swamp: {
    backdrop: '#C6D1B4',
    floor: '#DAE3C9',
    grid: '#C2CFA9',
    wall: '#344731',
    banner: 'Đầm lầy · Cây xuyên qua & nước ngập',
    accent: '#15803D',
  },
  ice: {
    backdrop: '#C6E0F2',
    floor: '#D8EEFB',
    grid: 'rgba(125, 211, 252, 0.38)',
    wall: '#2D6C94',
    banner: 'Băng tuyết · Toàn bản đồ trơn trượt',
    accent: '#0284C7',
  },
  factory: {
    backdrop: '#D2D8DE',
    floor: '#E5E9EE',
    grid: '#CBD3DC',
    wall: '#2C3540',
    banner: 'Trạm năng lượng · Thảm tăng tốc',
    accent: '#0891B2',
  },
  cyberpunk: {
    backdrop: '#090D18',
    floor: '#12182B',
    grid: 'rgba(34, 211, 238, 0.14)',
    wall: '#0F172A',
    banner: 'Cyberpunk · Thành phố tương lai & mini box',
    accent: '#22D3EE',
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

        // Subtle desert sand ripples across background
        if (theme === 'desert') {
          fCtx.strokeStyle = 'rgba(180, 128, 60, 0.14)';
          fCtx.lineWidth = 2;
          for (let y = 30; y < height; y += 76) {
            fCtx.beginPath();
            fCtx.moveTo(0, y);
            for (let x = 0; x <= width; x += 60) {
              fCtx.quadraticCurveTo(x + 30, y + (x % 120 === 0 ? -7 : 7), x + 60, y);
            }
            fCtx.stroke();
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
          fCtx.strokeStyle = 'rgba(14, 116, 144, 0.16)';
          fCtx.lineWidth = 1.4;
          fCtx.lineCap = 'round';
          for (let k = 0; k < 10; k += 1) {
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
          fCtx.strokeStyle = 'rgba(217, 70, 239, 0.22)';
          fCtx.lineWidth = 1.6;
          for (let gx = cellSize; gx < width; gx += cellSize * 2) {
            fCtx.beginPath();
            fCtx.moveTo(gx, 0);
            fCtx.lineTo(gx, height);
            fCtx.stroke();
          }
          fCtx.fillStyle = 'rgba(34, 211, 238, 0.28)';
          for (let gx = cellSize; gx < width; gx += cellSize) {
            for (let gy = cellSize; gy < height; gy += cellSize) {
              fCtx.fillRect(gx - 2, gy - 2, 4, 4);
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
                ? 'rgba(20, 36, 18, 0.3)'
                : theme === 'cyberpunk'
                  ? 'rgba(8, 145, 178, 0.28)'
                  : 'rgba(28, 32, 38, 0.16)';
        wCtx.fillStyle = shadowColor;
        for (let i = 0; i < walls.length; i += 1) {
          const w = walls[i];
          wCtx.fillRect(w.x + 2, w.y + 3, w.w, w.h);
        }

        if (theme === 'desert') {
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

        ctx.fillStyle = activeTheme === 'cyberpunk' ? '#1E293B' : '#FFFFFF';
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-16, -16, 32, 32, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = activeTheme === 'cyberpunk' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(28, 32, 38, 0.22)';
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
            : activeTheme === 'cyberpunk'
              ? 'rgba(15, 23, 42, 0.85)'
              : 'rgba(247, 244, 237, 0.82)';
          const tw = ctx.measureText(label).width;
          ctx.fillRect(tank.x - tw / 2 - 5, labelY - 10, tw + 10, 14);
          ctx.fillStyle = tank.onThrone
            ? '#FEF08A'
            : activeTheme === 'cyberpunk'
              ? '#E2E8F0'
              : '#1C2026';
          ctx.fillText(label, tank.x, labelY);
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

      // Subtle fading biome label when a special themed round starts
      if (biomeBannerRef.current && currMode !== 'attract') {
        const b = biomeBannerRef.current;
        const alpha = b.life > 0.6 ? 1 : clamp01(b.life / 0.6);
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.globalAlpha = alpha * 0.94;
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        const tw = ctx.measureText(b.text).width;
        const bw = tw + 26;
        const bh = 28;
        const bx = (viewW - bw) / 2;
        const by = compactView ? 48 : 66;
        ctx.fillStyle = '#FAF8F4';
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
