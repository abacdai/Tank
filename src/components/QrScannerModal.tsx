import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import jsQR from 'jsqr';

interface QrScannerModalProps {
  title: string;
  hint: string;
  onScan: (value: string) => void;
  onClose: () => void;
  accept?: (value: string) => boolean;
}

interface NativeBarcodeDetector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<Array<{ rawValue: string }>>;
}

const defaultAccept = (raw: string) =>
  raw.startsWith('M1') || raw.startsWith('M2') || raw.startsWith('MT1') || raw.startsWith('MT2');

export function QrScannerModal({ title, hint, onScan, onClose, accept }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const acceptRef = useRef(accept ?? defaultAccept);
  acceptRef.current = accept ?? defaultAccept;
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;

    let nativeDetector: NativeBarcodeDetector | null = null;
    if (DetectorCtor) {
      try {
        nativeDetector = new DetectorCtor({ formats: ['qr_code'] });
      } catch {
        nativeDetector = null;
      }
    }

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Trình duyệt không cho phép mở camera. Hãy dùng nút Dán mã.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        if (!stopped) {
          setError('Không mở được camera (hãy cấp quyền camera hoặc dùng nút Dán mã).');
        }
        return;
      }
      if (stopped) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        if (!stopped) setError('Không phát được hình từ camera. Hãy dùng nút Dán mã.');
        return;
      }

      let lastTick = 0;
      const scanFrame = async (now: number) => {
        if (stopped) return;
        rafId = requestAnimationFrame((t) => void scanFrame(t));
        if (now - lastTick < 140) return;
        lastTick = now;

        const v = videoRef.current;
        if (!v || v.readyState < 2 || !v.videoWidth || !v.videoHeight) return;

        if (nativeDetector) {
          try {
            const results = await nativeDetector.detect(v);
            const raw = results[0]?.rawValue?.trim();
            if (raw && acceptRef.current(raw)) {
              stopped = true;
              onScanRef.current(raw);
              return;
            }
          } catch {
            nativeDetector = null;
          }
        }

        const canvas = canvasRef.current;
        if (!canvas) return;
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
        const w = Math.floor(v.videoWidth * scale);
        const h = Math.floor(v.videoHeight * scale);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(v, 0, 0, w, h);
        const img = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(img.data, w, h, { inversionAttempts: 'attemptBoth' });
        const raw = decoded?.data?.trim();
        if (raw && acceptRef.current(raw)) {
          stopped = true;
          onScanRef.current(raw);
        }
      };

      rafId = requestAnimationFrame((t) => void scanFrame(t));
    };

    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      if (stream) {
        for (const t of stream.getTracks()) t.stop();
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/65 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold text-[#1C2026]">
            <Camera className="h-5 w-5 text-[#D93829]" />
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            aria-label="Đóng camera"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-xs font-medium text-[#6B7280]">{hint}</p>

        <div className="relative mt-3.5 aspect-square w-full overflow-hidden rounded-2xl bg-[#1C2026]">
          <video
            ref={videoRef}
            muted
            playsInline
            className="h-full w-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />
          {!error && (
            <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-white/75" />
          )}
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#1C2026]/90 p-5 text-center text-sm font-semibold text-white">
              {error}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-11 w-full rounded-xl bg-white text-sm font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#EAE5DA]"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
