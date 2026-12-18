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
    const w = 188;
    const h = 58;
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

      const scrollX = (t * 62) % 19;
      ctx.strokeStyle = '#E8E3D7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 19 - scrollX; gx < w; gx += 19) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 19; gy < h; gy += 19) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      const vx = 72;
      const vy = h * 0.5 + Math.sin(t * 2.5) * 1.1;

      for (let i = 0; i < 5; i += 1) {
        const p = (t * 1.5 + i * 0.2) % 1;
        const alpha = 1 - p;
        const col = trailCfg.colors[i % trailCfg.colors.length];
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        if (trailCfg.particleShape === 'ring') {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(vx - p * 28, vy, 12 + p * 9, 0, Math.PI * 2);
          ctx.stroke();
        } else if (trailCfg.particleShape === 'snow') {
          const sx = vx - 10 - p * 50;
          const sy = vy + Math.sin(t * 3 + i * 1.3) * 13;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(sx - 2.5, sy);
          ctx.lineTo(sx + 2.5, sy);
          ctx.moveTo(sx, sy - 2.5);
          ctx.lineTo(sx, sy + 2.5);
          ctx.stroke();
        } else if (trailCfg.particleShape === 'bolt') {
          const bx = vx - 15 - p * 48;
          const by = vy + ((i % 3) - 1) * 6;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx - 3, by - 1);
          ctx.lineTo(bx, by + 1.8);
          ctx.lineTo(bx + 3, by - 1);
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(
            vx - 16 - p * 48,
            vy + ((i % 2 === 0 ? -1 : 1) * (3 + (i % 3) * 1.8)),
            Math.max(1.2, trailCfg.size * 0.85 * (1 - p * 0.35)),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();
      }

      const bulletPhase = (t * 0.95) % 1;
      const recoil = bulletPhase < 0.14 ? 1 - bulletPhase / 0.14 : 0;
      const demoBullet: BulletState = {
        id: 'demo',
        ownerId: 'demo',
        color: 'crimson',
        kind: 'standard',
        x: vx + 22 + bulletPhase * 92,
        y: vy,
        vx: 150,
        vy: 0,
        radius: 4.2,
        ttl: 1,
        maxTtl: 1,
        bounces: 0,
        selfGrace: 0,
      };
      drawThemedBullet(ctx, demoBullet, skinId, t);

      ctx.translate(vx, vy);
      ctx.scale(1.12, 1.12);
      drawTankVehicle(ctx, skinId, TANK_PALETTES.crimson, recoil, null, t);
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[58px] w-[188px] shrink-0 rounded-lg border border-[#1C2026]/12"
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
  'creature',
  'space',
  'mythic',
  'food',
  'machine',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/65 p-2 sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-3 shadow-xl sm:p-5">
        <div className="flex shrink-0 items-center justify-between border-b border-[#1C2026]/10 pb-2.5">
          <h2 className="font-display text-lg font-bold text-[#1C2026] sm:text-2xl">
            Cửa Hàng Skin ({TANK_SKINS.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-white text-[#1C2026] hover:bg-[#EAE5DA] sm:h-9 sm:w-9"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body containing compact preview, category tabs, and all 50 skins */}
        <div className="mt-2.5 min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#1C2026]/12 bg-white p-2.5 sm:flex-nowrap">
            <SkinLiveShowcase skinId={selectedSkin} />
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate font-display text-sm font-bold text-[#1C2026] sm:text-base">
                {activeMeta.name}
              </p>
              <p className="truncate text-[11px] font-medium text-[#4B5563]">
                Vệt: {activeMeta.effectLabel} · Đạn: {activeMeta.bulletLabel}
              </p>
              <p className="truncate text-[11px] font-semibold text-[#D93829]">
                Hạ gục: {activeMeta.killLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => soundFx.playShot(selectedSkin)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-bold text-[#1C2026] hover:bg-[#EAE5DA]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#D93829]" />
              <span>Thử tiếng</span>
            </button>
          </div>

          <div className="sticky top-0 z-10 -mx-0.5 mt-2 flex flex-wrap gap-1.5 bg-[#FAF8F4] py-2 px-0.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors sm:px-3 sm:py-1.5 ${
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

          <div className="mt-1 grid gap-2 pb-1 sm:grid-cols-2">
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
                  className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors sm:gap-3 sm:p-2.5 ${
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
                      Đạn: {skin.bulletLabel} · Hạ: {skin.killLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
