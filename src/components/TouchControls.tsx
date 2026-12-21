import { useCallback, useEffect, useRef } from 'react';
import { Crosshair } from 'lucide-react';
import type { ClientInputState } from '../shared/gameTypes.ts';

interface TouchControlsProps {
  onInputChange: (next: ClientInputState) => void;
  onP2InputChange?: (next: ClientInputState) => void;
  dualPlayer?: boolean;
  rotatedLandscape?: boolean;
}

interface JoystickPadProps {
  accentHex: string;
  compact?: boolean;
  rotatedLandscape: boolean;
  ariaLabel: string;
  onChange: (joyX: number, joyY: number) => void;
}

function JoystickPad({
  accentHex,
  compact = false,
  rotatedLandscape,
  ariaLabel,
  onChange,
}: JoystickPadProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = compact ? 36 : 46;

  const paintVisual = useCallback(
    (dx: number, dy: number, active: boolean) => {
      const knob = knobRef.current;
      if (knob) {
        knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        knob.style.backgroundColor = active ? accentHex : 'rgba(28, 32, 38, 0.78)';
        knob.style.borderColor = active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.65)';
      }
      const ring = ringRef.current;
      if (ring) {
        ring.style.borderColor = active ? `${accentHex}99` : 'rgba(28, 32, 38, 0.25)';
        ring.style.backgroundColor = active
          ? 'rgba(250, 248, 244, 0.52)'
          : 'rgba(250, 248, 244, 0.36)';
      }
    },
    [accentHex]
  );

  const updateStickFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const origin = originRef.current;
      const rawDx = clientX - origin.x;
      const rawDy = clientY - origin.y;
      let dx = rotatedLandscape ? rawDy : rawDx;
      let dy = rotatedLandscape ? -rawDx : rawDy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      paintVisual(dx, dy, true);
      onChange(
        Number((dx / maxRadius).toFixed(3)),
        Number((dy / maxRadius).toFixed(3))
      );
    },
    [maxRadius, onChange, paintVisual, rotatedLandscape]
  );

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    if (ringRef.current) {
      ringRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
    paintVisual(0, 0, false);
    onChange(0, 0);
  }, [onChange, paintVisual]);

  useEffect(() => {
    window.addEventListener('blur', resetStick);
    return () => window.removeEventListener('blur', resetStick);
  }, [resetStick]);

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;

        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxShift = compact ? 18 : 24;
        const shiftX = Math.max(-maxShift, Math.min(maxShift, e.clientX - cx));
        const shiftY = Math.max(-maxShift, Math.min(maxShift, e.clientY - cy));

        originRef.current = { x: cx + shiftX, y: cy + shiftY };
        if (ringRef.current) {
          const rx = rotatedLandscape ? shiftY : shiftX;
          const ry = rotatedLandscape ? -shiftX : shiftY;
          ringRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
        }
        updateStickFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateStickFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          resetStick();
        }
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          resetStick();
        }
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) {
          resetStick();
        }
      }}
      className={`pointer-events-auto relative flex cursor-grab items-center justify-center select-none touch-none active:cursor-grabbing ${
        compact ? 'h-32 w-32 sm:h-36 sm:w-36' : 'h-40 w-40 sm:h-44 sm:w-44'
      }`}
    >
      <div
        ref={ringRef}
        className={`pointer-events-none relative flex items-center justify-center rounded-full border-2 border-[#1C2026]/25 bg-[#FAF8F4]/36 shadow-sm backdrop-blur-[1px] transition-colors ${
          compact ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-30 w-30 sm:h-34 sm:w-34'
        }`}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-[#1C2026]/18" />
        <div className="pointer-events-none absolute h-px w-full bg-[#1C2026]/12" />
        <div className="pointer-events-none absolute h-full w-px bg-[#1C2026]/12" />

        <div
          ref={knobRef}
          style={{
            backgroundColor: 'rgba(28, 32, 38, 0.78)',
            borderColor: 'rgba(255, 255, 255, 0.65)',
          }}
          className={`pointer-events-none flex items-center justify-center rounded-full border-2 shadow-md ${
            compact ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-12 w-12 sm:h-13 sm:w-13'
          }`}
        >
          <div className="h-3 w-3 rounded-full bg-white/85" />
        </div>
      </div>
    </div>
  );
}

interface FireButtonProps {
  bgClass: string;
  compact?: boolean;
  label: string;
  onChange: (firing: boolean) => void;
}

