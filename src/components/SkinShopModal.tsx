import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Volume2, X } from 'lucide-react';
import {
  SKIN_CATEGORY_LABELS,
  TANK_PALETTES,
  TANK_SKINS,
} from '../shared/gameTypes.ts';
import type { BulletState, TankSkinCategory, TankSkinId } from '../shared/gameTypes.ts';
import { soundFx } from '../utils/soundFx.ts';
import {
  drawTankVehicle,
  drawThemedBullet,
  getSkinTrailConfig,
} from './tankSkinRenderer.ts';

function SkinThumbCanvas({ skinId }: { skinId: TankSkinId }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = 104;
    const h = 66;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#F7F4ED';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#E8E3D7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 21; gx < w; gx += 21) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let gy = 21; gy < h; gy += 21) {
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    ctx.translate(w * 0.44, h * 0.5);
    ctx.scale(1.18, 1.18);
    drawTankVehicle(ctx, skinId, TANK_PALETTES.crimson, 0, null, 0);
    ctx.restore();
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[66px] w-[104px] shrink-0 rounded-lg border border-[#1C2026]/10"
    />
  );
}

function SkinLiveShowcase({ skinId }: { skinId: TankSkinId }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = 300;
    const h = 84;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    let rafId = 0;
    const start = performance.now();
    const trailCfg = getSkinTrailConfig(skinId);

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const t = (now - start) * 0.001;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#F7F4ED';
      ctx.fillRect(0, 0, w, h);

      // Scrolling grid to show vehicle motion
      const scrollX = (t * 68) % 21;
      ctx.strokeStyle = '#E8E3D7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 21 - scrollX; gx < w; gx += 21) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 21; gy < h; gy += 21) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      const vx = 108;
      const vy = h * 0.5 + Math.sin(t * 2.5) * 1.4;

      // Trail effect particles
      for (let i = 0; i < 6; i += 1) {
        const p = (t * 1.5 + i * 0.17) % 1;
        const alpha = 1 - p;
        const col = trailCfg.colors[i % trailCfg.colors.length];
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        if (trailCfg.particleShape === 'ring') {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(vx - p * 36, vy, 15 + p * 12, 0, Math.PI * 2);
          ctx.stroke();
        } else if (trailCfg.particleShape === 'snow') {
          const sx = vx - 14 - p * 68;
          const sy = vy + Math.sin(t * 3 + i * 1.3) * 18;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(sx - 3, sy);
          ctx.lineTo(sx + 3, sy);
          ctx.moveTo(sx, sy - 3);
          ctx.lineTo(sx, sy + 3);
          ctx.stroke();
        } else if (trailCfg.particleShape === 'bolt') {
          const bx = vx - 20 - p * 64;
          const by = vy + ((i % 3) - 1) * 8;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(bx - 4, by - 1);
          ctx.lineTo(bx, by + 2);
          ctx.lineTo(bx + 4, by - 1);
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(
            vx - 22 - p * 66,
            vy + ((i % 2 === 0 ? -1 : 1) * (4 + (i % 3) * 2)),
            Math.max(1.4, trailCfg.size * (1 - p * 0.35)),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();
      }

      // Periodic themed bullet demo flying out of barrel
      const bulletPhase = (t * 0.95) % 1;
      const recoil = bulletPhase < 0.14 ? 1 - bulletPhase / 0.14 : 0;
      const demoBullet: BulletState = {
        id: 'demo',
        ownerId: 'demo',
        color: 'crimson',
        kind: 'standard',
        x: vx + 30 + bulletPhase * 155,
        y: vy,
        vx: 150,
        vy: 0,
        radius: 4.5,
        ttl: 1,
        maxTtl: 1,
        bounces: 0,
        selfGrace: 0,
      };
      drawThemedBullet(ctx, demoBullet, skinId, t);

      ctx.translate(vx, vy);
      ctx.scale(1.38, 1.38);
      drawTankVehicle(ctx, skinId, TANK_PALETTES.crimson, recoil, null, t);
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[84px] w-full max-w-[300px] shrink-0 rounded-lg border border-[#1C2026]/12"
    />
  );
}

interface SkinShopModalProps {
  selectedSkin: TankSkinId;
  onSelectSkin: (skin: TankSkinId) => void;
  onClose: () => void;
}

const CATEGORIES: Array<'all' | TankSkinCategory> = [
  'all',
  'superhero',
  'supercar',
  'cartoon',
  'classic',
];

export function SkinShopModal({ selectedSkin, onSelectSkin, onClose }: SkinShopModalProps) {
  const [category, setCategory] = useState<'all' | TankSkinCategory>('all');

  const activeMeta = useMemo(
    () => TANK_SKINS.find((s) => s.id === selectedSkin) ?? TANK_SKINS[0],
    [selectedSkin]
  );

  const filteredSkins = useMemo(
    () => (category === 'all' ? TANK_SKINS : TANK_SKINS.filter((s) => s.category === category)),
    [category]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/65 p-3 sm:p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-4 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-[#1C2026]/10 pb-3">
          <h2 className="font-display text-xl font-bold text-[#1C2026] sm:text-2xl">
            Cửa Hàng Skin ({TANK_SKINS.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-white text-[#1C2026] hover:bg-[#EAE5DA]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Animated Preview of Currently Selected Skin */}
        <div className="mt-3 flex flex-col items-center gap-3 rounded-xl border border-[#1C2026]/12 bg-white p-3 sm:flex-row sm:justify-between">
          <SkinLiveShowcase skinId={selectedSkin} />
          <div className="flex flex-1 flex-col gap-1 text-center sm:text-left">
            <p className="font-display text-lg font-bold text-[#1C2026]">{activeMeta.name}</p>
            <p className="text-xs font-medium text-[#4B5563]">
              Vệt chạy: {activeMeta.effectLabel}
            </p>
            <p className="text-xs font-medium text-[#4B5563]">
              Đạn bắn: {activeMeta.bulletLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => soundFx.playShot(selectedSkin)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-3 py-2 text-xs font-bold text-[#1C2026] hover:bg-[#EAE5DA]"
          >
            <Volume2 className="h-4 w-4 text-[#D93829]" />
            <span>Thử tiếng</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1C2026] text-white'
                    : 'border border-[#1C2026]/12 bg-white text-[#4B5563] hover:text-[#1C2026]'
                }`}
              >
                {SKIN_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        {/* Static Thumbnail Grid (zero lag on low-end devices) */}
        <div className="mt-3 grid gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {filteredSkins.map((skin) => {
            const active = skin.id === selectedSkin;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => {
                  onSelectSkin(skin.id);
                  soundFx.playShot(skin.id);
                }}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#D93829] bg-[#FEF2F2]/70'
                    : 'border-[#1C2026]/12 bg-white hover:bg-[#F7F4ED]'
                }`}
              >
                <SkinThumbCanvas skinId={skin.id} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate font-display text-sm font-bold text-[#1C2026]">
                      {skin.name}
                    </h3>
                    {active && (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D93829] text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">{skin.effectLabel}</p>
                  <p className="truncate text-[11px] font-medium text-[#4B5563]">
                    Đạn: {skin.bulletLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
