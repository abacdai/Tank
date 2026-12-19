import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex h-9 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-white sm:h-10 sm:px-3"
        title="Cài đặt ứng dụng để mở offline nhanh hơn"
      >
        <Download className="h-4 w-4 text-[#D93829]" />
        <span className="hidden sm:inline">Cài app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-white sm:h-10 sm:px-3"
          title="Cài đặt trên iPhone / iPad"
        >
          <Download className="h-4 w-4 text-[#D93829]" />
          <span className="hidden sm:inline">Cài app</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-5 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#1C2026]">
                  Cài trên iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5563] hover:bg-[#EAE5DA]"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#374151]">
                <li className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[#D93829]">1.</span>
                  <span>
                    Nhấn nút <strong className="inline-flex items-center gap-1">Chia sẻ <Share className="h-3.5 w-3.5" /></strong> ở thanh công cụ Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[#D93829]">2.</span>
                  <span>
                    Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#1C2026] py-2 text-sm font-bold text-white transition-colors hover:bg-[#353941]"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
