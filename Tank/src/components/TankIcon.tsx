import type { TankColorId } from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';

interface TankIconProps {
  color: TankColorId;
  size?: number;
  className?: string;
}

export function TankIcon({ color, size = 28, className = '' }: TankIconProps) {
  const pal = TANK_PALETTES[color];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="5" y="7" width="22" height="5" rx="1.5" fill="#242830" />
      <rect x="5" y="24" width="22" height="5" rx="1.5" fill="#242830" />
      <rect x="7" y="10" width="18" height="16" rx="2.5" fill={pal.body} stroke={pal.dark} strokeWidth="1.5" />
      <rect x="18" y="16" width="14" height="4" rx="1" fill="#242830" />
      <circle cx="16" cy="18" r="5.5" fill={pal.dark} stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="16" cy="18" r="2.2" fill={pal.light} />
    </svg>
  );
}

export function MrThankLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/file_00000000fdf48211b0848aff82d74a48_63ed85f9.png"
      alt="Mr Thank"
      className={`h-14 w-auto object-contain select-none ${className}`}
      draggable={false}
    />
  );
}
