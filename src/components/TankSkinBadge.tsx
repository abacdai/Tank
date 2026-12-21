import { useEffect, useRef } from 'react';
import type { TankColorId, TankSkinId } from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';

interface TankSkinBadgeProps {
  skinId: TankSkinId;
  color: TankColorId;
  size?: number;
}

export function TankSkinBadge({ skinId, color, size = 34 }: TankSkinBadgeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = size;
    const h = Math.round(size * 0.78);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.translate(w * 0.44, h * 0.5);
    const scale = (size / 54);
    ctx.scale(scale, scale);
    drawTankVehicle(ctx, skinId, TANK_PALETTES[color], 0, null, 0);
    ctx.restore();
  }, [skinId, color, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: Math.round(size * 0.78) }}
      className="block shrink-0"
    />
  );
}
