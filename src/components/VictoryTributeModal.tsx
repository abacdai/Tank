import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, SkipForward, Trophy } from 'lucide-react';
import type {
  ClientInputState,
  GameWorldState,
  MazeData,
  TankState,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import {
  TANK_RADIUS,
  TANK_SPEED,
  WALL_THICKNESS,
  stepTankMovement,
} from '../shared/tankEngine.ts';
import { soundFx } from '../utils/soundFx.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';
import { TankSkinBadge } from './TankSkinBadge.tsx';
import { TouchControls } from './TouchControls.tsx';
import { computeMultiplayerTouchLayout } from './touchLayout.ts';
import {
  drawCutBarrelStub,
  drawPoopDamageOverlay,
  drawRoyalCrown,
  drawSmilingPoop,
  drawThroneDais,
} from './tributeArt.ts';

interface VictoryTributeModalProps {
  world: GameWorldState;
  isLocalMulti: boolean;
  localTankId?: string | null;
  showTouchControls?: boolean;
  canRematch: boolean;
  rematchLabel: string;
  waitingText?: string;
  backLabel: string;
  onRematch: () => void;
  onBack: () => void;
}

interface ShitMissile {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  targetId: string;
  wobble: number;
}

interface SplatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  color: string;
}

const ARENA_W = 960;
const ARENA_H = 580;
const FIXED_DT = 1 / 60;
const SHIT_MISSILE_SPEED = TANK_SPEED * 1.16; // Slightly faster than tanks: slow relentless chase!
const SHIT_MISSILE_TURN_RATE = 3.6; // rad/s smooth missile arc

const SLOT_KEYS: Array<{
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  fire: string[];
}> = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['Space'] },
  {
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    fire: ['Enter', 'Slash'],
  },
  { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], fire: ['KeyO', 'KeyU'] },
  { up: ['KeyT'], down: ['KeyG'], left: ['KeyF'], right: ['KeyH'], fire: ['KeyY', 'KeyR'] },
];

const EMPTY_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

