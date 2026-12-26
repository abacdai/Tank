/**
 * Royale Display Client (TV-first, also supports laptop).
 *
 * IMPORTANT — Samsung Smart TV (Tizen WebKit) compatibility note (D31):
 * Real target user-agent has NOT been verified yet. This component follows a
 * safe-assumption baseline (avoid experimental APIs, no BarcodeDetector, no
 * Wake Lock, lightweight Canvas 2D renderer via TankCanvas, resilient WebSocket
 * reconnect with 256-bit display token persisted in localStorage).
 * MUST be tested on a real Samsung Smart TV before release.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, ArrowLeft, Crown, Maximize2, Minimize2, Wifi, WifiOff } from 'lucide-react';
import type {
  ClientInputState,
  ClientMessage,
  GameEvent,
  GameWorldState,
  RoomSummary,
  RoyaleDimension,
  ServerMessage,
} from '../shared/gameTypes.ts';
import { GAME_MODE_LABELS, TANK_PALETTES } from '../shared/gameTypes.ts';
import { TankCanvas } from './TankCanvas.tsx';
import { RoyaleDisplay3D } from './RoyaleDisplay3D.tsx';
import { ThroneIntroOverlay } from './ThroneIntroOverlay.tsx';
import { QrCodeSvg } from './QrCodeSvg.tsx';
import { SnapshotBuffer } from '../net/snapshotBuffer.ts';
import { useFullscreenState } from '../utils/fullscreen.ts';

const DISPLAY_TOKEN_STORAGE_KEY = 'mr_thank_royale_display_token';

interface RoyaleDisplayProps {
  /** If provided (e.g. switched from controller via "Become Display"), attach immediately. */
  initialSession?: {
    room: RoomSummary;
    displayToken: string;
    world: GameWorldState;
    ws: WebSocket;
  } | null;
  onExit: () => void;
}

