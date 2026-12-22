/**
 * Dedicated full-screen console-style gamepad for Royale phone controllers.
 * Zero game canvas — centers an oversized ergonomic analog thumbstick and
 * fire trigger with a compact player badge in the bridge.
 * No Wake Lock or vibration (per D24).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import type { ClientInputState } from '../shared/gameTypes.ts';

interface RoyaleGamepadProps {
  playerName: string;
  accentHex: string;
  accentDarkHex: string;
  score: number;
  alive: boolean;
  phase: 'PLAYING' | 'ROUND_END';
  rotatedLandscape: boolean;
  onInputChange: (next: ClientInputState) => void;
}

export function RoyaleGamepad({
  playerName,
  accentHex,
  accentDarkHex,
  score,
  alive,
  phase,
  rotatedLandscape,
  onInputChange,
}: RoyaleGamepadProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 844, h: 390 };
    return rotatedLandscape
      ? { w: window.innerHeight, h: window.innerWidth }
      : { w: window.innerWidth, h: window.innerHeight };
  });

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rotatedLandscape]);

  const inputRef = useRef<ClientInputState>({
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false,
    joyX: 0,
    joyY: 0,
  });

  const emitInput = useCallback(
    (patch: Partial<ClientInputState>) => {
      const next: ClientInputState = { ...inputRef.current, ...patch };
      inputRef.current = next;
      onInputChange(next);
    },
    [onInputChange]
  );

  // Compute oversized console proportions from actual viewport space
  const usableH = Math.max(240, box.h - 48);
  const usableW = Math.max(360, box.w - 32);
  const stickSize = Math.round(
    Math.max(150, Math.min(usableH * 0.72, usableW * 0.34, 290))
  );
  const knobSize = Math.round(stickSize * 0.48);
  const fireSize = Math.round(
    Math.max(136, Math.min(usableH * 0.65, usableW * 0.3, 258))
  );
  const maxTravel = Math.round(stickSize * 0.33);
  const maxOriginShift = Math.round(stickSize * 0.1);
  const centerWidth = Math.round(
    Math.max(108, Math.min(usableW - stickSize - fireSize - 72, 220))
  );
  const isCompact = usableW < 620 || usableH < 300;

  // Direct DOM refs for zero-latency 60fps+ stick & trigger feedback
  const stickRingRef = useRef<HTMLDivElement | null>(null);
  const stickKnobRef = useRef<HTMLDivElement | null>(null);
  const stickPointerRef = useRef<number | null>(null);
  const stickOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const fireBtnRef = useRef<HTMLButtonElement | null>(null);
  const firePointerRef = useRef<number | null>(null);

  const paintStick = useCallback(
    (dx: number, dy: number, active: boolean) => {
      const knob = stickKnobRef.current;
      if (knob) {
        knob.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${active ? 1.04 : 1})`;
        knob.style.boxShadow = active
          ? `0 10px 22px rgba(28,32,38,0.34), 0 0 0 3px ${accentHex}, inset 0 4px 10px rgba(255,255,255,0.22)`
          : '0 8px 18px rgba(28,32,38,0.28), 0 0 0 2px rgba(255,255,255,0.35), inset 0 4px 10px rgba(255,255,255,0.18)';
      }
      const ring = stickRingRef.current;
      if (ring) {
        ring.style.borderColor = active ? accentHex : 'rgba(28,32,38,0.22)';
      }
    },
    [accentHex]
  );

  const updateStick = useCallback(
    (clientX: number, clientY: number) => {
      const rawDx = clientX - stickOriginRef.current.x;
      const rawDy = clientY - stickOriginRef.current.y;
      let dx = rotatedLandscape ? rawDy : rawDx;
      let dy = rotatedLandscape ? -rawDx : rawDy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxTravel) {
        dx = (dx / dist) * maxTravel;
        dy = (dy / dist) * maxTravel;
      }
      paintStick(dx, dy, true);
      emitInput({
        joyX: Number((dx / maxTravel).toFixed(3)),
        joyY: Number((dy / maxTravel).toFixed(3)),
      });
    },
    [emitInput, maxTravel, paintStick, rotatedLandscape]
  );

  const resetStick = useCallback(() => {
    stickPointerRef.current = null;
    if (stickRingRef.current) {
      stickRingRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
    paintStick(0, 0, false);
    emitInput({ joyX: 0, joyY: 0 });
  }, [emitInput, paintStick]);

  const paintFire = useCallback((pressed: boolean) => {
    const btn = fireBtnRef.current;
    if (!btn) return;
    btn.style.transform = pressed ? 'translate3d(0, 6px, 0) scale(0.97)' : 'translate3d(0, 0, 0) scale(1)';
    btn.style.boxShadow = pressed
      ? '0 3px 0 #7F1D1D, 0 6px 14px rgba(127,29,29,0.32), inset 0 6px 16px rgba(0,0,0,0.26)'
      : '0 10px 0 #991B1B, 0 18px 34px rgba(153,27,27,0.32), inset 0 6px 14px rgba(255,255,255,0.24)';
  }, []);

  const resetFire = useCallback(() => {
    firePointerRef.current = null;
    paintFire(false);
    emitInput({ fire: false });
  }, [emitInput, paintFire]);

  useEffect(() => {
    const onBlur = () => {
      resetStick();
      resetFire();
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [resetFire, resetStick]);

  const statusText =
    phase === 'ROUND_END'
      ? 'Hết hiệp'
      : alive
      ? 'Đang chiến đấu'
      : 'Đã bị hạ';

  const statusColor =
    phase === 'ROUND_END'
      ? '#B45309'
      : alive
      ? '#047857'
      : '#B91C1C';

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full select-none items-center justify-center overflow-hidden bg-[#E2DDD2] px-3 pt-11 pb-3 touch-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, #F2EEE6 0%, #DFD9CC 70%, #CFC8B8 100%)',
      }}
    >
      {/* Sculpted console controller body centered in viewport */}
      <div
        className="relative flex items-center justify-between border border-[#1C2026]/18 bg-[#FAF8F4] shadow-[0_24px_60px_rgba(28,32,38,0.18),0_6px_0_#D1CBBF,inset_0_2px_0_rgba(255,255,255,0.9)]"
        style={{
          width: Math.min(usableW, stickSize + fireSize + centerWidth + 96),
          height: Math.min(usableH, Math.max(stickSize, fireSize) + (isCompact ? 42 : 68)),
          borderRadius: Math.round(Math.max(46, Math.min(82, usableH * 0.28))),
          paddingLeft: isCompact ? 18 : 30,
          paddingRight: isCompact ? 18 : 30,
        }}
      >
        {/* Subtle ergonomic outer grip accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 h-16 w-1 -translate-y-1/2 rounded-full bg-[#1C2026]/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 h-16 w-1 -translate-y-1/2 rounded-full bg-[#1C2026]/10"
        />

        {/* LEFT: Oversized Analog Thumbstick */}
        <div
          style={{ width: stickSize, height: stickSize }}
          className="relative flex shrink-0 items-center justify-center"
        >
          {/* Generous touch capture pad */}
          <div
            role="slider"
            aria-label="Cần điều khiển di chuyển"
            aria-valuenow={0}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              stickPointerRef.current = e.pointerId;
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const shiftX = Math.max(-maxOriginShift, Math.min(maxOriginShift, e.clientX - cx));
              const shiftY = Math.max(-maxOriginShift, Math.min(maxOriginShift, e.clientY - cy));
              stickOriginRef.current = { x: cx + shiftX, y: cy + shiftY };
              if (stickRingRef.current) {
                const rx = rotatedLandscape ? shiftY : shiftX;
                const ry = rotatedLandscape ? -shiftX : shiftY;
                stickRingRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
              }
              updateStick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPointerRef.current !== e.pointerId) return;
              updateStick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (stickPointerRef.current === e.pointerId) {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                resetStick();
              }
            }}
            onPointerCancel={(e) => {
              if (stickPointerRef.current === e.pointerId) resetStick();
            }}
            onLostPointerCapture={() => {
              if (stickPointerRef.current !== null) resetStick();
            }}
            style={{
              width: stickSize + 44,
              height: stickSize + 44,
            }}
            className="relative flex cursor-grab items-center justify-center rounded-full touch-none active:cursor-grabbing"
          >
            {/* Recessed well */}
            <div
              ref={stickRingRef}
              style={{ width: stickSize, height: stickSize }}
              className="pointer-events-none relative flex items-center justify-center rounded-full border-[3px] border-[#1C2026]/22 bg-[#E9E4D9] shadow-[inset_0_10px_24px_rgba(28,32,38,0.16),0_2px_0_rgba(255,255,255,0.8)] transition-colors duration-100"
            >
              {/* Subtle cardinal directional notches */}
              <span className="absolute top-3 left-1/2 h-3 w-1 -translate-x-1/2 rounded-full bg-[#1C2026]/25" />
              <span className="absolute bottom-3 left-1/2 h-3 w-1 -translate-x-1/2 rounded-full bg-[#1C2026]/25" />
              <span className="absolute top-1/2 left-3 h-1 w-3 -translate-y-1/2 rounded-full bg-[#1C2026]/25" />
              <span className="absolute top-1/2 right-3 h-1 w-3 -translate-y-1/2 rounded-full bg-[#1C2026]/25" />

              {/* Inner guide ring */}
              <div
                style={{ width: Math.round(stickSize * 0.68), height: Math.round(stickSize * 0.68) }}
                className="pointer-events-none rounded-full border border-dashed border-[#1C2026]/15"
              />

              {/* Sculpted thumbstick cap */}
              <div
                ref={stickKnobRef}
                style={{
                  width: knobSize,
                  height: knobSize,
                  background: 'radial-gradient(circle at 38% 32%, #3A404B 0%, #1C2026 70%, #111318 100%)',
                  boxShadow:
                    '0 8px 18px rgba(28,32,38,0.28), 0 0 0 2px rgba(255,255,255,0.35), inset 0 4px 10px rgba(255,255,255,0.18)',
                }}
                className="pointer-events-none absolute flex items-center justify-center rounded-full"
              >
                <div
                  style={{
                    width: Math.round(knobSize * 0.62),
                    height: Math.round(knobSize * 0.62),
                    borderColor: accentHex,
                  }}
                  className="flex items-center justify-center rounded-full border-2 bg-[#16191E] shadow-[inset_0_4px_10px_rgba(0,0,0,0.55)]"
                >
                  <div
                    style={{
                      width: Math.round(knobSize * 0.18),
                      height: Math.round(knobSize * 0.18),
                      backgroundColor: accentHex,
                    }}
                    className="rounded-full opacity-90"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: Console bridge badge */}
        <div
          style={{ width: centerWidth }}
          className="flex shrink-0 flex-col items-center justify-center gap-2 text-center"
        >
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-[#1C2026]/12 bg-[#EFECE4] px-3 py-2.5 shadow-[inset_0_2px_6px_rgba(28,32,38,0.08)] w-full">
            <div className="flex items-center gap-1.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-white shadow-sm"
                style={{ backgroundColor: accentHex, borderColor: accentDarkHex }}
              />
              <span className="truncate text-xs font-bold text-[#1C2026] max-w-[120px]">
                {playerName}
              </span>
            </div>

            <div className="font-mono-tabular text-2xl sm:text-3xl font-bold leading-none text-[#1C2026]">
              {score}
            </div>
            <div className="text-[10px] font-bold tracking-wider uppercase text-[#6B7280]">
              ĐIỂM
            </div>
          </div>

          <span
            className="text-[11px] font-bold tracking-wide"
            style={{ color: statusColor }}
          >
            {statusText}
          </span>
        </div>

        {/* RIGHT: Oversized Console Fire Trigger */}
        <div
          style={{ width: fireSize, height: fireSize }}
          className="relative flex shrink-0 items-center justify-center"
        >
          {/* Subtle recessed collar */}
          <div
            style={{ width: fireSize + 18, height: fireSize + 18 }}
            className="flex items-center justify-center rounded-full border-2 border-[#1C2026]/14 bg-[#E9E4D9] shadow-[inset_0_8px_18px_rgba(28,32,38,0.14)]"
          >
            <button
              ref={fireBtnRef}
              type="button"
              aria-label="Nút bắn"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                firePointerRef.current = e.pointerId;
                paintFire(true);
                emitInput({ fire: true });
              }}
              onPointerUp={(e) => {
                if (firePointerRef.current === e.pointerId) {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  resetFire();
                }
              }}
              onPointerCancel={(e) => {
                if (firePointerRef.current === e.pointerId) resetFire();
              }}
              onLostPointerCapture={() => {
                if (firePointerRef.current !== null) resetFire();
              }}
              style={{
                width: fireSize,
                height: fireSize,
                background:
                  'radial-gradient(circle at 38% 30%, #EF4444 0%, #D93829 62%, #B91C1C 100%)',
                boxShadow:
                  '0 10px 0 #991B1B, 0 18px 34px rgba(153,27,27,0.32), inset 0 6px 14px rgba(255,255,255,0.24)',
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-full border-[3px] border-[#FCA5A5]/60 text-white touch-none transition-transform duration-75"
            >
              <Crosshair
                style={{
                  width: Math.round(fireSize * 0.28),
                  height: Math.round(fireSize * 0.28),
                }}
                strokeWidth={2.5}
              />
              <span
                className="font-display font-bold tracking-[0.12em] uppercase"
                style={{ fontSize: Math.round(Math.max(18, fireSize * 0.145)) }}
              >
                BẮN
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