function FireButton({ bgClass, compact = false, label, onChange }: FireButtonProps) {
  const pointerIdRef = useRef<number | null>(null);
  const btnRef = useRef<HTMLDivElement | null>(null);

  const setPressed = useCallback((pressed: boolean) => {
    const el = btnRef.current;
    if (!el) return;
    el.style.transform = pressed ? 'scale(0.92)' : 'scale(1)';
    el.style.opacity = pressed ? '0.96' : '0.82';
  }, []);

  const resetFire = useCallback(() => {
    pointerIdRef.current = null;
    setPressed(false);
    onChange(false);
  }, [onChange, setPressed]);

  useEffect(() => {
    window.addEventListener('blur', resetFire);
    return () => window.removeEventListener('blur', resetFire);
  }, [resetFire]);

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        setPressed(true);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(12);
          } catch {
            // Ignore vibration failures on unsupported devices
          }
        }
        onChange(true);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          resetFire();
        }
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          resetFire();
        }
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) {
          resetFire();
        }
      }}
      className="pointer-events-auto p-3 select-none touch-none"
    >
      <div
        ref={btnRef}
        style={{ opacity: 0.82 }}
        className={`pointer-events-none flex flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-lg transition-transform ${bgClass} ${
          compact ? 'h-16 w-16 sm:h-18 sm:w-18' : 'h-20 w-20 sm:h-22 sm:w-22'
        }`}
      >
        <Crosshair className={compact ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-7 w-7'} />
        <span className="font-display text-[10px] font-bold tracking-wide">{label}</span>
      </div>
    </button>
  );
}

const DEFAULT_STATE: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

export function TouchControls({
  onInputChange,
  onP2InputChange,
  dualPlayer = false,
  rotatedLandscape = false,
}: TouchControlsProps) {
  const p1StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });
  const p2StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });

  const emitP1Joy = useCallback(
    (joyX: number, joyY: number) => {
      p1StateRef.current = { ...p1StateRef.current, joyX, joyY };
      onInputChange(p1StateRef.current);
    },
    [onInputChange]
  );

  const emitP1Fire = useCallback(
    (fire: boolean) => {
      p1StateRef.current = { ...p1StateRef.current, fire };
      onInputChange(p1StateRef.current);
    },
    [onInputChange]
  );

  const emitP2Joy = useCallback(
    (joyX: number, joyY: number) => {
      if (!onP2InputChange) return;
      p2StateRef.current = { ...p2StateRef.current, joyX, joyY };
      onP2InputChange(p2StateRef.current);
    },
    [onP2InputChange]
  );

  const emitP2Fire = useCallback(
    (fire: boolean) => {
      if (!onP2InputChange) return;
      p2StateRef.current = { ...p2StateRef.current, fire };
      onP2InputChange(p2StateRef.current);
    },
    [onP2InputChange]
  );

  if (dualPlayer) {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-1 pb-1 sm:px-2.5 sm:pb-2.5">
        <div className="flex items-end">
          <JoystickPad
            accentHex="#D93829"
            compact
            rotatedLandscape={rotatedLandscape}
            ariaLabel="Joystick Người chơi 1"
            onChange={emitP1Joy}
          />
          <div className="mb-10 -ml-1 sm:mb-12 sm:ml-0">
            <FireButton
              bgClass="border-[#991B1B] bg-[#D93829]/90"
              compact
              label="BẮN 1"
              onChange={emitP1Fire}
            />
          </div>
        </div>

        <div className="flex items-end">
          <div className="mb-10 -mr-1 sm:mb-12 sm:mr-0">
            <FireButton
              bgClass="border-[#1E3A8A] bg-[#2563EB]/90"
              compact
              label="BẮN 2"
              onChange={emitP2Fire}
            />
          </div>
          <JoystickPad
            accentHex="#2563EB"
            compact
            rotatedLandscape={rotatedLandscape}
            ariaLabel="Joystick Người chơi 2"
            onChange={emitP2Joy}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-1.5 pb-1.5 sm:px-4 sm:pb-3">
      <JoystickPad
        accentHex="#D93829"
        rotatedLandscape={rotatedLandscape}
        ariaLabel="Cần điều khiển Joystick"
        onChange={emitP1Joy}
      />
      <div className="pb-2 pr-1 sm:pb-3 sm:pr-2">
        <FireButton
          bgClass="border-[#991B1B] bg-[#D93829]/90"
          label="BẮN"
          onChange={emitP1Fire}
        />
      </div>
    </div>
  );
}
