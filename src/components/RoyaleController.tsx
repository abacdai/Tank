/**
 * Royale Mobile Controller Client.
 * Displays ONLY a dedicated oversized console-style gamepad during gameplay
 * (no game arena rendering on the phone), while keeping QrScannerModal and
 * the Become Display handoff flow intact.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Crosshair,
  Crown,
  Flag,
  MapPin,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCcw,
  Shield,
  UserX,
  WifiOff,
} from 'lucide-react';
import type {
  AvatarId,
  ClientInputState,
  ClientMessage,
  GameModeId,
  GameWorldState,
  MatchConfig,
  RoomSummary,
  ServerMessage,
  TankSkinId,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES } from '../shared/gameTypes.ts';
import { RoyaleGamepad } from './RoyaleGamepad.tsx';
import { QrScannerModal } from './QrScannerModal.tsx';
import { RoyaleDisplay } from './RoyaleDisplay.tsx';
import { useFullscreenState } from '../utils/fullscreen.ts';

const MODE_CHOICES: Array<{ id: GameModeId; label: string; icon: typeof Crosshair }> = [
  { id: 'classic', label: 'Cổ điển', icon: Crosshair },
  { id: 'control', label: 'Chiếm điểm', icon: MapPin },
  { id: 'ctf', label: 'Cướp cờ', icon: Flag },
  { id: 'tdm', label: 'Đội', icon: Shield },
];

const MAZE_SCALES: Array<{
  id: MatchConfig['mazeScale'];
  label: string;
  rectW: number;
  rectH: number;
}> = [
  { id: 'compact', label: 'Nhỏ', rectW: 14, rectH: 10 },
  { id: 'standard', label: 'Vừa', rectW: 20, rectH: 13 },
  { id: 'large', label: 'Lớn', rectW: 26, rectH: 16 },
];

const TARGET_SCORES = [3, 5, 10, 15];

const EMPTY_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

function playerTokenKey(code: string): string {
  return `mr_thank_royale_player_${code.toUpperCase()}`;
}

function parseRoyaleRoomCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4,6}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const param = u.searchParams.get('royale');
    if (param && /^[A-Za-z0-9]{4,8}$/.test(param.trim())) {
      return param.trim().toUpperCase();
    }
  } catch {
    // Not a URL
  }
  return null;
}

interface RoyaleControllerProps {
  initialRoomCode?: string;
  playerName: string;
  avatarId: AvatarId;
  skinId: TankSkinId;
  onExit: () => void;
}

export function RoyaleController({
  initialRoomCode = '',
  playerName,
  avatarId,
  skinId,
  onExit,
}: RoyaleControllerProps) {
  const [roomCodeInput, setRoomCodeInput] = useState(initialRoomCode);
  const [showScanner, setShowScanner] = useState(false);
  const [room, setRoom] = useState<RoomSummary | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [phase, setPhase] = useState<GameWorldState['phase']>('WAITING');
  const [hudWorld, setHudWorld] = useState<GameWorldState | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [confirmBecomeDisplay, setConfirmBecomeDisplay] = useState(false);
  const {
    isFullscreen,
    isSupported: fullscreenSupported,
    toggleFullscreen,
  } = useFullscreenState();
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 800,
    h: typeof window !== 'undefined' ? window.innerHeight : 600,
  }));
  const [switchedDisplay, setSwitchedDisplay] = useState<{
    room: RoomSummary;
    displayToken: string;
    world: GameWorldState;
    ws: WebSocket;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const roomRef = useRef<RoomSummary | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const keyInputRef = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputRef = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const seqRef = useRef(0);
  const switchedToDisplayRef = useRef(false);
  const activeCodeRef = useRef(initialRoomCode.toUpperCase());
  const disposedRef = useRef(false);
  const [myTankHud, setMyTankHud] = useState<{ score: number; alive: boolean }>({
    score: 0,
    alive: true,
  });
  const lastPhaseRef = useRef<GameWorldState['phase']>('WAITING');
  const lastRoundRef = useRef(0);

  useEffect(() => {
    const onResize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Harden fullscreen against pull-to-refresh / chrome peek while controlling
  useEffect(() => {
    const active = Boolean(!switchedDisplay && room && (phase === 'PLAYING' || phase === 'ROUND_END'));
    document.documentElement.classList.toggle('in-match-active', active);
    return () => {
      document.documentElement.classList.remove('in-match-active');
    };
  }, [switchedDisplay, room, phase]);

  const isAutoRotatedLandscape =
    (phase === 'PLAYING' || phase === 'ROUND_END') &&
    viewportSize.h > viewportSize.w &&
    viewportSize.w < 900;

  const sendMsg = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const joinWithSocket = useCallback(
    (codeRaw: string) => {
      const code = codeRaw.replace(/[#\s]+/g, '').toUpperCase();
      if (!code) {
        setErrorMsg('Vui lòng nhập mã phòng.');
        return;
      }
      activeCodeRef.current = code;
      setErrorMsg('');
      setConnecting(true);

      let savedToken: string | undefined;
      try {
        savedToken = localStorage.getItem(playerTokenKey(code)) || undefined;
      } catch {
        savedToken = undefined;
      }

      const sendJoin = (ws: WebSocket) => {
        const msg: ClientMessage = {
          type: 'royale:join',
          roomCode: code,
          playerName: playerName.trim().slice(0, 18) || 'Chiến binh',
          avatarId,
          skinId,
          playerToken: savedToken,
        };
        ws.send(JSON.stringify(msg));
      };

      const existing = wsRef.current;
      if (existing && existing.readyState === 1) {
        sendJoin(existing);
        return;
      }
      if (existing && existing.readyState === 0) {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposedRef.current) {
          ws.close();
          return;
        }
        sendJoin(ws);
      };

      ws.onmessage = (ev) => {
        if (switchedToDisplayRef.current) return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'royale:player_joined') {
          try {
            localStorage.setItem(playerTokenKey(msg.room.code), msg.playerToken);
          } catch {
            // Ignore storage restrictions
          }
          setConnecting(false);
          setErrorMsg('');
          setRoom(msg.room);
          roomRef.current = msg.room;
          setPlayerId(msg.playerId);
          playerIdRef.current = msg.playerId;
          setPhase(msg.world.phase);
          setHudWorld(msg.world);
          lastPhaseRef.current = msg.world.phase;
          lastRoundRef.current = msg.world.roundNumber;
          const myTank = msg.world.tanks.find((t) => t.id === msg.playerId);
          setMyTankHud({ score: myTank?.score ?? 0, alive: myTank?.alive ?? true });
          return;
        }

        if (msg.type === 'royale:switched_to_display') {
          switchedToDisplayRef.current = true;
          setConfirmBecomeDisplay(false);
          setSwitchedDisplay({
            room: msg.room,
            displayToken: msg.displayToken,
            world: msg.world,
            ws,
          });
          return;
        }

        if (msg.type === 'room:updated') {
          setRoom(msg.room);
          roomRef.current = msg.room;
          setPhase(msg.room.phase);
          return;
        }

        if (msg.type === 'world:snapshot') {
          const pid = playerIdRef.current;
          const myTank = pid ? msg.world.tanks.find((t) => t.id === pid) : undefined;
          if (myTank) {
            setMyTankHud((prev) =>
              prev.score === myTank.score && prev.alive === myTank.alive
                ? prev
                : { score: myTank.score, alive: myTank.alive }
            );
          }
          if (
            msg.world.phase !== lastPhaseRef.current ||
            msg.world.roundNumber !== lastRoundRef.current ||
            msg.world.phase === 'MATCH_END'
          ) {
            lastPhaseRef.current = msg.world.phase;
            lastRoundRef.current = msg.world.roundNumber;
            setPhase(msg.world.phase);
            if (msg.world.phase === 'MATCH_END' || msg.world.phase === 'ROUND_END') {
              setHudWorld({
                ...(msg.world as GameWorldState),
                tanks: msg.world.tanks.map((t) => ({ ...t })),
              });
            }
          }
          return;
        }

        if (msg.type === 'royale:kicked' || msg.type === 'royale:room_closed') {
          if (activeCodeRef.current) {
            try {
              localStorage.removeItem(playerTokenKey(activeCodeRef.current));
            } catch {
              // Ignore
            }
          }
          setErrorMsg(msg.message);
          setRoom(null);
          roomRef.current = null;
          setPlayerId(null);
          playerIdRef.current = null;
          setPhase('WAITING');
          return;
        }

        if (msg.type === 'room:error') {
          setConnecting(false);
          setErrorMsg(msg.message);
        }
      };

      ws.onclose = () => {
        if (disposedRef.current || switchedToDisplayRef.current) return;
        wsRef.current = null;
        if (roomRef.current && activeCodeRef.current) {
          setErrorMsg('Mất kết nối — đang kết nối lại...');
          window.setTimeout(() => {
            if (!disposedRef.current && !switchedToDisplayRef.current) {
              joinWithSocket(activeCodeRef.current);
            }
          }, 1500);
        }
      };
    },
    [avatarId, playerName, skinId]
  );

  // Auto-join if opened with ?royale=XXXX
  useEffect(() => {
    disposedRef.current = false;
    if (initialRoomCode) {
      joinWithSocket(initialRoomCode);
    }

    const pingId = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === 1 && !switchedToDisplayRef.current) {
        ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      }
    }, 15000);

    return () => {
      disposedRef.current = true;
      window.clearInterval(pingId);
      if (!switchedToDisplayRef.current && wsRef.current && wsRef.current.readyState <= 1) {
        wsRef.current.close();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const aimDeltaRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const pushMergedInput = useCallback(() => {
    const pid = playerIdRef.current;
    if (!pid) return;
    const dx = aimDeltaRef.current.dx;
    const dy = aimDeltaRef.current.dy;
    aimDeltaRef.current.dx = 0;
    aimDeltaRef.current.dy = 0;
    const merged: ClientInputState = {
      up: keyInputRef.current.up || touchInputRef.current.up,
      down: keyInputRef.current.down || touchInputRef.current.down,
      left: keyInputRef.current.left || touchInputRef.current.left,
      right: keyInputRef.current.right || touchInputRef.current.right,
      fire: keyInputRef.current.fire || touchInputRef.current.fire,
      joyX: touchInputRef.current.joyX ?? 0,
      joyY: touchInputRef.current.joyY ?? 0,
      ...(dx !== 0 || dy !== 0
        ? {
            aimDeltaX: Number(dx.toFixed(4)),
            aimDeltaY: Number(dy.toFixed(4)),
          }
        : {}),
    };
    seqRef.current += 1;
    sendMsg({ type: 'input:update', input: merged, seq: seqRef.current });
  }, [sendMsg]);

  // Keyboard support for laptop controllers during gameplay
  useEffect(() => {
    if (phase !== 'PLAYING' || switchedDisplay) return;
    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = keyInputRef.current;
      let changed = false;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        if (k.up !== down) {
          k.up = down;
          changed = true;
        }
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        if (k.down !== down) {
          k.down = down;
          changed = true;
        }
      } else if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        if (k.left !== down) {
          k.left = down;
          changed = true;
        }
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        if (k.right !== down) {
          k.right = down;
          changed = true;
        }
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (k.fire !== down) {
          k.fire = down;
          changed = true;
        }
      }
      if (changed) {
        e.preventDefault();
        pushMergedInput();
      }
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, [phase, pushMergedInput, switchedDisplay]);

  const handleLeave = () => {
    if (activeCodeRef.current) {
      try {
        localStorage.removeItem(playerTokenKey(activeCodeRef.current));
      } catch {
        // Ignore
      }
    }
    sendMsg({ type: 'room:leave' });
    wsRef.current?.close();
    wsRef.current = null;
    onExit();
  };

  if (switchedDisplay) {
    return <RoyaleDisplay initialSession={switchedDisplay} onExit={onExit} />;
  }

  const isHost = Boolean(room?.players.some((p) => p.id === playerId && p.isHost));
  const displayMissing = Boolean(room && !room.displayConnected);

  const updateConfig = (patch: Partial<MatchConfig>) => {
    if (!room || !isHost) return;
    sendMsg({
      type: 'room:update_config',
      config: {
        targetScore: patch.targetScore ?? room.targetScore,
        powerUpsEnabled: patch.powerUpsEnabled ?? true,
        friendlyFire: patch.friendlyFire ?? true,
        mazeScale: patch.mazeScale ?? room.mazeScale ?? 'standard',
        gameMode: patch.gameMode ?? room.gameMode,
        mapTheme: patch.mapTheme ?? room.mapTheme ?? 'random',
      },
    });
  };

  const becomeDisplayModal = confirmBecomeDisplay && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-4 backdrop-blur-[2px]"
      onClick={() => setConfirmBecomeDisplay(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
      >
        <h3 className="font-display text-lg font-bold text-[#1C2026]">
          Chuyển thành màn hình?
        </h3>
        <p className="mt-2 text-sm text-[#4B5563]">
          Xe của bạn sẽ rời khỏi trận ngay và không thể quay lại điều khiển trong trận này.
        </p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmBecomeDisplay(false)}
            className="h-11 flex-1 rounded-xl text-sm font-semibold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmBecomeDisplay(false);
              sendMsg({ type: 'royale:become_display' });
            }}
            className="h-11 flex-1 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
          >
            Xác nhận
          </button>
        </div>
      </div>
    </div>
  );

  // Gameplay screen: ONLY the oversized console-style gamepad (no arena canvas)
  if (room && (phase === 'PLAYING' || phase === 'ROUND_END')) {
    const me = room.players.find((p) => p.id === playerId);
    const palette = me ? TANK_PALETTES[me.color] : TANK_PALETTES.crimson;
    return (
      <div
        className={
          isAutoRotatedLandscape
            ? 'fixed top-0 left-0 h-[100dvw] w-[100dvh] origin-top-left translate-x-[100dvw] rotate-90 overflow-hidden bg-[#E2DDD2]'
            : 'relative h-dvh w-full overflow-hidden bg-[#E2DDD2]'
        }
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-3 py-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="rounded-xl bg-[#FAF8F4]/90 px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#1C2026] shadow-xs">
              #{room.code}
            </span>
            {errorMsg && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#D97706] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                <WifiOff className="h-3 w-3" />
                {errorMsg}
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {displayMissing && (
              <button
                type="button"
                onClick={() => setConfirmBecomeDisplay(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C2026] px-3 py-1.5 text-xs font-bold text-white shadow-sm whitespace-nowrap"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Làm màn hình</span>
              </button>
            )}
            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FAF8F4]/90 text-[#1C2026] shadow-xs transition-colors hover:bg-white"
                aria-label={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
                title={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-xl bg-[#FAF8F4]/90 px-3 py-1.5 text-xs font-bold text-[#1C2026] shadow-xs transition-colors hover:bg-white whitespace-nowrap"
            >
              Thoát
            </button>
          </div>
        </div>

        <RoyaleGamepad
          playerName={me?.name ?? playerName}
          accentHex={palette?.body ?? '#D93829'}
          accentDarkHex={palette?.dark ?? '#991B1B'}
          score={myTankHud.score}
          alive={myTankHud.alive}
          phase={phase}
          rotatedLandscape={isAutoRotatedLandscape}
          is3d={room.mode === '3d'}
          onAimDelta={(dx, dy) => {
            aimDeltaRef.current.dx += dx;
            aimDeltaRef.current.dy += dy;
            pushMergedInput();
          }}
          onInputChange={(next) => {
            touchInputRef.current = next;
            pushMergedInput();
          }}
        />

        {becomeDisplayModal}
      </div>
    );
  }

  // Results screen
  if (room && phase === 'MATCH_END') {
    const ranked = hudWorld ? [...hudWorld.tanks].sort((a, b) => b.score - a.score) : [];
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-4 text-[#1C2026]">
        <div className="w-full max-w-md rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6">
          <div>
            <h1 className="font-display text-2xl font-bold">Kết quả</h1>
            <p className="font-mono-tabular text-xs font-semibold text-[#6B7280]">
              Phòng #{room.code}
            </p>
          </div>

          <ol className="mt-4 flex flex-col gap-2">
            {ranked.map((t, idx) => (
              <li
                key={t.id}
                className={`flex items-center justify-between rounded-2xl px-4 py-2.5 ${
                  idx === 0 ? 'bg-white shadow-md ring-2 ring-[#FACC15]' : 'bg-white/85 shadow-sm'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                  <span
                    className={`w-6 font-mono-tabular text-sm font-bold ${
                      idx === 0 ? 'text-[#B45309]' : 'text-[#6B7280]'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#1C2026' }}
                  />
                  <span className="truncate font-display">{t.name}</span>
                  {idx === 0 && <Crown className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />}
                </span>
                <span className="font-mono-tabular text-base font-bold">{t.score}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-col gap-2">
            {isHost ? (
              <button
                type="button"
                onClick={() => sendMsg({ type: 'room:rematch' })}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tái đấu</span>
              </button>
            ) : (
              <p className="py-2 text-center text-xs font-medium text-[#6B7280]">
                Chờ chủ phòng tái đấu...
              </p>
            )}
            <button
              type="button"
              onClick={handleLeave}
              className="h-11 w-full rounded-xl text-sm font-semibold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            >
              Rời phòng
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Waiting room or Join form
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-4 text-[#1C2026]">
      <div className="w-full max-w-md rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-xl font-bold sm:text-2xl">
            {room ? `Phòng #${room.code}` : 'Vào phòng Royale'}
          </h1>
          <button
            type="button"
            onClick={room ? handleLeave : onExit}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#EAE5DA] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{room ? 'Rời' : 'Quay lại'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-2xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
            {errorMsg}
          </div>
        )}

        {!room ? (
          <div className="mt-5 flex flex-col gap-3.5">
            <div className="rounded-2xl bg-[#F0ECE2] px-4 py-4">
              <p className="text-center text-xs font-semibold text-[#6B7280]">
                Nhập mã trên màn hình TV
              </p>
              <input
                type="text"
                inputMode="numeric"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="0000"
                className="mt-2 w-full border-b-2 border-[#1C2026]/15 bg-transparent pb-1.5 text-center font-mono-tabular text-3xl font-bold tracking-[0.25em] text-[#1C2026] placeholder:text-[#9CA3AF]/60 focus:border-[#D93829] focus:outline-none"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={connecting}
                onClick={() => joinWithSocket(roomCodeInput)}
                className="h-12 flex-1 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:opacity-60"
              >
                {connecting ? 'Đang vào...' : 'Vào phòng'}
              </button>
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#EAE5DA] whitespace-nowrap"
              >
                <Camera className="h-4 w-4 text-[#D93829]" />
                <span>Quét QR</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs font-medium text-[#6B7280]">
              <span>
                {room.players.length}/{room.maxPlayers || 10} người chơi
              </span>
              <span className={room.displayConnected ? 'text-[#059669] font-semibold' : 'text-[#B45309] font-semibold'}>
                {room.displayConnected ? 'TV đã kết nối' : 'Chưa có màn hình TV'}
              </span>
            </div>

            {displayMissing && (
              <button
                type="button"
                onClick={() => setConfirmBecomeDisplay(true)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1C2026] text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#2F353F]"
              >
                <Monitor className="h-4 w-4" />
                <span>Dùng máy này làm màn hình</span>
              </button>
            )}

            <ul className="flex flex-col gap-2">
              {room.players.map((p) => (
                <li
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-sm shadow-sm ${
                    p.connected ? '' : 'opacity-45'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: TANK_PALETTES[p.color]?.body ?? '#1C2026' }}
                    />
                    <span className="truncate">{p.name}</span>
                    {p.id === playerId && (
                      <span className="text-xs font-medium text-[#6B7280]">Bạn</span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {p.isHost && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                        <Crown className="h-3.5 w-3.5" />
                        Chủ
                      </span>
                    )}
                    {isHost && p.id !== playerId && !p.isBot && (
                      <button
                        type="button"
                        onClick={() => sendMsg({ type: 'royale:kick', targetPlayerId: p.id })}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
                        title="Đuổi khỏi phòng"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>Đuổi</span>
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>

            {isHost ? (
              <div className="flex flex-col gap-4 border-t border-[#1C2026]/8 pt-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#6B7280]">Chế độ</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MODE_CHOICES.map(({ id, label, icon: Icon }) => {
                      const active = room.gameMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateConfig({ gameMode: id })}
                          className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 text-[11px] font-bold transition-all ${
                            active
                              ? 'bg-[#1C2026] text-white shadow-sm'
                              : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6] hover:text-[#1C2026]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="whitespace-nowrap">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#6B7280]">Bản đồ</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MAZE_SCALES.map(({ id, label, rectW, rectH }) => {
                        const active = (room.mazeScale ?? 'standard') === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateConfig({ mazeScale: id })}
                            className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                              active
                                ? 'bg-[#1C2026] text-white shadow-sm'
                                : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6]'
                            }`}
                          >
                            <span
                              className={`block rounded-[2px] border-[1.5px] ${
                                active ? 'border-white bg-white/25' : 'border-current opacity-70'
                              }`}
                              style={{ width: rectW, height: rectH }}
                            />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#6B7280]">Điểm thắng</p>
                    <div className="grid grid-cols-4 gap-1">
                      {TARGET_SCORES.map((s) => {
                        const active = room.targetScore === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => updateConfig({ targetScore: s })}
                            className={`h-[52px] rounded-xl font-mono-tabular text-sm font-bold transition-all ${
                              active
                                ? 'bg-[#1C2026] text-white shadow-sm'
                                : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6]'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={() => sendMsg({ type: 'room:start' })}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:opacity-45"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Bắt đầu · {room.players.length} người</span>
                </button>
              </div>
            ) : (
              <p className="border-t border-[#1C2026]/8 pt-3.5 text-center text-xs font-medium text-[#6B7280]">
                Chờ chủ phòng bắt đầu trận đấu...
              </p>
            )}
          </div>
        )}
      </div>

      {showScanner && (
        <QrScannerModal
          title="Quét mã QR phòng Royale"
          hint="Hướng camera vào mã QR trên màn hình TV"
          accept={(raw) => parseRoyaleRoomCode(raw) !== null}
          onScan={(raw) => {
            setShowScanner(false);
            const code = parseRoyaleRoomCode(raw);
            if (code) {
              setRoomCodeInput(code);
              joinWithSocket(code);
            }
          }}
          onClose={() => setShowScanner(false)}
        />
      )}

      {becomeDisplayModal}
    </div>
  );
}
