import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import type { ClientInputState } from '../shared/gameTypes.ts';
import { computeMultiplayerTouchLayout } from './touchLayout.ts';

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
  ringSize: number;
  knobSize: number;
  hitPad: number;
  subtleAccentRing?: boolean;
  onChange: (joyX: number, joyY: number) => void;
}

function JoystickPad({
  accentHex,
  rotatedLandscape,
  ariaLabel,
  ringSize,
  knobSize,
  hitPad,
  subtleAccentRing = false,
  onChange,
}: JoystickPadProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = Math.max(24, Math.round(ringSize * 0.36));
  const maxShift = Math.max(6, Math.round(ringSize * 0.12));
  const restingBorder = subtleAccentRing ? `${accentHex}55` : 'rgba(28, 32, 38, 0.25)';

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
        ring.style.borderColor = active ? `${accentHex}B0` : restingBorder;
        ring.style.backgroundColor = active
          ? 'rgba(250, 248, 244, 0.56)'
          : 'rgba(250, 248, 244, 0.36)';
      }
    },
    [accentHex, restingBorder]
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

  const outerSize = ringSize + hitPad * 2;
  const innerInset = Math.max(8, Math.round(ringSize * 0.1));
  const dotSize = Math.max(8, Math.round(knobSize * 0.24));

  return (
    <div
      style={{ width: ringSize, height: ringSize }}
      className="relative shrink-0"
    >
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
        style={{
          width: outerSize,
          height: outerSize,
          left: -hitPad,
          top: -hitPad,
        }}
        className="pointer-events-auto absolute flex cursor-grab items-center justify-center select-none touch-none active:cursor-grabbing"
      >
        <div
          ref={ringRef}
          style={{
            width: ringSize,
            height: ringSize,
            borderColor: restingBorder,
            backgroundColor: 'rgba(250, 248, 244, 0.36)',
          }}
          className="pointer-events-none relative flex items-center justify-center rounded-full border-2 shadow-sm backdrop-blur-[1px] transition-colors"
        >
          <div
            style={{ inset: innerInset }}
            className="pointer-events-none absolute rounded-full border border-dashed border-[#1C2026]/18"
          />
          <div className="pointer-events-none absolute h-px w-full bg-[#1C2026]/12" />
          <div className="pointer-events-none absolute h-full w-px bg-[#1C2026]/12" />

          <div
            ref={knobRef}
            style={{
              width: knobSize,
              height: knobSize,
              backgroundColor: 'rgba(28, 32, 38, 0.78)',
              borderColor: 'rgba(255, 255, 255, 0.65)',
            }}
            className="pointer-events-none flex items-center justify-center rounded-full border-2 shadow-md"
          >
            <div
              style={{ width: dotSize, height: dotSize }}
              className="rounded-full bg-white/85"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface FireButtonProps {
  bgClass: string;
  label: string;
  size: number;
  onChange: (firing: boolean) => void;
}

function FireButton({ bgClass, label, size, onChange }: FireButtonProps) {
  const pointerIdRef = useRef<number | null>(null);
  const btnRef = useRef<HTMLDivElement | null>(null);

  const setPressed = useCallback((pressed: boolean) => {
    const el = btnRef.current;
    if (!el) return;
    el.style.transform = pressed ? 'scale(0.92)' : 'scale(1)';
    el.style.opacity = pressed ? '0.96' : '0.86';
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

  const iconSize = Math.max(18, Math.round(size * 0.36));
  const fontSize = size >= 66 ? 10 : size >= 54 ? 9 : 8;
  const pad = 4;

  return (
    <div style={{ width: size, height: size }} className="relative z-10 shrink-0">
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
        style={{
          width: size + pad * 2,
          height: size + pad * 2,
          left: -pad,
          top: -pad,
        }}
        className="pointer-events-auto absolute flex items-center justify-center select-none touch-none"
      >
        <div
          ref={btnRef}
          style={{ width: size, height: size, opacity: 0.86 }}
          className={`pointer-events-none flex flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-lg transition-transform ${bgClass}`}
        >
          <Crosshair style={{ width: iconSize, height: iconSize }} />
          <span
            style={{ fontSize }}
            className="font-display leading-none font-bold tracking-wide"
          >
            {label}
          </span>
        </div>
      </button>
    </div>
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
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 844, h: 390 };
    const w = window.innerWidth;
    const h = window.innerHeight;
    return rotatedLandscape ? { w: h, h: w } : { w, h };
  });

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBoxSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    read();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', read);
      return () => window.removeEventListener('resize', read);
    }
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rotatedLandscape]);

  const layout = useMemo(
    () => computeMultiplayerTouchLayout(effectivePlayers, boxSize.w, boxSize.h),
    [effectivePlayers, boxSize.w, boxSize.h]
  );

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

  const renderPlayerControls = (
    player: 1 | 2 | 3 | 4,
    orientation: 'row-joy-first' | 'row-fire-first' | 'col-joy-first' | 'col-fire-first'
  ) => {
    const meta =
      player === 1
        ? {
            hex: '#D93829',
            fireBg: 'border-[#991B1B] bg-[#D93829]/90',
            label: 'BẮN 1',
            aria: 'Joystick Người chơi 1',
            onJoy: emitP1Joy,
            onFire: emitP1Fire,
          }
        : player === 2
          ? {
              hex: '#2563EB',
              fireBg: 'border-[#1E3A8A] bg-[#2563EB]/90',
              label: 'BẮN 2',
              aria: 'Joystick Người chơi 2',
              onJoy: emitP2Joy,
              onFire: emitP2Fire,
            }
          : player === 3
            ? {
                hex: '#059669',
                fireBg: 'border-[#065F46] bg-[#059669]/90',
                label: 'BẮN 3',
                aria: 'Joystick Người chơi 3',
                onJoy: emitP3Joy,
                onFire: emitP3Fire,
              }
            : {
                hex: '#D97706',
                fireBg: 'border-[#92400E] bg-[#D97706]/90',
                label: 'BẮN 4',
                aria: 'Joystick Người chơi 4',
                onJoy: emitP4Joy,
                onFire: emitP4Fire,
              };

    const joyEl = (
      <JoystickPad
        accentHex={meta.hex}
        rotatedLandscape={rotatedLandscape}
        ariaLabel={meta.aria}
        ringSize={layout.joyRing}
        knobSize={layout.knobSize}
        hitPad={layout.hitPad}
        subtleAccentRing
        onChange={meta.onJoy}
      />
    );
    const fireEl = (
      <FireButton
        bgClass={meta.fireBg}
        label={meta.label}
        size={layout.fireSize}
        onChange={meta.onFire}
      />
    );

    const isCol = orientation === 'col-joy-first' || orientation === 'col-fire-first';
    const joyFirst = orientation === 'row-joy-first' || orientation === 'col-joy-first';

    return (
      <div
        style={{ gap: layout.gap }}
        className={`flex items-center ${isCol ? 'flex-col' : 'flex-row'}`}
      >
        {joyFirst ? (
          <>
            {joyEl}
            {fireEl}
          </>
        ) : (
          <>
            {fireEl}
            {joyEl}
          </>
        )}
      </div>
    );
  };

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-30">
      {/* 1 Player: classic spacious bottom corners */}
      {layout.mode === 'solo' && (
        <div
          style={{
            paddingLeft: layout.edgeX,
            paddingRight: layout.edgeX,
            paddingBottom: layout.edgeY,
          }}
          className="absolute inset-x-0 bottom-0 flex items-end justify-between"
        >
          <JoystickPad
            accentHex="#D93829"
            rotatedLandscape={rotatedLandscape}
            ariaLabel="Cần điều khiển Joystick"
            ringSize={layout.joyRing}
            knobSize={layout.knobSize}
            hitPad={layout.hitPad}
            onChange={emitP1Joy}
          />
          <div className="pb-1 pr-1">
            <FireButton
              bgClass="border-[#991B1B] bg-[#D93829]/90"
              label="BẮN"
              size={layout.fireSize}
              onChange={emitP1Fire}
            />
          </div>
        </div>
      )}

      {/* 2 Players on wide screens: symmetrical left/right vertical stacks clear of the maze */}
      {layout.mode === 'side-stack' && (
        <>
          <div
            style={{
              left: layout.edgeX,
              top: layout.canvasInsets.top,
              bottom: layout.edgeY,
            }}
            className="absolute flex items-center"
          >
            {renderPlayerControls(1, 'col-fire-first')}
          </div>
          <div
            style={{
              right: layout.edgeX,
              top: layout.canvasInsets.top,
              bottom: layout.edgeY,
            }}
            className="absolute flex items-center"
          >
            {renderPlayerControls(2, 'col-fire-first')}
          </div>
        </>
      )}

      {/* 2 Players on 4:3 tablets: horizontal bottom corners below the maze */}
      {layout.mode === 'bottom-pair' && (
        <div
          style={{
            paddingLeft: layout.edgeX,
            paddingRight: layout.edgeX,
            paddingBottom: layout.edgeY,
          }}
          className="absolute inset-x-0 bottom-0 flex items-end justify-between"
        >
          {renderPlayerControls(1, 'row-joy-first')}
          {renderPlayerControls(2, 'row-fire-first')}
        </div>
      )}

      {/* 3 & 4 Players on wide screens: vertical stacks tucked cleanly in the left/right gutters */}
      {layout.mode === 'corners-side' && (
        <>
          {/* Left column: P3 top-left, P1 bottom-left */}
          <div
            style={{
              left: layout.edgeX,
              top: layout.edgeY,
              bottom: layout.edgeY,
            }}
            className="absolute flex flex-col items-center justify-between"
          >
            {renderPlayerControls(3, 'col-joy-first')}
            {renderPlayerControls(1, 'col-fire-first')}
          </div>

          {/* Right column: for 3P, P2 sits centered vertically; for 4P, P4 top-right and P2 bottom-right */}
          {effectivePlayers >= 4 ? (
            <div
              style={{
                right: layout.edgeX,
                top: layout.edgeY,
                bottom: layout.edgeY,
              }}
              className="absolute flex flex-col items-center justify-between"
            >
              {renderPlayerControls(4, 'col-joy-first')}
              {renderPlayerControls(2, 'col-fire-first')}
            </div>
          ) : (
            <div
              style={{
                right: layout.edgeX,
                top: layout.edgeY,
                bottom: layout.edgeY,
              }}
              className="absolute flex flex-col items-center justify-center"
            >
              {renderPlayerControls(2, 'col-fire-first')}
            </div>
          )}
        </>
      )}

      {/* 3 & 4 Players on 4:3 tablets: horizontal pairs cleanly inside top & bottom bands */}
      {layout.mode === 'corners-band' && (
        <>
          <div
            style={{
              paddingLeft: layout.edgeX,
              paddingRight: layout.edgeX,
              paddingTop: layout.edgeY,
            }}
            className="absolute inset-x-0 top-0 flex items-start justify-between"
          >
            {renderPlayerControls(3, 'row-joy-first')}
            {effectivePlayers >= 4 && renderPlayerControls(4, 'row-fire-first')}
          </div>
          <div
            style={{
              paddingLeft: layout.edgeX,
              paddingRight: layout.edgeX,
              paddingBottom: layout.edgeY,
            }}
            className="absolute inset-x-0 bottom-0 flex items-end justify-between"
          >
            {renderPlayerControls(1, 'row-joy-first')}
            {renderPlayerControls(2, 'row-fire-first')}
          </div>
        </>
      )}
    </div>
  );
}
