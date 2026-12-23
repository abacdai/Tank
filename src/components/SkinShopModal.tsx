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
    const h = 64;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(0, 0, w, h);

    ctx.translate(w * 0.45, h * 0.5);
    ctx.scale(1.18, 1.18);
    drawTankVehicle(ctx, skinId, TANK_PALETTES.crimson, 0, null, 0);
    ctx.restore();
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[64px] w-[104px] shrink-0 rounded-xl"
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
    const w = 196;
    const h = 64;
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

      const scrollX = (t * 62) % 20;
      ctx.strokeStyle = 'rgba(28, 32, 38, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 20 - scrollX; gx < w; gx += 20) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = 20; gy < h; gy += 20) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      const vx = 74;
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
        x: vx + 22 + bulletPhase * 96,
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
      ctx.scale(1.16, 1.16);
      drawTankVehicle(ctx, skinId, TANK_PALETTES.crimson, recoil, null, t);
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [skinId]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[64px] w-[196px] shrink-0 rounded-xl shadow-inner"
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-2 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-2xl bg-[#FAF8F4] p-4 shadow-2xl sm:p-6"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 pb-3">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="font-display text-xl font-bold text-[#1C2026] sm:text-2xl">
              Kho xe
            </h2>
            <span className="font-mono-tabular text-xs font-semibold text-[#6B7280]">
              {TANK_SKINS.length} mẫu
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {/* Active skin live preview */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#F0ECE2] p-3 sm:flex-nowrap sm:gap-4 sm:p-3.5">
            <SkinLiveShowcase skinId={selectedSkin} />
            <div className="min-w-0 flex-1 text-left">
              <h3 className="truncate font-display text-base font-bold text-[#1C2026] sm:text-lg">
                {activeMeta.name}
              </h3>
              <p className="mt-0.5 truncate text-xs font-medium text-[#4B5563]">
                {activeMeta.effectLabel} · {activeMeta.bulletLabel}
              </p>
              <p className="truncate text-xs font-semibold text-[#D93829]">
                Hạ gục: {activeMeta.killLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => soundFx.playShot(selectedSkin)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#EAE5DA] whitespace-nowrap"
            >
              <Volume2 className="h-4 w-4 text-[#D93829]" />
              <span>Thử tiếng</span>
            </button>
          </div>

          {/* Sticky single-line category rail */}
          <div className="sticky top-0 z-10 mt-2.5 flex gap-1.5 overflow-x-auto bg-[#FAF8F4]/95 py-2.5 backdrop-blur-xs">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#1C2026] text-white shadow-sm'
                      : 'bg-[#F0ECE2]/80 text-[#4B5563] hover:bg-[#EAE5DA] hover:text-[#1C2026]'
                  }`}
                >
                  {SKIN_CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          {/* Skin grid */}
          <div className="mt-1 grid gap-2.5 pb-1 sm:grid-cols-2">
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
                  className={`flex items-center gap-3 rounded-2xl p-2.5 text-left transition-all ${
                    active
                      ? 'bg-white shadow-md ring-2 ring-[#D93829]'
                      : 'bg-white/85 shadow-sm hover:bg-white'
                  }`}
                >
                  <SkinThumbCanvas skinId={skin.id} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate font-display text-sm font-bold text-[#1C2026] sm:text-base">
                        {skin.name}
                      </h3>
                      {active && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D93829] text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#6B7280]">
                      {skin.effectLabel}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#4B5563]">
                      {skin.bulletLabel} · {skin.killLabel}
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
