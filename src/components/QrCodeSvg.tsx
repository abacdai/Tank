import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  level?: 'L' | 'M' | 'Q' | 'H';
}

export function QrCodeSvg({ value, size = 148, className = '', level = 'M' }: QrCodeSvgProps) {
  const modules = useMemo(() => {
    const qr = qrcode(0, level);
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const cells: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (qr.isDark(r, c)) {
          cells.push({ x: c, y: r });
        }
      }
    }
    return { count, cells };
  }, [value]);

  const pad = 2;
  const viewSize = modules.count + pad * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      className={className}
      role="img"
      aria-label={`Mã QR truy cập ${value}`}
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" rx="1" />
      {modules.cells.map((cell) => (
        <rect
          key={`${cell.x}_${cell.y}`}
          x={cell.x + pad}
          y={cell.y + pad}
          width={1}
          height={1}
          fill="#1C2026"
        />
      ))}
    </svg>
  );
}