function createOpenTributeMaze(): MazeData {
  const wt = WALL_THICKNESS;
  return {
    cols: 12,
    rows: 7,
    cellSize: 80,
    wallThickness: wt,
    width: ARENA_W,
    height: ARENA_H,
    hWalls: [],
    vWalls: [],
    walls: [
      { x: 0, y: 0, w: ARENA_W, h: wt },
      { x: 0, y: ARENA_H - wt, w: ARENA_W, h: wt },
      { x: 0, y: 0, w: wt, h: ARENA_H },
      { x: ARENA_W - wt, y: 0, w: wt, h: ARENA_H },
    ],
    theme: 'throne',
    zones: [],
  };
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function VictoryTributeModal({
  world,
  isLocalMulti,
  localTankId = null,
  showTouchControls = false,
  canRematch,
  rematchLabel,
  waitingText,
  backLabel,
  onRematch,
  onBack,
}: VictoryTributeModalProps) {
  // Freeze match snapshot once so ongoing remote updates never reset or jitter the tribute arena
  const [matchWorld] = useState(world);
  const [stage, setStage] = useState<'intro' | 'chase' | 'cutscene'>('intro');
  const [introProgress, setIntroProgress] = useState(0);
  const [remainingCount, setRemainingCount] = useState<number>(() =>
    Math.max(0, matchWorld.tanks.length - 1)
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchInputsRef = useRef<ClientInputState[]>([
    { ...EMPTY_INPUT },
    { ...EMPTY_INPUT },
    { ...EMPTY_INPUT },
    { ...EMPTY_INPUT },
  ]);
  const clickFireRef = useRef(false);

  const { winnerTank, loserTanks } = useMemo(() => {
    const sorted = [...matchWorld.tanks].sort((a, b) => b.score - a.score);
    let win = sorted[0];
    if (matchWorld.matchWinnerId) {
      const direct = matchWorld.tanks.find((t) => t.id === matchWorld.matchWinnerId);
      if (direct) {
        win = direct;
      } else if (matchWorld.matchWinnerId === 'red' || matchWorld.matchWinnerId === 'blue') {
        const teamSorted = sorted.filter((t) => t.team === matchWorld.matchWinnerId);
        if (teamSorted.length > 0) win = teamSorted[0];
      }
    }
    const losers = matchWorld.tanks.filter((t) => t.id !== win?.id);
    return { winnerTank: win, loserTanks: losers };
  }, [matchWorld]);

  const humanCount = useMemo(
    () => Math.max(1, matchWorld.tanks.filter((t) => !t.isBot).length),
    [matchWorld]
  );

  const canControlWinner =
    !!winnerTank &&
    (isLocalMulti ? !winnerTank.isBot : winnerTank.id === (localTankId ?? winnerTank.id));

  // Intro beat: clearly announce the winner, why the match ended, and transition into Map Tri An
  useEffect(() => {
    if (stage !== 'intro') return;
    if (!winnerTank) {
      setStage('cutscene');
      return;
    }

    const INTRO_DURATION_MS = 3800;
    const startMs = performance.now();
    soundFx.playRoundWin();

    let timerId = 0;
    const tickProgress = () => {
      const elapsed = performance.now() - startMs;
      const pct = Math.min(1, elapsed / INTRO_DURATION_MS);
      setIntroProgress(pct);
      if (pct >= 1) {
        setStage(loserTanks.length === 0 ? 'cutscene' : 'chase');
        return;
      }
      timerId = window.setTimeout(tickProgress, 40);
    };
    timerId = window.setTimeout(tickProgress, 40);

    return () => window.clearTimeout(timerId);
  }, [stage, winnerTank, loserTanks.length]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
      touchInputsRef.current = [
        { ...EMPTY_INPUT },
        { ...EMPTY_INPUT },
        { ...EMPTY_INPUT },
        { ...EMPTY_INPUT },
      ];
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Real-physics Stage 1 (Chase) & Stage 2 (Cutscene) animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !winnerTank) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maze = createOpenTributeMaze();

    if (stage === 'intro') {
      const INTRO_W = 640;
      const INTRO_H = 260;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(INTRO_W * dpr);
      canvas.height = Math.floor(INTRO_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sparks = Array.from({ length: 34 }, (_, i) => {
        const angle = (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 145;
        return {
          x: INTRO_W / 2,
          y: INTRO_H * 0.56,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 3 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 8,
          color: ['#FACC15', '#FEF08A', '#FB923C', '#EF4444', '#FFFFFF'][i % 5],
        };
      });

      const startMs = performance.now();
      let lastMs = startMs;
      let rafId = 0;

      const renderIntro = (now: number) => {
        rafId = requestAnimationFrame(renderIntro);
        const dt = Math.min(Math.max((now - lastMs) / 1000, 0.001), 0.05);
        lastMs = now;
        const t = (now - startMs) / 1000;

        ctx.clearRect(0, 0, INTRO_W, INTRO_H);

        // Warm golden spotlight bloom
        const glowAlpha = Math.min(1, t / 0.45);
        const glow = ctx.createRadialGradient(
          INTRO_W / 2,
          INTRO_H * 0.58,
          12,
          INTRO_W / 2,
          INTRO_H * 0.58,
          230
        );
        glow.addColorStop(0, `rgba(250, 204, 21, ${0.34 * glowAlpha})`);
        glow.addColorStop(0.55, `rgba(245, 158, 11, ${0.12 * glowAlpha})`);
        glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, INTRO_W, INTRO_H);

        // Rotating sunburst rays
        ctx.save();
        ctx.translate(INTRO_W / 2, INTRO_H * 0.58);
        ctx.rotate(t * 0.28);
        ctx.globalAlpha = 0.22 * glowAlpha;
        for (let r = 0; r < 10; r += 1) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-18, -220);
          ctx.lineTo(18, -220);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Expanding shockwave ring on arrival
        if (t < 1.15) {
          const ringP = Math.min(1, t / 1.0);
          const ease = 1 - Math.pow(1 - ringP, 3);
          ctx.save();
          ctx.beginPath();
          ctx.arc(INTRO_W / 2, INTRO_H * 0.58, 28 + ease * 150, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - ringP) * 0.75})`;
          ctx.lineWidth = 4 * (1 - ringP * 0.7);
          ctx.stroke();
          ctx.restore();
        }

        // Winning tank drives smoothly onto center stage
        const tankP = Math.min(1, t / 0.55);
        const tankEase = 1 - Math.pow(1 - tankP, 3);
        const tankX = INTRO_W * 0.12 + (INTRO_W * 0.38) * tankEase;
        const tankY = INTRO_H * 0.6 + Math.sin(t * 2.8) * (tankP >= 1 ? 2.5 : 0);
        const winPal = TANK_PALETTES[winnerTank.color];

        // Ground shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(tankX, tankY + 34, 58, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(tankX, tankY);
        ctx.scale(2.05, 2.05);
        ctx.rotate(tankP >= 1 ? Math.sin(t * 1.4) * 0.1 : 0);
        drawTankVehicle(ctx, winnerTank.skinId ?? 'classic', winPal, 0, null, t);
        ctx.restore();

        // Crown drops with a crisp spring bounce after tank settles
        if (t > 0.32) {
          const ct = Math.min(1, (t - 0.32) / 0.62);
          // Smooth overshoot bounce easing
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const bounce = 1 + c3 * Math.pow(ct - 1, 3) + c1 * Math.pow(ct - 1, 2);
          const crownY = tankY - 120 + 68 * bounce;
          ctx.save();
          drawRoyalCrown(ctx, tankX, crownY, 1.38, t);
          ctx.restore();
        }

        // Confetti burst emitted once crown lands
        if (t > 0.55) {
          for (const s of sparks) {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 190 * dt;
            s.vx *= 0.985;
            s.rot += s.vRot * dt;
            const alpha = Math.max(0, 1 - (t - 0.55) / 2.6);
            if (alpha <= 0) continue;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.fillStyle = s.color;
            ctx.fillRect(-s.size / 2, -s.size / 3, s.size, s.size * 0.66);
            ctx.restore();
          }
        }
      };

      rafId = requestAnimationFrame(renderIntro);
      return () => cancelAnimationFrame(rafId);
    }

    if (stage === 'chase') {
      const winnerId = winnerTank.id;
      const hitIds = new Set<string>();
      const missiles: ShitMissile[] = [];
      const particles: SplatParticle[] = [];

      // Map human slots cleanly (0..3) so local multi controls match the exact match players
      const slotByTankId = new Map<string, number>();
      let nextHumanSlot = 0;
      matchWorld.tanks.forEach((t, idx) => {
        if (isLocalMulti && !t.isBot) {
          slotByTankId.set(t.id, Math.min(3, nextHumanSlot));
          nextHumanSlot += 1;
        } else {
          slotByTankId.set(t.id, Math.min(3, idx));
        }
      });

      const tanks: TankState[] = matchWorld.tanks.map((t) => {
        const isWin = t.id === winnerId;
        const lIdx = loserTanks.findIndex((l) => l.id === t.id);
        const totalLosers = Math.max(1, loserTanks.length);
        const startY =
          totalLosers === 1
            ? ARENA_H / 2
            : 110 + (lIdx / (totalLosers - 1)) * (ARENA_H - 220);

        return {
          id: t.id,
          name: t.name,
          color: t.color,
          skinId: t.skinId ?? 'classic',
          avatarId: t.avatarId,
          team: t.team,
          x: isWin ? 140 : ARENA_W - 150 - (lIdx % 2) * 58,
          y: isWin ? ARENA_H / 2 : startY,
          angle: isWin ? 0 : Math.PI,
          vx: 0,
          vy: 0,
          alive: true,
          score: t.score,
          isBot: t.isBot,
          botDifficulty: t.botDifficulty,
          activePowerUp: null,
          powerUpAmmo: 0,
          hasShield: false,
          maxBullets: 5,
          cooldown: 0.35,
          recoil: 0,
          invulnerableTimer: 0,
          speedTimer: 0,
          sandSink: 0,
        };
      });

      const fireShitMissile = (shooter: TankState) => {
        const targets = tanks.filter((t) => t.id !== winnerId && !hitIds.has(t.id));
        if (targets.length === 0) return;
        const target = targets.sort(
          (a, b) =>
            Math.hypot(a.x - shooter.x, a.y - shooter.y) -
            Math.hypot(b.x - shooter.x, b.y - shooter.y)
        )[0];

        const launchAngle = shooter.angle;
        shooter.recoil = 1;
        shooter.cooldown = 0.85;
        missiles.push({
          x: shooter.x + Math.cos(launchAngle) * 28,
          y: shooter.y + Math.sin(launchAngle) * 28,
          angle: launchAngle,
          vx: Math.cos(launchAngle) * SHIT_MISSILE_SPEED,
          vy: Math.sin(launchAngle) * SHIT_MISSILE_SPEED,
          targetId: target.id,
          wobble: Math.random() * Math.PI * 2,
        });
        soundFx.playShot(shooter.skinId);
      };

      const readHumanInput = (slot: number, allowDualKeys: boolean): ClientInputState => {
        const keys = keysRef.current;
        const touch = touchInputsRef.current[slot] ?? EMPTY_INPUT;
        const s = SLOT_KEYS[slot] ?? SLOT_KEYS[0];
        if (allowDualKeys) {
          const sAlt = SLOT_KEYS[1];
          return {
            up: s.up.some((k) => keys.has(k)) || sAlt.up.some((k) => keys.has(k)) || touch.up,
            down:
              s.down.some((k) => keys.has(k)) || sAlt.down.some((k) => keys.has(k)) || touch.down,
            left:
              s.left.some((k) => keys.has(k)) || sAlt.left.some((k) => keys.has(k)) || touch.left,
            right:
              s.right.some((k) => keys.has(k)) ||
              sAlt.right.some((k) => keys.has(k)) ||
              touch.right,
            fire:
              s.fire.some((k) => keys.has(k)) || sAlt.fire.some((k) => keys.has(k)) || touch.fire,
            joyX: touch.joyX ?? 0,
            joyY: touch.joyY ?? 0,
          };
        }
        return {
          up: s.up.some((k) => keys.has(k)) || touch.up,
          down: s.down.some((k) => keys.has(k)) || touch.down,
          left: s.left.some((k) => keys.has(k)) || touch.left,
          right: s.right.some((k) => keys.has(k)) || touch.right,
          fire: s.fire.some((k) => keys.has(k)) || touch.fire,
          joyX: touch.joyX ?? 0,
          joyY: touch.joyY ?? 0,
        };
      };

      // Smooth steering AI (uses real joyX/joyY fed to stepTankMovement — NEVER snaps position or angle!)
      const computeAiInput = (t: TankState, timeSec: number): ClientInputState => {
        const isWin = t.id === winnerId;
        if (isWin) {
          const targets = tanks.filter((x) => x.id !== winnerId && !hitIds.has(x.id));
          if (targets.length === 0) return EMPTY_INPUT;
          const nearest = targets.sort(
            (a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)
          )[0];
          const dx = nearest.x - t.x;
          const dy = nearest.y - t.y;
          const d = Math.hypot(dx, dy) || 1;
          return {
            ...EMPTY_INPUT,
            joyX: d > 190 ? dx / d : (dx / d) * 0.28,
            joyY: d > 190 ? dy / d : (dy / d) * 0.28,
            fire: d < 520 && missiles.length === 0,
          };
        }

        // Smooth circular evasion around arena center biased gently away from closest shit missile
        const cx = ARENA_W / 2;
        const cy = ARENA_H / 2;
        const threat =
          missiles
            .filter((m) => m.targetId === t.id)
            .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0] ??
          tanks.find((x) => x.id === winnerId)!;

        // Smooth orbit vector keeps bot moving fluidly around the hall instead of corner-oscillating
        const ox = t.x - cx;
        const oy = t.y - cy;
        const orbitDir = (slotByTankId.get(t.id) ?? 0) % 2 === 0 ? 1 : -1;
        const tangX = -oy * orbitDir;
        const tangY = ox * orbitDir;
        const tangLen = Math.hypot(tangX, tangY) || 1;

        const awayX = t.x - threat.x;
        const awayY = t.y - threat.y;
        const awayLen = Math.hypot(awayX, awayY) || 1;

        const margin = 120;
        const wallPullX =
          t.x < margin ? (margin - t.x) / margin : t.x > ARENA_W - margin ? -((t.x - (ARENA_W - margin)) / margin) : 0;
        const wallPullY =
          t.y < margin ? (margin - t.y) / margin : t.y > ARENA_H - margin ? -((t.y - (ARENA_H - margin)) / margin) : 0;

        const drift = Math.sin(timeSec * 0.9 + (slotByTankId.get(t.id) ?? 0)) * 0.22;
        let gx = (tangX / tangLen) * 0.72 + (awayX / awayLen) * 0.45 + wallPullX * 1.4 + drift;
        let gy = (tangY / tangLen) * 0.72 + (awayY / awayLen) * 0.45 + wallPullY * 1.4;
        const gLen = Math.hypot(gx, gy) || 1;
        gx /= gLen;
        gy /= gLen;

        return {
          ...EMPTY_INPUT,
          joyX: gx * 0.94,
          joyY: gy * 0.94,
          fire: false,
        };
      };

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewW = canvas.clientWidth || window.innerWidth;
        const viewH = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.max(1, Math.floor(viewW * dpr));
        canvas.height = Math.max(1, Math.floor(viewH * dpr));
      };
      resize();
      window.addEventListener('resize', resize);

      let timeSec = 0;
      let lastTime = performance.now();
      let acc = 0;
      let shake = 0;
      let finishTimer: number | null = null;
      let botAutoFireTimer = 0.9;
      let trailTimer = 0;
      let rafId = 0;

      const stepFixed = (dt: number) => {
        timeSec += dt;
        const winner = tanks.find((t) => t.id === winnerId)!;

        // 1. Step every tank using the REAL stepTankMovement physics engine
        for (const t of tanks) {
          if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
          if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);

          if (hitIds.has(t.id)) {
            t.vx = 0;
            t.vy = 0;
            continue;
          }

          let inp: ClientInputState;
          if (isLocalMulti && !t.isBot) {
            // Exact per-player keyboard/touch slot — ZERO AI hijacking!
            inp = readHumanInput(slotByTankId.get(t.id) ?? 0, false);
          } else if (!isLocalMulti && t.id === (localTankId ?? winnerId) && !t.isBot) {
            // Solo / Online / Royale: local player drives their own tank smoothly (WASD or Arrows + touch)
            inp = readHumanInput(0, true);
          } else {
            // Bots / remote non-local players use smooth joystick-steered AI
            inp = computeAiInput(t, timeSec);
          }

          stepTankMovement(t, inp, maze, dt, []);

          // Only the crowned winner tank can shoot homing "shit" missiles!
          if (t.id === winnerId) {
            const wantFire = inp.fire || clickFireRef.current;
            clickFireRef.current = false;
            const aliveTargets = tanks.filter((x) => x.id !== winnerId && !hitIds.has(x.id));
            if (wantFire && t.cooldown <= 0 && aliveTargets.length > 0) {
              fireShitMissile(t);
              botAutoFireTimer = 1.6;
            } else if (
              aliveTargets.length > 0 &&
              missiles.length === 0 &&
              (t.isBot || (!isLocalMulti && t.id !== localTankId))
            ) {
              botAutoFireTimer -= dt;
              if (botAutoFireTimer <= 0 && t.cooldown <= 0) {
                fireShitMissile(t);
                botAutoFireTimer = 1.8;
              }
            }
          }
        }

        // 2. Smooth tank-vs-tank separation
        for (let i = 0; i < tanks.length; i += 1) {
          const a = tanks[i];
          for (let j = i + 1; j < tanks.length; j += 1) {
            const b = tanks[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minD = TANK_RADIUS * 2;
            const dSq = dx * dx + dy * dy;
            if (dSq < minD * minD && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              const push = (minD - d) * 0.5;
              const nx = dx / d;
              const ny = dy / d;
              const minX = WALL_THICKNESS + TANK_RADIUS;
              const maxX = ARENA_W - WALL_THICKNESS - TANK_RADIUS;
              const minY = WALL_THICKNESS + TANK_RADIUS;
              const maxY = ARENA_H - WALL_THICKNESS - TANK_RADIUS;
              if (!hitIds.has(a.id)) {
                a.x = Math.max(minX, Math.min(maxX, a.x - nx * push));
                a.y = Math.max(minY, Math.min(maxY, a.y - ny * push));
              }
              if (!hitIds.has(b.id)) {
                b.x = Math.max(minX, Math.min(maxX, b.x + nx * push));
                b.y = Math.max(minY, Math.min(maxY, b.y + ny * push));
              }
            }
          }
        }

        // 3. Step homing smiling "shit" missiles — NEVER vanish until they hit a target!
        trailTimer -= dt;
        const emitTrail = trailTimer <= 0;
        if (emitTrail) trailTimer = 0.07;

        for (let i = missiles.length - 1; i >= 0; i -= 1) {
          const m = missiles[i];
          m.wobble += dt * 10;

          let target = tanks.find((t) => t.id === m.targetId && !hitIds.has(t.id));
          if (!target) {
            target = tanks.find((t) => t.id !== winnerId && !hitIds.has(t.id));
            if (!target) {
              missiles.splice(i, 1);
              continue;
            }
            m.targetId = target.id;
          }

          const dx = target.x - m.x;
          const dy = target.y - m.y;
          const dist = Math.hypot(dx, dy);

          // Smooth missile angle steering
          const desiredAngle = Math.atan2(dy, dx);
          const diff = normalizeAngle(desiredAngle - m.angle);
          const maxTurn = SHIT_MISSILE_TURN_RATE * dt;
          if (Math.abs(diff) <= maxTurn) {
            m.angle = desiredAngle;
          } else {
            m.angle = normalizeAngle(m.angle + Math.sign(diff) * maxTurn);
          }

          m.vx = Math.cos(m.angle) * SHIT_MISSILE_SPEED;
          m.vy = Math.sin(m.angle) * SHIT_MISSILE_SPEED;
          m.x = Math.max(WALL_THICKNESS + 10, Math.min(ARENA_W - WALL_THICKNESS - 10, m.x + m.vx * dt));
          m.y = Math.max(WALL_THICKNESS + 10, Math.min(ARENA_H - WALL_THICKNESS - 10, m.y + m.vy * dt));

          if (emitTrail && particles.length < 180) {
            particles.push({
              x: m.x - Math.cos(m.angle) * 10,
              y: m.y - Math.sin(m.angle) * 10,
              vx: (Math.random() - 0.5) * 20,
              vy: (Math.random() - 0.5) * 20,
              life: 0.42,
              maxLife: 0.42,
              size: 4 + Math.random() * 2.5,
              color: Math.random() < 0.5 ? '#8B5434' : 'rgba(132, 108, 42, 0.55)',
            });
          }

          if (dist <= TANK_RADIUS + 13) {
            hitIds.add(target.id);
            missiles.splice(i, 1);
            shake = 8;
            soundFx.playExplosion(winner.skinId);
            for (let p = 0; p < 18; p += 1) {
              const ang = (p / 18) * Math.PI * 2 + Math.random() * 0.2;
              const spd = 45 + Math.random() * 100;
              particles.push({
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0.72,
                maxLife: 0.72,
                size: 3.5 + Math.random() * 4.5,
                color: p % 3 === 0 ? '#451A03' : '#7C4A2D',
              });
            }
            const left = tanks.filter((x) => x.id !== winnerId && !hitIds.has(x.id)).length;
            setRemainingCount(left);
            if (left === 0 && finishTimer === null) {
              finishTimer = 1.5;
            }
          }
        }

        // 4. Particles
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
        }

        shake = Math.max(0, shake - dt * 26);

        if (finishTimer !== null) {
          finishTimer -= dt;
          if (finishTimer <= 0) {
            setStage('cutscene');
          }
        }
      };

      const render = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewW = canvas.width / dpr;
        const viewH = canvas.height / dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Backdrop
        ctx.fillStyle = '#2C1810';
        ctx.fillRect(0, 0, viewW, viewH);

        const touchPlayers = showTouchControls && isLocalMulti ? Math.min(4, humanCount) : 0;
        const touchInsets =
          touchPlayers >= 2
            ? computeMultiplayerTouchLayout(touchPlayers, viewW, viewH).canvasInsets
            : null;
        const padLeft = touchInsets ? Math.max(16, touchInsets.left) : 16;
        const padRight = touchInsets ? Math.max(16, touchInsets.right) : 16;
        const padTop = touchInsets ? Math.max(58, touchInsets.top) : 58;
        const padBottom = touchInsets
          ? Math.max(20, touchInsets.bottom)
          : showTouchControls
            ? 20
            : 16;
        const availW = Math.max(200, viewW - padLeft - padRight);
        const availH = Math.max(160, viewH - padTop - padBottom);
        const scale = Math.min(availW / ARENA_W, availH / ARENA_H);
        const ox = padLeft + (availW - ARENA_W * scale) / 2 + (Math.random() - 0.5) * shake;
        const oy = padTop + (availH - ARENA_H * scale) / 2 + (Math.random() - 0.5) * shake;

        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);

        // Royal marble hall floor
        ctx.fillStyle = '#F7EFE2';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.14)';
        ctx.lineWidth = 1.5;
        for (let gx = 80; gx < ARENA_W; gx += 80) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, ARENA_H);
          ctx.stroke();
        }
        for (let gy = 80; gy < ARENA_H; gy += 80) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(ARENA_W, gy);
          ctx.stroke();
        }

        // Royal crimson carpet accent
        ctx.fillStyle = 'rgba(153, 27, 27, 0.12)';
        ctx.fillRect(0, ARENA_H / 2 - 48, ARENA_W, 96);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ARENA_W / 2, ARENA_H / 2, 86, 0, Math.PI * 2);
        ctx.stroke();

        // Outer royal border walls
        ctx.fillStyle = '#451A03';
        for (const w of maze.walls) {
          ctx.fillRect(w.x, w.y, w.w, w.h);
        }
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(
          WALL_THICKNESS / 2,
          WALL_THICKNESS / 2,
          ARENA_W - WALL_THICKNESS,
          ARENA_H - WALL_THICKNESS
        );

        // Splat & missile trail particles
        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Tanks
        for (const t of tanks) {
          const isWin = t.id === winnerId;
          const isPooped = hitIds.has(t.id);
          const pal = TANK_PALETTES[t.color];
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.save();
          ctx.rotate(t.angle);
          if (isPooped) ctx.globalAlpha = 0.82;
          drawTankVehicle(ctx, t.skinId ?? 'classic', pal, t.recoil, null, timeSec);
          if (!isWin) drawCutBarrelStub(ctx);
          ctx.restore();

          if (isWin) {
            drawRoyalCrown(ctx, 0, -28, 0.96, timeSec);
          } else if (isPooped) {
            drawPoopDamageOverlay(ctx, 0, 0, timeSec);
          }
          ctx.restore();
        }

        // Homing smiling "shit" missiles
        for (const m of missiles) {
          const bob = Math.sin(m.wobble) * 2.2;
          drawSmilingPoop(ctx, m.x, m.y + bob, 1.06, timeSec, true);
        }

        ctx.restore();
      };

      const loop = (now: number) => {
        rafId = requestAnimationFrame(loop);
        const rawDt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
        lastTime = now;
        acc += rawDt;
        let steps = 0;
        while (acc >= FIXED_DT && steps < 4) {
          stepFixed(FIXED_DT);
          acc -= FIXED_DT;
          steps += 1;
        }
        render();
      };
      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }

    // Stage 2: Animated Royal Throne Cutscene!
    const CUT_W = 860;
    const CUT_H = 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(CUT_W * dpr);
    canvas.height = Math.floor(CUT_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const confetti: Confetti[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * CUT_W,
      y: Math.random() * CUT_H,
      vx: (Math.random() - 0.5) * 35,
      vy: 38 + Math.random() * 55,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 6,
      size: 4 + Math.random() * 5,
      color: ['#FACC15', '#EF4444', '#38BDF8', '#FEF08A', '#F97316'][
        Math.floor(Math.random() * 5)
      ],
    }));

    let timeSec = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const renderCutscene = (now: number) => {
      rafId = requestAnimationFrame(renderCutscene);
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      timeSec += dt;

      const bgGrad = ctx.createRadialGradient(CUT_W / 2, 170, 40, CUT_W / 2, CUT_H / 2, 520);
      bgGrad.addColorStop(0, '#5C2B12');
      bgGrad.addColorStop(0.55, '#33170A');
      bgGrad.addColorStop(1, '#1A0B04');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CUT_W, CUT_H);

      ctx.save();
      ctx.translate(CUT_W / 2, 185);
      ctx.rotate(timeSec * 0.12);
      for (let r = 0; r < 12; r += 1) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-26, -340);
        ctx.lineTo(26, -340);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(CUT_W / 2 - 140, 240, 280, CUT_H - 240);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.strokeRect(CUT_W / 2 - 134, 240, 268, CUT_H - 240);

      drawThroneDais(ctx, CUT_W / 2 - 86, 118, 172, 132);

      const winPal = TANK_PALETTES[winnerTank.color];
      ctx.save();
      ctx.translate(CUT_W / 2, 178 + Math.sin(timeSec * 2.2) * 2);
      ctx.scale(1.65, 1.65);
      ctx.save();
      ctx.rotate(Math.sin(timeSec * 1.1) * 0.22 + Math.PI / 2);
      drawTankVehicle(ctx, winnerTank.skinId ?? 'classic', winPal, 0, null, timeSec);
      ctx.restore();
      drawRoyalCrown(ctx, 0, -24, 0.92, timeSec);
      ctx.restore();

      const n = loserTanks.length;
      const maxRowW = Math.min(680, Math.max(240, n * 126));
      const rowY = 392;
      loserTanks.forEach((lt, idx) => {
        const lx =
          n === 1
            ? CUT_W / 2
            : CUT_W / 2 - maxRowW / 2 + (idx / (n - 1)) * maxRowW;
        const pal = TANK_PALETTES[lt.color];
        ctx.save();
        ctx.translate(lx, rowY);
        ctx.scale(1.22, 1.22);
        ctx.save();
        ctx.rotate(-Math.PI / 2);
        ctx.globalAlpha = 0.85;
        drawTankVehicle(ctx, lt.skinId ?? 'classic', pal, 0, null, timeSec);
        drawCutBarrelStub(ctx);
        ctx.restore();
        drawPoopDamageOverlay(ctx, 0, -2, timeSec + idx * 0.7);
        ctx.restore();

        ctx.fillStyle = 'rgba(254, 243, 199, 0.88)';
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lt.name, lx, rowY + 48);
      });

      for (const c of confetti) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vRot * dt;
        if (c.y > CUT_H + 20) {
          c.y = -15;
          c.x = Math.random() * CUT_W;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size * 0.55);
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(renderCutscene);
    return () => cancelAnimationFrame(rafId);
  }, [stage, matchWorld, winnerTank, loserTanks, isLocalMulti, localTankId, showTouchControls]);

  if (stage === 'intro') {
    const isTeamWin =
      matchWorld.matchWinnerId === 'red' || matchWorld.matchWinnerId === 'blue';
    const winningScore = isTeamWin
      ? matchWorld.teamScores?.[matchWorld.matchWinnerId === 'red' ? 'red' : 'blue'] ??
        winnerTank?.score ??
        0
      : winnerTank?.score ?? 0;
    const winName = matchWorld.matchWinnerName ?? winnerTank?.name ?? 'Người chiến thắng';
    const sortedRanks = [...matchWorld.tanks].sort((a, b) => b.score - a.score);
    const showTransitionCue = introProgress > 0.34;

    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1C120B]/88 p-4 backdrop-blur-[5px]">
        <div className="flex w-full max-w-xl flex-col items-center overflow-hidden rounded-3xl border border-[#F59E0B]/40 bg-[#2C1810]/95 px-5 pt-6 pb-5 text-center shadow-2xl sm:px-8 sm:pt-7">
          <p className="font-display text-xs font-bold tracking-[0.18em] text-[#FACC15] uppercase">
            Trận đấu kết thúc
          </p>

          <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-[#FEF3C7] sm:text-4xl">
            {winName} chiến thắng!
          </h2>

          <p className="mt-1.5 font-mono-tabular text-sm font-semibold text-[#FDE68A]/90">
            Đạt {winningScore} / {matchWorld.config.targetScore} điểm
          </p>

          <canvas
            ref={canvasRef}
            className="mt-1 h-[190px] w-full max-w-[460px] object-contain sm:h-[220px]"
          />

          {/* Compact final ranking strip so everyone sees how the match ended */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[#FEF3C7]/90">
            {sortedRanks.map((t, idx) => (
              <span key={t.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-mono-tabular font-bold text-[#FACC15]">
                  #{idx + 1}
                </span>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#FAF8F4' }}
                />
                <span className="max-w-[92px] truncate font-semibold">{t.name}</span>
                <span className="font-mono-tabular text-[#FDE68A]/80">{t.score}</span>
              </span>
            ))}
          </div>

          {/* Explains WHY the game transitions to Map Tri An */}
          <div
            className={`mt-5 w-full border-t border-[#F59E0B]/25 pt-4 transition-all duration-500 ${
              showTransitionCue
                ? 'translate-y-0 opacity-100'
                : 'translate-y-2 opacity-0'
            }`}
          >
            <div className="inline-flex items-center gap-2 font-display text-sm font-bold text-[#FEF08A] sm:text-base">
              <Trophy className="h-4 w-4 text-[#FACC15]" />
              <span>Chuyển sang Màn Tri Ân</span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#FEF3C7]/80">
              {loserTanks.length > 0
                ? `${winName} đeo vương miện đuổi bắn · Các xe còn lại chạy né đạn`
                : 'Chúc mừng nhà vô địch!'}
            </p>
          </div>

          {/* Progress bar + skip button */}
          <div className="mt-4 flex w-full items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#FACC15] transition-[width] duration-75 ease-linear"
                style={{ width: `${Math.round(introProgress * 100)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => setStage(loserTanks.length === 0 ? 'cutscene' : 'chase')}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FAF8F4] px-3 py-1.5 text-xs font-bold text-[#1C2026] transition-colors hover:bg-white"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Vào ngay</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'chase') {
    return (
      <div className="fixed inset-0 z-50 bg-[#2C1810]">
        <canvas
          ref={canvasRef}
          onClick={() => {
            if (canControlWinner) clickFireRef.current = true;
          }}
          className={`block h-full w-full ${canControlWinner ? 'cursor-crosshair' : ''}`}
        />

        {/* Minimal centered top banner + Skip button */}
        <div className="pointer-events-none fixed inset-x-0 top-2 z-40 flex items-center justify-center gap-2 px-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/50 bg-[#1A0B04]/85 px-3.5 py-1.5 text-[#FEF08A] shadow-lg">
            <Trophy className="h-4 w-4 text-[#FACC15]" />
            <span className="font-display text-xs font-bold sm:text-sm">
              Map Tri Ân · {matchWorld.matchWinnerName ?? winnerTank?.name}
            </span>
            <span className="rounded-full bg-[#FACC15]/20 px-2 py-0.5 font-mono-tabular text-[11px] font-bold">
              Còn {remainingCount}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStage('cutscene')}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/25 bg-[#FAF8F4]/95 px-3 py-1.5 text-xs font-bold text-[#1C2026] shadow-lg hover:bg-white"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>Bỏ qua</span>
          </button>
        </div>

        {/* Full-size normal TouchControls matching regular gameplay */}
        {showTouchControls && (
          <TouchControls
            onInputChange={(inp) => {
              touchInputsRef.current[0] = inp;
            }}
            onP2InputChange={(inp) => {
              touchInputsRef.current[1] = inp;
            }}
            onP3InputChange={(inp) => {
              touchInputsRef.current[2] = inp;
            }}
            onP4InputChange={(inp) => {
              touchInputsRef.current[3] = inp;
            }}
            playerCount={isLocalMulti ? Math.min(4, humanCount) : 1}
          />
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1C120B]/88 p-2 backdrop-blur-[2px] sm:p-4">
      <div className="flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#F59E0B]/70 bg-[#2C1810] shadow-2xl">
        <div className="relative w-full">
          <canvas
            ref={canvasRef}
            className="block h-auto max-h-[56dvh] w-full object-contain"
          />
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/70 bg-[#1A0B04]/80 px-4 py-1.5 shadow-lg">
              <Trophy className="h-4 w-4 text-[#FACC15]" />
              <span className="font-display text-sm font-bold text-[#FEF08A] sm:text-lg">
                {matchWorld.matchWinnerName
                  ? `${matchWorld.matchWinnerName} Vô Địch!`
                  : 'Kết Thúc'}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-[#F59E0B]/35 bg-[#FAF8F4] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[...matchWorld.tanks]
              .sort((a, b) => b.score - a.score)
              .map((t, idx) => (
                <div
                  key={t.id}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 ${
                    idx === 0
                      ? 'border-[#F59E0B] bg-[#FEF3C7]'
                      : 'border-[#1C2026]/12 bg-white'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] font-bold text-[#6B7280]">
                    #{idx + 1}
                  </span>
                  <TankSkinBadge
                    skinId={t.skinId ?? 'classic'}
                    color={t.color}
                    size={28}
                  />
                  <span className="max-w-[90px] truncate text-xs font-bold text-[#1C2026]">
                    {t.name}
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-[#1C2026]">
                    {t.score}
                  </span>
                </div>
              ))}
          </div>

          <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
            {canRematch ? (
              <button
                type="button"
                onClick={onRematch}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{rematchLabel}</span>
              </button>
            ) : (
              <p className="flex-1 py-2 text-center text-xs font-semibold text-[#6B7280]">
                {waitingText ?? 'Đang chờ chủ phòng...'}
              </p>
            )}

            <button
              type="button"
              onClick={onBack}
              className="flex-1 rounded-xl border border-[#1C2026]/15 bg-white py-2.5 text-sm font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
            >
              {backLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
