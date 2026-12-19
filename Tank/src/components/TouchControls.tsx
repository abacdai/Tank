import { useCallback, useEffect, useRef, useState } from 'react';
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
  const pointerIdRef = useRef<number | null>(null);
  const maxRadius = compact ? 34 : 42;

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const updateStickFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      let dx = rotatedLandscape ? rawDy : rawDx;
      let dy = rotatedLandscape ? -rawDx : rawDy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }

      setKnobOffset({ x: dx, y: dy });
      onChange(
        Number((dx / maxRadius).toFixed(3)),
        Number((dy / maxRadius).toFixed(3))
      );
    },
    [maxRadius, onChange, rotatedLandscape]
  );

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setIsDragging(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  }, [onChange]);

  useEffect(() => {
    window.addEventListener('blur', resetStick);
    return () => window.removeEventListener('blur', resetStick);
  }, [resetStick]);

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuetext={`${knobOffset.x}, ${knobOffset.y}`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        setIsDragging(true);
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
      className={`pointer-events-auto relative flex cursor-grab items-center justify-center rounded-full border-2 border-[#1C2026]/20 bg-[#FAF8F4]/85 shadow-sm select-none touch-none active:cursor-grabbing ${
        compact ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-32 w-32'
      }`}
    >
      <div className="pointer-events-none absolute inset-3.5 rounded-full border border-dashed border-[#1C2026]/15" />
      <div className="pointer-events-none absolute h-px w-full bg-[#1C2026]/10" />
      <div className="pointer-events-none absolute h-full w-px bg-[#1C2026]/10" />

      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          backgroundColor: isDragging ? accentHex : '#242830',
          borderColor: isDragging ? accentHex : '#1C2026',
        }}
        className={`pointer-events-none flex items-center justify-center rounded-full border-2 shadow-md ${
          compact ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-13 w-13'
        }`}
      >
        <div className="h-3 w-3 rounded-full bg-[#FAF8F4]/85" />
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
  const [isFiring, setIsFiring] = useState(false);

  const resetFire = useCallback(() => {
    pointerIdRef.current = null;
    setIsFiring(false);
    onChange(false);
  }, [onChange]);

  useEffect(() => {
    window.addEventListener('blur', resetFire);
    return () => window.removeEventListener('blur', resetFire);
  }, [resetFire]);

  return (
    <button
      type="button"
      className={`pointer-events-auto flex flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-md select-none touch-none transition-transform ${bgClass} ${
        compact ? 'h-14 w-14 sm:h-16 sm:w-16' : 'h-18 w-18'
      } ${isFiring ? 'scale-92' : ''}`}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        setIsFiring(true);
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
    >
      <Crosshair className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
      <span className="font-display text-[10px] font-bold tracking-wide">{label}</span>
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
      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-30 flex items-end justify-between px-1.5 sm:bottom-3 sm:px-3">
        <div className="flex items-end gap-1.5 sm:gap-2.5">
          <JoystickPad
            accentHex="#D93829"
            compact
            rotatedLandscape={rotatedLandscape}
            ariaLabel="Joystick Người chơi 1"
            onChange={emitP1Joy}
          />
          <FireButton
            bgClass="border-[#991B1B] bg-[#D93829] hover:bg-[#B91C1C]"
            compact
            label="BẮN 1"
            onChange={emitP1Fire}
          />
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2.5">
          <FireButton
            bgClass="border-[#1E3A8A] bg-[#2563EB] hover:bg-[#1D4ED8]"
            compact
            label="BẮN 2"
            onChange={emitP2Fire}
          />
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
    <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-30 flex items-end justify-between px-2 sm:bottom-3.5 sm:px-4">
      <JoystickPad
        accentHex="#D93829"
        rotatedLandscape={rotatedLandscape}
        ariaLabel="Cần điều khiển Joystick"
        onChange={emitP1Joy}
      />
      <FireButton
        bgClass="border-[#991B1B] bg-[#D93829] hover:bg-[#B91C1C]"
        label="BẮN"
        onChange={emitP1Fire}
      />
    </div>
  );
}
