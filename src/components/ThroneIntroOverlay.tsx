import { useEffect, useRef, useState } from 'react';
import { Crown, Flame, SkipForward, Swords } from 'lucide-react';
import type { GameWorldState, TankState } from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import { soundFx } from '../utils/soundFx.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';
import { drawRoyalCrown, drawThroneDais } from './tributeArt.ts';

interface ThroneIntroOverlayProps {
  world: GameWorldState;
  onDone: () => void;
  durationMs?: number;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'ember' | 'shard';
  rot: number;
  vRot: number;
}

interface ShockwaveRing {
  delay: number;
  duration: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
}

const CUT_W = 480;
const CUT_H = 240;

const SHOCKWAVES: ShockwaveRing[] = [
  { delay: 0.02, duration: 0.72, maxRadius: 210, color: '#FEF08A', lineWidth: 5 },
  { delay: 0.28, duration: 0.85, maxRadius: 250, color: '#F97316', lineWidth: 7 },
  { delay: 0.34, duration: 0.78, maxRadius: 195, color: '#FFFFFF', lineWidth: 3 },
  { delay: 0.56, duration: 0.9, maxRadius: 270, color: '#FACC15', lineWidth: 6 },
  { delay: 0.64, duration: 0.82, maxRadius: 225, color: '#EF4444', lineWidth: 4 },
];

function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitter: number,
  seed: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  const segments = 6;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const baseX = x1 + (x2 - x1) * t;
    const baseY = y1 + (y2 - y1) * t;
    const n = Math.sin(seed * 19.37 + i * 7.13) * 0.65 + Math.cos(seed * 11.1 + i * 13.7) * 0.35;
    const perpX = -(y2 - y1);
    const perpY = x2 - x1;
    const len = Math.hypot(perpX, perpY) || 1;
    pts.push({
      x: baseX + (perpX / len) * n * jitter,
      y: baseY + (perpY / len) * n * jitter,
    });
  }
  pts.push({ x: x2, y: y2 });

  // Outer fiery gold glow
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Bright gold-white core
  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();
}