export function RoyaleDisplay({ initialSession = null, onExit }: RoyaleDisplayProps) {
  const [room, setRoom] = useState<RoomSummary | null>(initialSession?.room ?? null);
  const [phase, setPhase] = useState<GameWorldState['phase']>(
    initialSession?.world.phase ?? 'WAITING'
  );
  const [hudWorld, setHudWorld] = useState<GameWorldState | null>(
    initialSession?.world ?? null
  );
  const [status, setStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'closed'>(
    initialSession ? 'connected' : 'connecting'
  );
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const wsRef = useRef<WebSocket | null>(initialSession?.ws ?? null);
  const tokenRef = useRef<string>(initialSession?.displayToken ?? '');
  const worldRef = useRef<GameWorldState | null>(initialSession?.world ?? null);
  const eventQueueRef = useRef<GameEvent[]>([]);
  const localInputsRef = useRef<Record<string, ClientInputState>>({});
  const snapshotBufferRef = useRef<SnapshotBuffer | null>(new SnapshotBuffer());
  const reconnectTimerRef = useRef<number | null>(null);
  const disposedRef = useRef(false);
  const roomClosedRef = useRef(false);
  const [showThroneIntro, setShowThroneIntro] = useState(false);
  const [selectedMode, setSelectedMode] = useState<RoyaleDimension>(
    initialSession?.room.mode ?? '2d'
  );
  const selectedModeRef = useRef<RoyaleDimension>(initialSession?.room.mode ?? '2d');
  const lastShownThroneKeyRef = useRef<string>('');
  const {
    isFullscreen,
    isSupported: fullscreenSupported,
    toggleFullscreen,
  } = useFullscreenState();

  useEffect(() => {
    const active = Boolean(room && (phase === 'PLAYING' || phase === 'ROUND_END'));
    document.documentElement.classList.toggle('in-match-active', active);
    return () => {
      document.documentElement.classList.remove('in-match-active');
    };
  }, [room, phase]);

  const saveDisplayToken = useCallback((token: string) => {
    tokenRef.current = token;
    try {
      localStorage.setItem(DISPLAY_TOKEN_STORAGE_KEY, token);
    } catch {
      // Ignore storage restrictions on older TV browsers
    }
  }, []);

  const clearDisplayToken = useCallback(() => {
    tokenRef.current = '';
    try {
      localStorage.removeItem(DISPLAY_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleServerMsg = useCallback(
    (msg: ServerMessage) => {
      if (msg.type === 'royale:display_joined' || msg.type === 'royale:switched_to_display') {
        roomClosedRef.current = false;
        saveDisplayToken(msg.displayToken);
        setRoom(msg.room);
        if (msg.room.mode) {
          selectedModeRef.current = msg.room.mode;
          setSelectedMode(msg.room.mode);
        }
        setPhase(msg.world.phase);
        setHudWorld(msg.world);
        worldRef.current = msg.world;
        setErrorMsg('');
        setStatus('connected');
        snapshotBufferRef.current?.clear();
        if (msg.world.phase === 'PLAYING') {
          snapshotBufferRef.current?.push(msg.world, (msg.world.tick * 1000) / 60, performance.now());
        }
        return;
      }

      if (msg.type === 'room:updated') {
        setRoom(msg.room);
        setPhase(msg.room.phase);
        return;
      }

      if (msg.type === 'world:snapshot') {
        const prev = worldRef.current;
        const maze = msg.world.maze ?? prev?.maze;
        if (!maze) return;
        const fullWorld: GameWorldState = { ...msg.world, maze };
        worldRef.current = fullWorld;
        snapshotBufferRef.current?.push(
          fullWorld,
          msg.serverTime,
          performance.now(),
          msg.lastProcessedSeq
        );
        if (msg.events.length > 0) {
          eventQueueRef.current.push(...msg.events);
        }
        if (
          fullWorld.phase !== prev?.phase ||
          fullWorld.roundNumber !== prev?.roundNumber ||
          fullWorld.phase === 'MATCH_END' ||
          fullWorld.phase === 'ROUND_END'
        ) {
          setPhase(fullWorld.phase);
          setHudWorld({
            ...fullWorld,
            tanks: fullWorld.tanks.map((t) => ({ ...t })),
          });
        }
        return;
      }

      if (msg.type === 'royale:room_closed') {
        roomClosedRef.current = true;
        clearDisplayToken();
        setErrorMsg(msg.message);
        setStatus('closed');
        return;
      }

      if (msg.type === 'room:error') {
        if (!tokenRef.current) {
          setErrorMsg(msg.message);
        } else {
          // Saved display token expired or superseded — fall back cleanly to creating a new room
          clearDisplayToken();
          setErrorMsg(msg.message);
        }
      }
    },
    [clearDisplayToken, saveDisplayToken]
  );

  const attachSocketListeners = useCallback(
    (ws: WebSocket) => {
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(String(ev.data)) as ServerMessage;
          handleServerMsg(parsed);
        } catch {
          // Ignore malformed server payload
        }
      };
      ws.onclose = () => {
        if (disposedRef.current) return;
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (roomClosedRef.current) return;
        setStatus('reconnecting');
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
        }
        reconnectTimerRef.current = window.setTimeout(() => {
          if (!disposedRef.current && !roomClosedRef.current) {
            connectSocket(true);
          }
        }, 1500);
      };
      ws.onerror = () => {
        // Close handler schedules reconnect
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handleServerMsg]
  );

  const connectSocket = useCallback(
    (isReconnect: boolean) => {
      if (disposedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposedRef.current) {
          ws.close();
          return;
        }
        let savedToken = tokenRef.current;
        if (!savedToken) {
          try {
            savedToken = localStorage.getItem(DISPLAY_TOKEN_STORAGE_KEY) || '';
          } catch {
            savedToken = '';
          }
        }
        const msg: ClientMessage =
          savedToken && (isReconnect || !initialSession)
            ? { type: 'royale:display_reconnect', token: savedToken }
            : { type: 'royale:create_display', mode: selectedModeRef.current };
        ws.send(JSON.stringify(msg));
      };

      attachSocketListeners(ws);
    },
    [attachSocketListeners, initialSession]
  );

  useEffect(() => {
    disposedRef.current = false;
    if (initialSession) {
      saveDisplayToken(initialSession.displayToken);
      attachSocketListeners(initialSession.ws);
      if (initialSession.world.phase === 'PLAYING') {
        snapshotBufferRef.current?.push(
          initialSession.world,
          (initialSession.world.tick * 1000) / 60,
          performance.now()
        );
      }
    } else {
      connectSocket(false);
    }

    const pingId = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      }
    }, 15000);

    const clockId = window.setInterval(() => setNowMs(Date.now()), 1000);

    return () => {
      disposedRef.current = true;
      window.clearInterval(pingId);
      window.clearInterval(clockId);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      const ws = wsRef.current;
      if (ws && ws.readyState <= 1) {
        ws.close();
      }
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExit = () => {
    clearDisplayToken();
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'room:leave' }));
      ws.close();
    }
    wsRef.current = null;
    lastShownThroneKeyRef.current = '';
    setShowThroneIntro(false);
    onExit();
  };

  const handleCreateFreshRoom = (nextMode?: RoyaleDimension) => {
    if (nextMode) {
      selectedModeRef.current = nextMode;
      setSelectedMode(nextMode);
    }
    clearDisplayToken();
    setErrorMsg('');
    setStatus('connecting');
    const oldWs = wsRef.current;
    if (oldWs) {
      oldWs.onclose = null;
      if (oldWs.readyState <= 1) {
        oldWs.close();
      }
    }
    connectSocket(false);
  };

  const handleSelectMode = (nextMode: RoyaleDimension) => {
    if (room && room.players.length > 0) return;
    if ((room?.mode ?? selectedMode) === nextMode) return;
    handleCreateFreshRoom(nextMode);
  };

  const joinUrl =
    typeof window !== 'undefined' && room
      ? `${window.location.origin}/?royale=${room.code}`
      : '';

  const closeCountdownSec =
    room?.royaleDisplayClosesAt && room.royaleDisplayClosesAt > nowMs
      ? Math.max(0, Math.ceil((room.royaleDisplayClosesAt - nowMs) / 1000))
      : null;

  useEffect(() => {
    if (phase !== 'PLAYING' || !hudWorld || hudWorld.maze.theme !== 'throne') {
      if (showThroneIntro) {
        setShowThroneIntro(false);
      }
      return;
    }
    const key = `${room?.code ?? ''}_${hudWorld.roundNumber}_${hudWorld.throneTankId ?? 'king'}`;
    if (lastShownThroneKeyRef.current !== key) {
      lastShownThroneKeyRef.current = key;
      setShowThroneIntro(true);
    }
  }, [phase, hudWorld, room?.code, showThroneIntro]);

  const rankedTanks = hudWorld
    ? [...hudWorld.tanks].sort((a, b) => b.score - a.score)
    : [];

  // Gameplay view (display-only, no joysticks/buttons)
  if (room && (phase === 'PLAYING' || phase === 'ROUND_END')) {
    const is3dRoom = room.mode === '3d';
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-[#EAE5DA]">
        {is3dRoom ? (
          <RoyaleDisplay3D
            worldRef={worldRef}
            eventQueueRef={eventQueueRef}
            snapshotBufferRef={snapshotBufferRef}
          />
        ) : (
          <TankCanvas
            mode="remote"
            worldRef={worldRef}
            eventQueueRef={eventQueueRef}
            localInputsRef={localInputsRef}
            focusTankId={null}
            snapshotBufferRef={snapshotBufferRef}
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-5">
          <div
            className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-3.5 py-2 shadow-sm ${
              is3dRoom ? 'bg-[#FAF8F4]' : 'bg-[#FAF8F4]/92 backdrop-blur-xs'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-[#1C2026]">
              <Monitor className="h-4 w-4 text-[#D93829]" />
              #{room.code}
            </span>
            {hudWorld?.tanks.slice(0, 10).map((t) => (
              <span
                key={t.id}
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-[#1C2026] sm:text-sm ${
                  t.disabled ? 'opacity-45' : ''
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#1C2026' }}
                />
                <span>{t.name}</span>
                <span className="text-[#6B7280]">{t.score}</span>
              </span>
            ))}
          </div>

          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            {status !== 'connected' && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] px-3 py-1.5 text-xs font-bold text-white shadow-sm whitespace-nowrap">
                <WifiOff className="h-3.5 w-3.5" />
                <span>Đang nối lại...</span>
              </span>
            )}
            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
                aria-label={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
                title={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FAF8F4]/95 px-3 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-white whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>

        {phase === 'ROUND_END' && hudWorld && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
            <div
              className={`rounded-2xl px-6 py-3 shadow-lg ${
                is3dRoom ? 'bg-[#FAF8F4]' : 'bg-[#FAF8F4]/95 backdrop-blur-xs'
              }`}
            >
              <p className="font-display text-lg font-bold text-[#1C2026]">
                {hudWorld.roundWinnerName
                  ? `${hudWorld.roundWinnerName} thắng hiệp ${hudWorld.roundNumber}!`
                  : `Hiệp ${hudWorld.roundNumber} hòa!`}
              </p>
            </div>
          </div>
        )}
        {showThroneIntro &&
          phase === 'PLAYING' &&
          hudWorld?.maze.theme === 'throne' && (
            <ThroneIntroOverlay
              world={hudWorld}
              onDone={() => setShowThroneIntro(false)}
            />
          )}
      </div>
    );
  }

  // Minimal Results screen (ranking only per D28)
  if (room && phase === 'MATCH_END') {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-4 text-[#1C2026] sm:p-6">
        <div className="w-full max-w-lg rounded-2xl bg-[#FAF8F4] p-6 shadow-2xl sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-bold">Kết quả</h1>
              <p className="font-mono-tabular text-xs font-semibold text-[#6B7280]">
                Phòng #{room.code}
              </p>
            </div>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>

          <ol className="mt-5 flex flex-col gap-2">
            {rankedTanks.map((t, idx) => (
              <li
                key={t.id}
                className={`flex items-center justify-between rounded-2xl px-4 py-3 ${
                  idx === 0 ? 'bg-white shadow-md ring-2 ring-[#FACC15]' : 'bg-white/85 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 font-mono-tabular text-base font-bold ${
                      idx === 0 ? 'text-[#B45309]' : 'text-[#6B7280]'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#1C2026' }}
                  />
                  <span className="truncate font-display text-base font-bold">{t.name}</span>
                  {idx === 0 && <Crown className="h-4 w-4 shrink-0 text-[#D97706]" />}
                </div>
                <span className="font-mono-tabular text-lg font-bold text-[#1C2026]">
                  {t.score}
                </span>
              </li>
            ))}
          </ol>

          <p className="mt-6 text-center text-xs font-medium text-[#6B7280]">
            Chờ chủ phòng bấm tái đấu trên điện thoại
          </p>
        </div>
      </div>
    );
  }

  const scaleLabel =
    room?.mazeScale === 'compact'
      ? 'Nhỏ'
      : room?.mazeScale === 'large'
        ? 'Lớn'
        : 'Vừa';

  // Minimal Waiting Room / Error screen
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-4 text-[#1C2026] sm:p-8">
      <div className="w-full max-w-3xl rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Monitor className="h-6 w-6 shrink-0 text-[#D93829]" />
            <h1 className="truncate font-display text-xl font-bold sm:text-2xl">
              Royale · Màn hình
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] whitespace-nowrap">
              {status === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-[#059669]" />
                  <span className="hidden sm:inline">Đã kết nối</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-[#D97706]" />
                  <span className="hidden sm:inline">
                    {status === 'closed' ? 'Đã đóng' : 'Đang nối'}
                  </span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#EAE5DA] whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B]">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => handleCreateFreshRoom()}
              className="rounded-xl bg-[#D93829] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#B91C1C]"
            >
              Tạo phòng mới
            </button>
          </div>
        )}

        {room ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold text-[#6B7280]">Mã phòng</p>
              <p className="mt-0.5 font-mono-tabular text-4xl font-bold tracking-widest text-[#1C2026]">
                {room.code}
              </p>
              <div className="mt-4">
                <QrCodeSvg value={joinUrl} size={172} />
              </div>
              <p className="mt-2.5 max-w-[210px] break-all text-center font-mono-tabular text-[11px] text-[#6B7280]">
                {joinUrl}
              </p>
            </div>

            <div className="flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">
                    Người chơi · {room.players.length}/{room.maxPlayers || 10}
                  </h2>
                  <div className="flex items-center gap-2.5">
                    <div
                      role="group"
                      aria-label="Chế độ hiển thị 2D hoặc 3D"
                      className="inline-flex rounded-xl bg-[#EAE5DA] p-0.5 text-xs font-bold"
                    >
                      <button
                        type="button"
                        disabled={room.players.length > 0}
                        onClick={() => handleSelectMode('2d')}
                        className={`rounded-lg px-2.5 py-1 transition-colors ${
                          (room.mode ?? selectedMode) === '2d'
                            ? 'bg-[#1C2026] text-white shadow-xs'
                            : 'text-[#4B5563] hover:text-[#1C2026]'
                        } disabled:cursor-not-allowed`}
                      >
                        2D
                      </button>
                      <button
                        type="button"
                        disabled={room.players.length > 0}
                        onClick={() => handleSelectMode('3d')}
                        className={`rounded-lg px-2.5 py-1 transition-colors ${
                          (room.mode ?? selectedMode) === '3d'
                            ? 'bg-[#D93829] text-white shadow-xs'
                            : 'text-[#4B5563] hover:text-[#1C2026]'
                        } disabled:cursor-not-allowed`}
                      >
                        3D
                      </button>
                    </div>
                    <span className="text-xs font-medium text-[#6B7280]">
                      {room.mode === '3d'
                        ? 'Chia màn hình · Tối đa 4'
                        : `${GAME_MODE_LABELS[room.gameMode] ?? room.gameMode} · Đích ${room.targetScore} · ${scaleLabel}`}
                    </span>
                  </div>
                </div>

                {room.players.length === 0 ? (
                  <div className="mt-4 rounded-2xl bg-[#F0ECE2] p-5 text-sm text-[#4B5563]">
                    Quét mã QR hoặc nhập <strong className="font-mono-tabular text-[#1C2026]">{room.code}</strong> trên điện thoại để vào phòng. Người đầu tiên sẽ làm chủ phòng.
                    {closeCountdownSec !== null && (
                      <span className="mt-2 block font-mono-tabular text-xs font-semibold text-[#B45309]">
                        Tự đóng sau {Math.floor(closeCountdownSec / 60)}:
                        {String(closeCountdownSec % 60).padStart(2, '0')} nếu chưa có người chơi
                      </span>
                    )}
                  </div>
                ) : (
                  <ul className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-xs font-semibold">
                          {p.isHost && (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Crown className="h-3.5 w-3.5" />
                              Chủ phòng
                            </span>
                          )}
                          {!p.connected && (
                            <span className="text-[#6B7280]">Mất KN</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="border-t border-[#1C2026]/8 pt-3 text-xs font-medium text-[#6B7280]">
                Màn hình này chỉ hiển thị trận đấu. Điều khiển và bắt đầu trận trên điện thoại.
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-10 text-center text-sm font-medium text-[#6B7280]">
            Đang tạo phòng Royale...
          </p>
        )}
      </div>
    </div>
  );
}
