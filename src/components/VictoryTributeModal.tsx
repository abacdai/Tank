import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, RotateCcw, SkipForward, Trophy } from 'lucide-react';
import type {
  ClientInputState,
  GameWorldState,
  TankColorId,
  TankSkinId,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import { soundFx } from '../utils/soundFx.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';
import { TankSkinBadge } from './TankSkinBadge.tsx';
import { TouchControls } from './TouchControls.tsx';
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

interface TributeTank {
  id: string;
  name: string;
  color: TankColorId;
  skinId: TankSkinId;
  isWinner: boolean;
  isBot: boolean;
  slotIdx: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  poopHit: boolean;
  recoil: number;
  cooldown: number;
  shiver: number;
}

interface ShitBullet {
  x: number;
  y: number;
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

const ARENA_W = 860;
const ARENA_H = 520;
const BASE_TANK_SPEED = 148;
const SHIT_BULLET_SPEED = BASE_TANK_SPEED * 1.15; // Slightly faster than tanks: slow relentless torture chase!
const TANK_R = 20;

const SLOT_KEYS: Array<{
  up: string[];
  down: string[];
  left: string[];
  right: string[];
  fire: string[];
}> = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fire: ['Space'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fire: ['Enter', 'Slash'] },
  { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], fire: ['KeyO', 'KeyU'] },
  { up: ['KeyT'], down: ['KeyG'], left: ['KeyF'], right: ['KeyH'], fire: ['KeyY', 'KeyR'] },
];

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
  const [matchWorld] = useState(world);
  const [stage, setStage] = useState<'chase' | 'cutscene'>('chase');
  const [remainingCount, setRemainingCount] = useState<number>(() =>
    Math.max(0, matchWorld.tanks.length - 1)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const touchInputsRef = useRef<ClientInputState[]>([
    { up: false, down: false, left: false, right: false, fire: false, joyX: 0, joyY: 0 },
    { up: false, down: false, left: false, right: false, fire: false, joyX: 0, joyY: 0 },
    { up: false, down: false, left: false, right: false, fire: false, joyX: 0, joyY: 0 },
    { up: false, down: false, left: false, right: false, fire: false, joyX: 0, joyY: 0 },
  ]);
  const fireRequestedRef = useRef(false);
  const stageRef = useRef<'chase' | 'cutscene'>('chase');
  stageRef.current = stage;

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
  const canControlWinner =
    !!winnerTank && (isLocalMulti ? !winnerTank.isBot : winnerTank.id === localTankId);

  // If somehow there are no losers, jump right to the royal cutscene
  useEffect(() => {
    if (!winnerTank || loserTanks.length === 0) {
      setStage('cutscene');
    }
  }, [winnerTank, loserTanks.length]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !winnerTank) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tanks: TributeTank[] = matchWorld.tanks.map((t, idx) => {
      const isWinner = t.id === winnerTank.id;
      const loserIdx = loserTanks.findIndex((l) => l.id === t.id);
      const totalLosers = Math.max(1, loserTanks.length);
      const startY =
        totalLosers === 1
          ? ARENA_H / 2
          : 110 + (loserIdx / (totalLosers - 1)) * (ARENA_H - 220);

      return {
        id: t.id,
        name: t.name,
        color: t.color,
        skinId: t.skinId ?? 'classic',
        isWinner,
        isBot: t.isBot,
        slotIdx: Math.min(3, Math.max(0, idx)),
        x: isWinner ? 150 : ARENA_W - 140 - (loserIdx % 2) * 55,
        y: isWinner ? ARENA_H / 2 : startY,
        angle: isWinner ? 0 : Math.PI,
        speed: isWinner ? BASE_TANK_SPEED * 1.08 : BASE_TANK_SPEED,
        poopHit: false,
        recoil: 0,
        cooldown: 0.4,
        shiver: 0,
      };
    });

    const bullets: ShitBullet[] = [];
    const particles: SplatParticle[] = [];
    const confetti: Confetti[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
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
    let finishTimer: number | null = null;
    let autoFireTimer = 0.85;
    let shake = 0;
    let rafId = 0;

    const fireShitBullet = (shooter: TributeTank) => {
      const target = tanks
        .filter((t) => !t.isWinner && !t.poopHit)
        .sort(
          (a, b) =>
            Math.hypot(a.x - shooter.x, a.y - shooter.y) -
            Math.hypot(b.x - shooter.x, b.y - shooter.y)
        )[0];
      if (!target) return;
      const ang = Math.atan2(target.y - shooter.y, target.x - shooter.x);
      shooter.angle = ang;
      shooter.recoil = 1;
      shooter.cooldown = 0.9;
      bullets.push({
        x: shooter.x + Math.cos(ang) * 26,
        y: shooter.y + Math.sin(ang) * 26,
        vx: Math.cos(ang) * SHIT_BULLET_SPEED,
        vy: Math.sin(ang) * SHIT_BULLET_SPEED,
        targetId: target.id,
        wobble: Math.random() * Math.PI * 2,
      });
      soundFx.playShot(shooter.skinId);
    };

    const readMoveVector = (t: TributeTank): { mx: number; my: number; fire: boolean } => {
      const keys = keysRef.current;
      const checkKeys = (slot: number) => {
        const s = SLOT_KEYS[slot];
        const touch = touchInputsRef.current[slot];
        return {
          mx:
            (s.right.some((k) => keys.has(k)) ? 1 : 0) -
            (s.left.some((k) => keys.has(k)) ? 1 : 0) +
            (touch.joyX ?? 0),
          my:
            (s.down.some((k) => keys.has(k)) ? 1 : 0) -
            (s.up.some((k) => keys.has(k)) ? 1 : 0) +
            (touch.joyY ?? 0),
          fire: s.fire.some((k) => keys.has(k)) || touch.fire,
        };
      };

      if (isLocalMulti && !t.isBot) {
        return checkKeys(t.slotIdx);
      }

      if (t.id === localTankId) {
        return checkKeys(0);
      }
      return { mx: 0, my: 0, fire: false };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(ARENA_W * dpr);
      canvas.height = Math.floor(ARENA_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;
      timeSec += dt;

      if (stageRef.current === 'chase') {
        const winner = tanks.find((t) => t.isWinner)!;
        const aliveTargets = tanks.filter((t) => !t.isWinner && !t.poopHit);

        // Winner movement & firing
        winner.recoil = Math.max(0, winner.recoil - dt * 5);
        winner.cooldown = Math.max(0, winner.cooldown - dt);
        const wInp = readMoveVector(winner);

        if (wInp.mx !== 0 || wInp.my !== 0) {
          const len = Math.hypot(wInp.mx, wInp.my);
          winner.x += (wInp.mx / len) * winner.speed * dt;
          winner.y += (wInp.my / len) * winner.speed * dt;
          winner.angle = Math.atan2(wInp.my, wInp.mx);
        } else if (aliveTargets.length > 0 && winner.isBot) {
          const nearest = aliveTargets[0];
          const ang = Math.atan2(nearest.y - winner.y, nearest.x - winner.x);
          winner.angle = ang;
          if (Math.hypot(nearest.x - winner.x, nearest.y - winner.y) > 220) {
            winner.x += Math.cos(ang) * winner.speed * 0.72 * dt;
            winner.y += Math.sin(ang) * winner.speed * 0.72 * dt;
          }
        }
        winner.x = Math.max(38, Math.min(ARENA_W - 38, winner.x));
        winner.y = Math.max(38, Math.min(ARENA_H - 38, winner.y));

        const wantFire = wInp.fire || fireRequestedRef.current;
        fireRequestedRef.current = false;
        if (wantFire && winner.cooldown <= 0 && aliveTargets.length > 0) {
          fireShitBullet(winner);
          autoFireTimer = 2.0;
        } else if (aliveTargets.length > 0 && bullets.length === 0) {
          autoFireTimer -= dt;
          if (autoFireTimer <= 0 && winner.cooldown <= 0) {
            fireShitBullet(winner);
            autoFireTimer = 1.9;
          }
        }

        // Loser movement (player-controlled in local multi if pressing keys, else panicked AI fleeing the shit bullet!)
        for (const t of tanks) {
          if (t.isWinner) continue;
          if (t.poopHit) {
            t.shiver = Math.sin(timeSec * 28 + t.slotIdx) * 1.4;
            continue;
          }
          const lInp = readMoveVector(t);
          if (lInp.mx !== 0 || lInp.my !== 0) {
            const len = Math.hypot(lInp.mx, lInp.my);
            t.x += (lInp.mx / len) * t.speed * dt;
            t.y += (lInp.my / len) * t.speed * dt;
            t.angle = Math.atan2(lInp.my, lInp.mx);
          } else {
            // Flee away from nearest homing shit bullet (or from the winner)
            const threat =
              bullets
                .filter((b) => b.targetId === t.id)
                .sort(
                  (a, b) =>
                    Math.hypot(a.x - t.x, a.y - t.y) -
                    Math.hypot(b.x - t.x, b.y - t.y)
                )[0] ?? winner;
            let fx = t.x - threat.x;
            let fy = t.y - threat.y;
            const fd = Math.hypot(fx, fy) || 1;
            fx /= fd;
            fy /= fd;
            // Gentle tangent wall-avoidance so losers run dramatic laps instead of getting corner-pinned
            if (t.x < 95) fx += 0.9;
            if (t.x > ARENA_W - 95) fx -= 0.9;
            if (t.y < 95) fy += 0.9;
            if (t.y > ARENA_H - 95) fy -= 0.9;
            const perpSign = t.slotIdx % 2 === 0 ? 1 : -1;
            const tx = -fy * 0.42 * perpSign;
            const ty = fx * 0.42 * perpSign;
            const dirLen = Math.hypot(fx + tx, fy + ty) || 1;
            const ux = (fx + tx) / dirLen;
            const uy = (fy + ty) / dirLen;
            t.x += ux * t.speed * 0.92 * dt;
            t.y += uy * t.speed * 0.92 * dt;
            t.angle = Math.atan2(uy, ux);
          }
          t.x = Math.max(38, Math.min(ARENA_W - 38, t.x));
          t.y = Math.max(38, Math.min(ARENA_H - 38, t.y));
        }

        // Update homing smiling poop bullets — NEVER disappear until they hit a target!
        for (let i = bullets.length - 1; i >= 0; i -= 1) {
          const b = bullets[i];
          b.wobble += dt * 11;

          let target = tanks.find((t) => t.id === b.targetId && !t.poopHit);
          if (!target) {
            target = tanks.find((t) => !t.isWinner && !t.poopHit);
            if (!target) {
              bullets.splice(i, 1);
              continue;
            }
            b.targetId = target.id;
          }

          const dx = target.x - b.x;
          const dy = target.y - b.y;
          const dist = Math.hypot(dx, dy) || 1;
          const desiredVx = (dx / dist) * SHIT_BULLET_SPEED;
          const desiredVy = (dy / dist) * SHIT_BULLET_SPEED;
          // Smooth steering so it bends relentlessly toward the fleeing tank
          const turnLerp = Math.min(1, dt * 6.5);
          b.vx += (desiredVx - b.vx) * turnLerp;
          b.vy += (desiredVy - b.vy) * turnLerp;
          const curSpd = Math.hypot(b.vx, b.vy) || 1;
          b.vx = (b.vx / curSpd) * SHIT_BULLET_SPEED;
          b.vy = (b.vy / curSpd) * SHIT_BULLET_SPEED;
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Splat hit check
          if (dist <= TANK_R + 13) {
            target.poopHit = true;
            bullets.splice(i, 1);
            shake = 9;
            soundFx.playExplosion(winner.skinId);
            for (let p = 0; p < 18; p += 1) {
              const ang = (p / 18) * Math.PI * 2 + Math.random() * 0.2;
              const spd = 45 + Math.random() * 95;
              particles.push({
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0.7,
                maxLife: 0.7,
                size: 3.5 + Math.random() * 4.5,
                color: p % 3 === 0 ? '#451A03' : '#7C4A2D',
              });
            }
            const left = tanks.filter((t) => !t.isWinner && !t.poopHit).length;
            setRemainingCount(left);
            if (left === 0 && finishTimer === null) {
              finishTimer = 1.5;
            }
          }
        }

        if (finishTimer !== null) {
          finishTimer -= dt;
          if (finishTimer <= 0) {
            setStage('cutscene');
          }
        }

        // Render Stage 1: Royal Tribute Chase Arena
        shake = Math.max(0, shake - dt * 26);
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;

        ctx.save();
        ctx.translate(sx, sy);
        // Marble floor
        ctx.fillStyle = '#F7EFE2';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.14)';
        ctx.lineWidth = 1.5;
        for (let gx = 60; gx < ARENA_W; gx += 60) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, ARENA_H);
          ctx.stroke();
        }
        for (let gy = 60; gy < ARENA_H; gy += 60) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(ARENA_W, gy);
          ctx.stroke();
        }
        // Crimson royal carpet frame
        ctx.strokeStyle = '#991B1B';
        ctx.lineWidth = 16;
        ctx.strokeRect(8, 8, ARENA_W - 16, ARENA_H - 16);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, ARENA_W - 36, ARENA_H - 36);

        // Center emblem
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.24)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ARENA_W / 2, ARENA_H / 2, 74, 0, Math.PI * 2);
        ctx.stroke();

        // Draw tanks
        for (const t of tanks) {
          const pal = TANK_PALETTES[t.color];
          ctx.save();
          ctx.translate(t.x + t.shiver, t.y);
          ctx.save();
          ctx.rotate(t.angle);
          if (t.poopHit) {
            ctx.globalAlpha = 0.78;
          }
          drawTankVehicle(ctx, t.skinId, pal, t.recoil, null, timeSec);
          if (!t.isWinner) {
            drawCutBarrelStub(ctx);
          }
          ctx.restore();

          if (t.isWinner) {
            drawRoyalCrown(ctx, 0, -28, 0.96, timeSec);
          } else if (t.poopHit) {
            drawPoopDamageOverlay(ctx, 0, 0, timeSec);
          }
          ctx.restore();
        }

        // Draw homing smiling poop bullets
        for (const b of bullets) {
          const bobY = Math.sin(b.wobble) * 2.5;
          drawSmilingPoop(ctx, b.x, b.y + bobY, 1.08, timeSec, true);
        }

        // Splat particles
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
          ctx.globalAlpha = p.life / p.maxLife;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      } else {
        // Stage 2: Animated Royal Throne Cutscene!
        const bgGrad = ctx.createRadialGradient(
          ARENA_W / 2,
          170,
          40,
          ARENA_W / 2,
          ARENA_H / 2,
          520
        );
        bgGrad.addColorStop(0, '#5C2B12');
        bgGrad.addColorStop(0.55, '#33170A');
        bgGrad.addColorStop(1, '#1A0B04');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Rotating golden spotlight rays behind throne
        ctx.save();
        ctx.translate(ARENA_W / 2, 185);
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

        // Crimson carpet leading up to throne
        ctx.fillStyle = '#7F1D1D';
        ctx.fillRect(ARENA_W / 2 - 140, 240, 280, ARENA_H - 240);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 4;
        ctx.strokeRect(ARENA_W / 2 - 134, 240, 268, ARENA_H - 240);

        // Elevated royal throne dais in upper center
        drawThroneDais(ctx, ARENA_W / 2 - 86, 118, 172, 132);

        // Crowned winning tank sitting majestically on the throne
        const winPal = TANK_PALETTES[winnerTank.color];
        ctx.save();
        ctx.translate(ARENA_W / 2, 178 + Math.sin(timeSec * 2.6) * 2);
        ctx.scale(1.65, 1.65);
        ctx.save();
        ctx.rotate(Math.sin(timeSec * 1.1) * 0.25 + Math.PI / 2);
        drawTankVehicle(ctx, winnerTank.skinId ?? 'classic', winPal, 0, null, timeSec);
        ctx.restore();
        drawRoyalCrown(ctx, 0, -24, 0.92, timeSec);
        ctx.restore();

        // All losing tanks lined up neatly beneath the throne, damaged & poop-covered!
        const n = loserTanks.length;
        const maxRowW = Math.min(680, Math.max(240, n * 126));
        const rowY = 392;
        loserTanks.forEach((lt, idx) => {
          const lx =
            n === 1
              ? ARENA_W / 2
              : ARENA_W / 2 - maxRowW / 2 + (idx / (n - 1)) * maxRowW;
          const pal = TANK_PALETTES[lt.color];
          ctx.save();
          ctx.translate(lx + Math.sin(timeSec * 22 + idx) * 1.1, rowY);
          ctx.scale(1.22, 1.22);
          ctx.save();
          ctx.rotate(-Math.PI / 2);
          ctx.globalAlpha = 0.85;
          drawTankVehicle(ctx, lt.skinId ?? 'classic', pal, 0, null, timeSec);
          drawCutBarrelStub(ctx);
          ctx.restore();
          drawPoopDamageOverlay(ctx, 0, -2, timeSec + idx * 0.7);
          ctx.restore();

          // Small nameplate below each defeated tank
          ctx.fillStyle = 'rgba(254, 243, 199, 0.86)';
          ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(lt.name, lx, rowY + 48);
        });

        // Fluttering golden confetti
        for (const c of confetti) {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vRot * dt;
          if (c.y > ARENA_H + 20) {
            c.y = -15;
            c.x = Math.random() * ARENA_W;
          }
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size * 0.55);
          ctx.restore();
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [matchWorld, winnerTank, loserTanks, isLocalMulti, localTankId, stage]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1C120B]/88 p-2 backdrop-blur-[2px] sm:p-4">
      {stage === 'chase' ? (
        <div className="flex max-h-[96dvh] w-full max-w-4xl flex-col gap-2">
          {/* Minimal header */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 rounded-xl border border-[#FACC15]/40 bg-[#2C1810]/90 px-3 py-1.5 text-[#FEF08A] shadow">
              <Trophy className="h-4 w-4 text-[#FACC15]" />
              <span className="font-display text-xs font-bold sm:text-sm">
                Màn Tri Ân · {world.matchWinnerName ?? winnerTank?.name} đội vương miện!
              </span>
              <span className="rounded bg-[#FACC15]/20 px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold">
                Còn {remainingCount}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setStage('cutscene')}
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-[#FAF8F4]/95 px-3 py-1.5 text-xs font-bold text-[#1C2026] shadow hover:bg-white"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>Bỏ qua</span>
            </button>
          </div>

          {/* Live Tribute Arena Canvas */}
          <div className="relative overflow-hidden rounded-2xl border-2 border-[#F59E0B]/70 bg-[#2C1810] shadow-2xl">
            <canvas
              ref={canvasRef}
              onClick={() => {
                if (canControlWinner) fireRequestedRef.current = true;
              }}
              className={`block h-auto max-h-[76dvh] w-full object-contain ${
                canControlWinner ? 'cursor-crosshair' : ''
              }`}
            />
            {canControlWinner && (
              <button
                type="button"
                onClick={() => {
                  fireRequestedRef.current = true;
                }}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#451A03] bg-[#7C4A2D]/92 px-4 py-2 font-display text-xs font-bold text-[#FEF08A] shadow-lg active:scale-95 sm:text-sm"
              >
                <Crosshair className="h-4 w-4" />
                <span>Bắn đạn &quot;Shit&quot;</span>
              </button>
            )}
            {showTouchControls && (
              <TouchControls
                onInputChange={(input) => {
                  touchInputsRef.current[0] = input;
                }}
                onP2InputChange={(input) => {
                  touchInputsRef.current[1] = input;
                }}
                onP3InputChange={(input) => {
                  touchInputsRef.current[2] = input;
                }}
                onP4InputChange={(input) => {
                  touchInputsRef.current[3] = input;
                }}
                playerCount={
                  isLocalMulti
                    ? Math.min(4, matchWorld.tanks.filter((tank) => !tank.isBot).length)
                    : 1
                }
              />
            )}
          </div>
        </div>
      ) : (
        <div className="flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#F59E0B]/70 bg-[#2C1810] shadow-2xl">
          {/* Cutscene Canvas */}
          <div className="relative w-full">
            <canvas
              ref={canvasRef}
              className="block h-auto max-h-[56dvh] w-full object-contain"
            />
            <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/70 bg-[#1A0B04]/80 px-4 py-1.5 shadow-lg">
                <Trophy className="h-4 w-4 text-[#FACC15]" />
                <span className="font-display text-sm font-bold text-[#FEF08A] sm:text-lg">
                  {world.matchWinnerName
                    ? `${world.matchWinnerName} Vô Địch!`
                    : 'Kết Thúc'}
                </span>
              </div>
            </div>
          </div>

          {/* Compact Scoreboard & Rematch Controls */}
          <div className="border-t border-[#F59E0B]/35 bg-[#FAF8F4] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[...world.tanks]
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
      )}
    </div>
  );
}