export function ThroneIntroOverlay({
  world,
  onDone,
  durationMs = 3200,
}: ThroneIntroOverlayProps) {
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Snapshot matchup once on mount so incoming LAN/Royale world updates never reset the cutscene
  const [{ kingTank, challengers }] = useState<{
    kingTank: TankState | undefined;
    challengers: TankState[];
  }>(() => {
    const king: TankState | undefined =
      world.tanks.find((t) => t.id === world.throneTankId) ??
      world.tanks.find((t) => t.onThrone) ??
      world.tanks[0];
    const others = world.tanks.filter((t) => t.id !== king?.id);
    return {
      kingTank: king ? { ...king } : undefined,
      challengers: others.map((t) => ({ ...t })),
    };
  });

  // Play thunderous throne slam fanfare once on mount
  useEffect(() => {
    soundFx.playThroneSlam();
  }, []);

  // Main explosive cutscene loop + auto-dismiss timer
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = CUT_W * dpr;
      canvas.height = CUT_H * dpr;
    }

    const startTime = performance.now();
    let prevTime = startTime;
    let finished = false;
    let rafId = 0;

    let slammedTankBurst = false;
    let slammedCrownBurst = false;
    const particles: EmberParticle[] = [];

    const spawnBurst = (
      cx: number,
      cy: number,
      count: number,
      minSpd: number,
      maxSpd: number,
      kind: EmberParticle['kind']
    ) => {
      const palette =
        kind === 'shard'
          ? ['#FEF08A', '#F59E0B', '#DC2626', '#FFFFFF']
          : ['#FFFFFF', '#FEF08A', '#FACC15', '#FB923C', '#EF4444'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = minSpd + Math.random() * (maxSpd - minSpd);
        particles.push({
          x: cx + (Math.random() - 0.5) * 14,
          y: cy + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (kind === 'ember' ? 40 : 12),
          size: kind === 'shard' ? 3 + Math.random() * 4.5 : 2 + Math.random() * 4,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.75,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
        });
      }
    };

    // Immediate opening blast
    spawnBurst(CUT_W / 2, 92, 42, 70, 260, 'spark');
    spawnBurst(CUT_W / 2, 92, 18, 80, 220, 'shard');

    const daisX = CUT_W / 2;
    const daisY = 86;
    const daisW = 128;
    const daisH = 92;

    const frame = (now: number) => {
      const elapsedMs = now - startTime;
      const elapsedSec = elapsedMs / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const p = Math.min(1, elapsedMs / durationMs);
      setProgress(p);

      // Trigger staged explosive bursts
      if (!slammedTankBurst && elapsedSec >= 0.28) {
        slammedTankBurst = true;
        spawnBurst(daisX, daisY, 55, 95, 300, 'spark');
        spawnBurst(daisX, daisY, 24, 60, 210, 'shard');
      }
      if (!slammedCrownBurst && elapsedSec >= 0.56) {
        slammedCrownBurst = true;
        spawnBurst(daisX, daisY - 18, 48, 80, 260, 'spark');
        spawnBurst(daisX, daisY - 18, 16, 45, 160, 'ember');
      }

      // Ambient rising embers continuously
      if (Math.random() < 0.85) {
        particles.push({
          x: Math.random() * CUT_W,
          y: CUT_H + 8,
          vx: (Math.random() - 0.5) * 42,
          vy: -(55 + Math.random() * 110),
          size: 1.8 + Math.random() * 3.2,
          life: 0,
          maxLife: 1.1 + Math.random() * 1.1,
          color: Math.random() > 0.35 ? '#FB923C' : '#FEF08A',
          kind: 'ember',
          rot: 0,
          vRot: 0,
        });
      }

      if (canvas && ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.save();
        ctx.scale(dpr, dpr);

        // Compute seismic screen shake
        const shake0 = Math.max(0, 1 - elapsedSec / 0.26) * 8;
        const shake1 =
          elapsedSec >= 0.26 ? Math.max(0, 1 - (elapsedSec - 0.26) / 0.32) * 11 : 0;
        const shake2 =
          elapsedSec >= 0.54 ? Math.max(0, 1 - (elapsedSec - 0.54) / 0.28) * 7 : 0;
        const shakeAmt = Math.max(shake0, shake1, shake2);
        const sx = (Math.random() - 0.5) * 2 * shakeAmt;
        const sy = (Math.random() - 0.5) * 2 * shakeAmt;

        ctx.clearRect(0, 0, CUT_W, CUT_H);
        ctx.translate(sx, sy);

        // Background scorching obsidian-crimson radial gradient
        const bgGrad = ctx.createRadialGradient(daisX, daisY, 12, daisX, daisY, 270);
        bgGrad.addColorStop(0, '#7C2D12');
        bgGrad.addColorStop(0.38, '#3B0F08');
        bgGrad.addColorStop(0.75, '#1D0906');
        bgGrad.addColorStop(1, '#120503');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-16, -16, CUT_W + 32, CUT_H + 32);

        // Rotating double-layer solar-crimson energy rays behind the throne
        ctx.save();
        ctx.translate(daisX, daisY);
        ctx.rotate(elapsedSec * 0.58);
        const rayCount = 16;
        for (let i = 0; i < rayCount; i++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rayAlpha = i % 2 === 0 ? 0.22 : 0.1;
          ctx.fillStyle = i % 2 === 0 ? `rgba(250, 204, 21, ${rayAlpha})` : `rgba(239, 68, 68, ${rayAlpha})`;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-14, -300);
          ctx.lineTo(14, -300);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Pulsing golden core halo under the dais
        const haloPulse = 1 + Math.sin(elapsedSec * 12) * 0.08;
        const haloGrad = ctx.createRadialGradient(daisX, daisY, 6, daisX, daisY, 108 * haloPulse);
        haloGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        haloGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.26)');
        haloGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(daisX, daisY, 108 * haloPulse, 0, Math.PI * 2);
        ctx.fill();

        // Lightning arcs crackling outward during impact windows
        const boltPulse =
          Math.max(0, 1 - elapsedSec / 0.22) * 0.9 +
          (elapsedSec >= 0.28 ? Math.max(0, 1 - (elapsedSec - 0.28) / 0.28) * 1.0 : 0) +
          (elapsedSec >= 0.56 ? Math.max(0, 1 - (elapsedSec - 0.56) / 0.26) * 0.85 : 0) +
          0.18 * Math.max(0, Math.sin(elapsedSec * 14));
        const boltAlpha = Math.min(1, boltPulse);
        const boltStep = Math.floor(elapsedSec * 16);
        const boltTargets = [
          { x: 34, y: 18 },
          { x: CUT_W - 34, y: 20 },
          { x: 18, y: 148 },
          { x: CUT_W - 18, y: 150 },
          { x: 120, y: 215 },
          { x: CUT_W - 120, y: 215 },
        ];
        boltTargets.forEach((pt, idx) => {
          drawLightningBolt(ctx, daisX, daisY, pt.x, pt.y, 16, boltStep * 3.1 + idx * 5.7, boltAlpha * (idx % 2 === 0 ? 1 : 0.72));
        });

        // Staggered explosive shockwave rings
        for (const ring of SHOCKWAVES) {
          const rp = (elapsedSec - ring.delay) / ring.duration;
          if (rp < 0 || rp > 1) continue;
          const eased = 1 - Math.pow(1 - rp, 3);
          const radius = 22 + eased * ring.maxRadius;
          ctx.save();
          ctx.globalAlpha = (1 - rp) * 0.92;
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - rp * 0.7));
          ctx.beginPath();
          ctx.arc(daisX, daisY, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Elevated royal throne dais
        drawThroneDais(ctx, daisX - daisW / 2, daisY - daisH / 2, daisW, daisH);

        // Challenging tanks lined up below facing UP toward the King
        const shownChallengers = challengers.slice(0, 8);
        const rowY = 196;
        const maxSpan = Math.min(390, Math.max(120, shownChallengers.length * 56));
        shownChallengers.forEach((ct, idx) => {
          const ratio =
            shownChallengers.length === 1 ? 0.5 : idx / (shownChallengers.length - 1);
          const cx =
            shownChallengers.length === 1
              ? CUT_W / 2
              : (CUT_W - maxSpan) / 2 + ratio * maxSpan;
          const entranceT = Math.min(1, Math.max(0, (elapsedSec - 0.16 - idx * 0.04) / 0.34));
          const easeOut = 1 - Math.pow(1 - entranceT, 3);
          const yOffset = (1 - easeOut) * 48;
          const pal = TANK_PALETTES[ct.color] ?? TANK_PALETTES.crimson;

          ctx.save();
          ctx.globalAlpha = easeOut;
          ctx.translate(cx, rowY + yOffset);
          ctx.rotate(-Math.PI / 2);
          ctx.scale(0.92, 0.92);
          drawTankVehicle(ctx, ct.skinId ?? 'classic', pal, 0, null, elapsedSec);
          ctx.restore();
        });

        // Subtle fiery divider arc between King and challengers
        if (shownChallengers.length > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = -elapsedSec * 40;
          ctx.beginPath();
          ctx.moveTo(46, 152);
          ctx.lineTo(CUT_W - 46, 152);
          ctx.stroke();
          ctx.restore();
        }

        // King Tank slamming down onto the throne dais
        if (kingTank) {
          const slamT = Math.min(1, elapsedSec / 0.3);
          const slamEased = Math.pow(slamT, 2.8);
          const kingScaleBase = 1.48;
          let kScaleX = kingScaleBase;
          let kScaleY = kingScaleBase;
          let kDropY = (1 - slamEased) * -105;

          if (elapsedSec >= 0.28) {
            const b = Math.min(1, (elapsedSec - 0.28) / 0.32);
            const squash = Math.sin(b * Math.PI * 2.5) * Math.exp(-b * 4.5) * 0.28;
            kScaleX = kingScaleBase * (1 + squash);
            kScaleY = kingScaleBase * (1 - squash * 0.75);
            kDropY = 0;
          }

          // Contact shadow grows as King falls
          ctx.save();
          ctx.fillStyle = `rgba(0, 0, 0, ${0.15 + slamEased * 0.35})`;
          ctx.beginPath();
          ctx.ellipse(daisX, daisY + 12, 24 * (0.4 + slamEased * 0.7), 16 * (0.4 + slamEased * 0.7), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const kingPal = TANK_PALETTES[kingTank.color] ?? TANK_PALETTES.crimson;
          ctx.save();
          ctx.translate(daisX, daisY + 4 + kDropY);
          ctx.rotate(Math.PI / 2);
          ctx.scale(kScaleX, kScaleY);
          drawTankVehicle(
            ctx,
            kingTank.skinId ?? 'classic',
            kingPal,
            elapsedSec < 0.45 ? 3 : 0,
            'OVERDRIVE',
            elapsedSec
          );
          ctx.restore();

          // Giant Royal Crown crashing onto the King
          if (elapsedSec >= 0.22) {
            const ct = Math.min(1, (elapsedSec - 0.22) / 0.36);
            const cEased = Math.pow(ct, 2.4);
            const crownDrop = (1 - cEased) * -90;
            const bounce =
              elapsedSec >= 0.56
                ? Math.abs(Math.sin((elapsedSec - 0.56) * 14)) *
                  Math.exp(-(elapsedSec - 0.56) * 5.2) *
                  -14
                : 0;
            drawRoyalCrown(ctx, daisX, daisY - 30 + crownDrop + bounce, 1.85, elapsedSec * 1.4);
          }
        }

        // Update & render explosive embers, spark streaks, and metallic shards
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life += dt;
          if (pt.life >= pt.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          const lp = pt.life / pt.maxLife;
          const alpha = 1 - lp;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vRot * dt;
          if (pt.kind === 'spark') {
            pt.vx *= 0.94;
            pt.vy *= 0.94;
          } else if (pt.kind === 'shard') {
            pt.vy += 260 * dt;
            pt.vx *= 0.98;
          } else {
            pt.vx += Math.sin(elapsedSec * 5 + pt.size) * 18 * dt;
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = pt.color;
          if (pt.kind === 'spark') {
            ctx.translate(pt.x, pt.y);
            ctx.rotate(Math.atan2(pt.vy, pt.vx));
            ctx.fillRect(-pt.size * 1.8, -pt.size * 0.4, pt.size * 3.6, pt.size * 0.8);
          } else if (pt.kind === 'shard') {
            ctx.translate(pt.x, pt.y);
            ctx.rotate(pt.rot);
            ctx.fillRect(-pt.size * 0.6, -pt.size * 0.35, pt.size * 1.2, pt.size * 0.7);
          } else {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // High-energy gold-white impact flashes
        const f0 = Math.max(0, 1 - elapsedSec / 0.16) * 0.65;
        const f1 =
          elapsedSec >= 0.28 ? Math.max(0, 1 - (elapsedSec - 0.28) / 0.22) * 0.75 : 0;
        const f2 =
          elapsedSec >= 0.56 ? Math.max(0, 1 - (elapsedSec - 0.56) / 0.18) * 0.48 : 0;
        const flashAlpha = Math.max(f0, f1, f2);
        if (flashAlpha > 0.01) {
          ctx.fillStyle = `rgba(254, 249, 195, ${flashAlpha})`;
          ctx.fillRect(-20, -20, CUT_W + 40, CUT_H + 40);
        }

        ctx.restore();
      }

      if (elapsedMs >= durationMs) {
        if (!finished) {
          finished = true;
          onDoneRef.current();
        }
        return;
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  const kingName = kingTank?.name ?? 'Nhà vua';
  const showRuleCue = progress > 0.26;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#120603]/90 p-4 backdrop-blur-[5px]">
      <div className="flex w-full max-w-xl flex-col items-center overflow-hidden rounded-3xl border border-[#F59E0B]/60 bg-[#1B0A05]/95 px-5 pt-5 pb-5 text-center shadow-[0_0_70px_rgba(245,158,11,0.38)] sm:px-7 sm:pt-6">
        <div className="inline-flex items-center gap-1.5 font-display text-xs font-black tracking-[0.26em] text-[#FACC15] uppercase">
          <Flame className="h-4 w-4 text-[#FB923C]" />
          <span>Cân hết</span>
          <Crown className="h-4 w-4 text-[#FACC15]" />
        </div>

        <h2 className="mt-1 font-display text-2xl font-black leading-tight text-[#FEF3C7] sm:text-4xl">
          {kingName} lên ngai vàng!
        </h2>

        <p className="mt-1 inline-flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-[#FDBA74]">
          <Swords className="h-4 w-4 text-[#F97316]" />
          <span>
            {challengers.length > 0 ? `1 vs ${challengers.length}` : 'Thánh địa Ngai Vàng'}
          </span>
        </p>

        <canvas
          ref={canvasRef}
          className="mt-2.5 h-[196px] w-full max-w-[480px] rounded-2xl border border-[#F59E0B]/35 bg-[#120503] object-contain shadow-inner sm:h-[228px]"
        />

        {/* Compact King vs Challengers strip */}
        {kingTank && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-[#FEF3C7]/90">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 font-bold text-[#FEF08A]">
              <Crown className="h-3.5 w-3.5 text-[#FACC15]" />
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: TANK_PALETTES[kingTank.color]?.body ?? '#FACC15' }}
              />
              <span className="max-w-[110px] truncate">{kingTank.name}</span>
            </span>
            {challengers.length > 0 && (
              <>
                <span className="font-mono-tabular font-black text-[#FB923C]">VS</span>
                {challengers.slice(0, 6).map((t) => (
                  <span key={t.id} className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#FAF8F4' }}
                    />
                    <span className="max-w-[80px] truncate font-medium">{t.name}</span>
                  </span>
                ))}
                {challengers.length > 6 && (
                  <span className="font-mono-tabular text-[#FDBA74]">
                    +{challengers.length - 6}
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Explains the explosive Throne mechanic clearly */}
        <div
          className={`mt-4 w-full border-t border-[#F59E0B]/25 pt-3 transition-all duration-400 ${
            showRuleCue ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <p className="text-xs font-semibold text-[#FDE68A]/95 sm:text-[13px]">
            Đạn bắn lên bục ngai bị bật ngược · Hạ hết đối thủ để giữ ngai vàng
          </p>
        </div>

        {/* Progress bar + skip button */}
        <div className="mt-3.5 flex w-full items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#EF4444] via-[#F97316] to-[#FACC15] transition-[width] duration-75 ease-linear"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => onDoneRef.current()}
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
