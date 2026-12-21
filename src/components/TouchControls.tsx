import { useCallback, useEffect, useRef } from 'react';
import { Crosshair } from 'lucide-react';
import type { ClientInputState } from '../shared/gameTypes.ts';

interface TouchControlsProps {
  onInputChange: (next: ClientInputState) => void;
  onP2InputChange?: (next: ClientInputState) => void;
  onP3InputChange?: (next: ClientInputState) => void;
  onP4InputChange?: (next: ClientInputState) => void;
  dualPlayer?: boolean;
  playerCount?: number;
  rotatedLandscape?: boolean;
}

interface JoystickPadProps {
  accentHex: string;
  rotatedLandscape: boolean;
  ariaLabel: string;
  onChange: (joyX: number, joyY: number) => void;
}

function JoystickPad({
  accentHex,
  rotatedLandscape,
  ariaLabel,
  onChange,
}: JoystickPadProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = 46;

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
        const maxShift = 24;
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
      className="pointer-events-auto relative flex h-40 w-40 cursor-grab items-center justify-center select-none touch-none active:cursor-grabbing sm:h-44 sm:w-44"
    >
      <div
        ref={ringRef}
        className="pointer-events-none relative flex h-30 w-30 items-center justify-center rounded-full border-2 border-[#1C2026]/25 bg-[#FAF8F4]/36 shadow-sm backdrop-blur-[1px] transition-colors sm:h-34 sm:w-34"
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
          className="pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-md sm:h-13 sm:w-13"
        >
          <div className="h-3 w-3 rounded-full bg-white/85" />
        </div>
      </div>
    </div>
  );
}

interface FireButtonProps {
  bgClass: string;
  label: string;
  onChange: (firing: boolean) => void;
}

function FireButton({ bgClass, label, onChange }: FireButtonProps) {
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
      className="pointer-events-auto p-1.5 select-none touch-none sm:p-2"
    >
      <div
        ref={btnRef}
        style={{ opacity: 0.82 }}
        className={`pointer-events-none flex h-20 w-20 flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-lg transition-transform sm:h-22 sm:w-22 ${bgClass}`}
      >
        <Crosshair className="h-7 w-7" />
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
  onP3InputChange,
  onP4InputChange,
  dualPlayer = false,
  playerCount,
  rotatedLandscape = false,
}: TouchControlsProps) {
  const effectivePlayers = playerCount ?? (dualPlayer ? 2 : 1);
  const p1StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });
  const p2StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });
  const p3StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });
  const p4StateRef = useRef<ClientInputState>({ ...DEFAULT_STATE });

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

  const emitP3Joy = useCallback(
    (joyX: number, joyY: number) => {
      if (!onP3InputChange) return;
      p3StateRef.current = { ...p3StateRef.current, joyX, joyY };
      onP3InputChange(p3StateRef.current);
    },
    [onP3InputChange]
  );

  const emitP3Fire = useCallback(
    (fire: boolean) => {
      if (!onP3InputChange) return;
      p3StateRef.current = { ...p3StateRef.current, fire };
      onP3InputChange(p3StateRef.current);
    },
    [onP3InputChange]
  );

  const emitP4Joy = useCallback(
    (joyX: number, joyY: number) => {
      if (!onP4InputChange) return;
      p4StateRef.current = { ...p4StateRef.current, joyX, joyY };
      onP4InputChange(p4StateRef.current);
    },
    [onP4InputChange]
  );

  const emitP4Fire = useCallback(
    (fire: boolean) => {
      if (!onP4InputChange) return;
      p4StateRef.current = { ...p4StateRef.current, fire };
      onP4InputChange(p4StateRef.current);
    },
    [onP4InputChange]
  );

  if (effectivePlayers >= 3) {
    return (
      <>
        {/* Top corners: full-size P3 (top-left) and optional P4 (top-right) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between px-1 pt-1 sm:px-3 sm:pt-2">
          <div className="flex items-start">
            <JoystickPad
              accentHex="#059669"
              rotatedLandscape={rotatedLandscape}
              ariaLabel="Joystick Người chơi 3"
              onChange={emitP3Joy}
            />
            <div className="-ml-1 mt-3 sm:ml-0 sm:mt-4">
              <FireButton
                bgClass="border-[#065F46] bg-[#059669]/90"
                label="BẮN 3"
                onChange={emitP3Fire}
              />
            </div>
          </div>

          {effectivePlayers >= 4 && (
            <div className="flex items-start">
              <div className="-mr-1 mt-3 sm:mr-0 sm:mt-4">
                <FireButton
                  bgClass="border-[#92400E] bg-[#D97706]/90"
                  label="BẮN 4"
                  onChange={emitP4Fire}
                />
              </div>
              <JoystickPad
                accentHex="#D97706"
                rotatedLandscape={rotatedLandscape}
                ariaLabel="Joystick Người chơi 4"
                onChange={emitP4Joy}
              />
            </div>
          )}
        </div>

        {/* Bottom corners: full-size P1 (bottom-left) and P2 (bottom-right) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-1 pb-1 sm:px-3 sm:pb-2">
          <div className="flex items-end">
            <JoystickPad
              accentHex="#D93829"
              rotatedLandscape={rotatedLandscape}
              ariaLabel="Joystick Người chơi 1"
              onChange={emitP1Joy}
            />
            <div className="-ml-1 mb-3 sm:ml-0 sm:mb-4">
              <FireButton
                bgClass="border-[#991B1B] bg-[#D93829]/90"
                label="BẮN 1"
                onChange={emitP1Fire}
              />
            </div>
          </div>

          <div className="flex items-end">
            <div className="-mr-1 mb-3 sm:mr-0 sm:mb-4">
              <FireButton
                bgClass="border-[#1E3A8A] bg-[#2563EB]/90"
                label="BẮN 2"
                onChange={emitP2Fire}
              />
            </div>
            <JoystickPad
              accentHex="#2563EB"
              rotatedLandscape={rotatedLandscape}
              ariaLabel="Joystick Người chơi 2"
              onChange={emitP2Joy}
            />
          </div>
        </div>
      </>
    );
  }

  if (effectivePlayers === 2) {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between px-1 pb-1 sm:px-3 sm:pb-2.5">
        <div className="flex items-end">
          <JoystickPad
            accentHex="#D93829"
            rotatedLandscape={rotatedLandscape}
            ariaLabel="Joystick Người chơi 1"
            onChange={emitP1Joy}
          />
          <div className="-ml-1 mb-3 sm:ml-0 sm:mb-4">
            <FireButton
              bgClass="border-[#991B1B] bg-[#D93829]/90"
              label="BẮN 1"
              onChange={emitP1Fire}
            />
          </div>
        </div>

        <div className="flex items-end">
          <div className="-mr-1 mb-3 sm:mr-0 sm:mb-4">
            <FireButton
              bgClass="border-[#1E3A8A] bg-[#2563EB]/90"
              label="BẮN 2"
              onChange={emitP2Fire}
            />
          </div>
          <JoystickPad
            accentHex="#2563EB"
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
