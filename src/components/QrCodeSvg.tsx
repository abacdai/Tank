import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  level?: 'L' | 'M' | 'Q' | 'H';
}

export function QrCodeSvg({ value, size = 148, className = '', level = 'M' }: QrCodeSvgProps) {
  const { count, path } = useMemo(() => {
    const qr = qrcode(0, level);
    qr.addData(value);
    qr.make();
    const moduleCount = qr.getModuleCount();
    const parts: string[] = [];
    for (let r = 0; r < moduleCount; r += 1) {
      for (let c = 0; c < moduleCount; c += 1) {
        if (qr.isDark(r, c)) {
          parts.push(`M${c + 2},${r + 2}h1v1h-1z`);
        }
      }
    }
    return { count: moduleCount, path: parts.join('') };
  }, [value, level]);

  const viewSize = count + 4;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      className={className}
      role="img"
      aria-label={`Mã QR kết nối`}
    >
      <rect width={viewSize} height={viewSize} fill="#FFFFFF" rx="1" />
      <path d={path} fill="#1C2026" />
    </svg>
  );
}
