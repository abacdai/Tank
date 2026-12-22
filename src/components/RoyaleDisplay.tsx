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
import { Monitor, ArrowLeft, Crown, Wifi, WifiOff } from 'lucide-react';
import type {
  ClientInputState,
  ClientMessage,
  GameEvent,
  GameWorldState,
  RoomSummary,
  ServerMessage,
} from '../shared/gameTypes.ts';
import { GAME_MODE_LABELS, TANK_PALETTES } from '../shared/gameTypes.ts';
import { TankCanvas } from './TankCanvas.tsx';
import { QrCodeSvg } from './QrCodeSvg.tsx';
import { SnapshotBuffer } from '../net/snapshotBuffer.ts';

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
            : { type: 'royale:create_display' };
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
    onExit();
  };

  const handleCreateFreshRoom = () => {
    clearDisplayToken();
    setErrorMsg('');
    setStatus('connecting');
    const oldWs = wsRef.current;
    if (oldWs && oldWs.readyState <= 1) {
      oldWs.close();
    }
    connectSocket(false);
  };

  const joinUrl =
    typeof window !== 'undefined' && room
      ? `${window.location.origin}/?royale=${room.code}`
      : '';

  const closeCountdownSec =
    room?.royaleDisplayClosesAt && room.royaleDisplayClosesAt > nowMs
      ? Math.max(0, Math.ceil((room.royaleDisplayClosesAt - nowMs) / 1000))
      : null;

  const rankedTanks = hudWorld
    ? [...hudWorld.tanks].sort((a, b) => b.score - a.score)
    : [];

  // Gameplay view (display-only, no joysticks/buttons)
  if (room && (phase === 'PLAYING' || phase === 'ROUND_END')) {
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-[#EAE5DA]">
        <TankCanvas
          mode="remote"
          worldRef={worldRef}
          eventQueueRef={eventQueueRef}
          localInputsRef={localInputsRef}
          focusTankId={null}
          snapshotBufferRef={snapshotBufferRef}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3 sm:p-5">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4]/92 px-3 py-1.5 shadow-sm">
            <Monitor className="h-4 w-4 text-[#D93829]" />
            <span className="font-mono-tabular text-sm font-bold text-[#1C2026]">
              #{room.code}
            </span>
            {hudWorld?.tanks.slice(0, 10).map((t) => (
              <span
                key={t.id}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-tabular text-xs font-bold ${
                  t.disabled ? 'opacity-50' : ''
                }`}
                style={{
                  backgroundColor: `${TANK_PALETTES[t.color]?.body ?? '#1C2026'}1A`,
                  color: TANK_PALETTES[t.color]?.body ?? '#1C2026',
                }}
              >
                {t.name}: {t.score}
              </span>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {status !== 'connected' && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#D97706] px-2.5 py-1 text-xs font-bold text-white">
                <WifiOff className="h-3.5 w-3.5" />
                <span>Đang kết nối lại...</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/20 bg-[#FAF8F4]/95 px-3 py-1.5 text-xs font-bold text-[#1C2026] hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>

        {phase === 'ROUND_END' && hudWorld && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
            <div className="rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4]/95 px-6 py-3 shadow-lg">
              <p className="font-display text-lg font-bold text-[#1C2026]">
                {hudWorld.roundWinnerName
                  ? `${hudWorld.roundWinnerName} thắng hiệp ${hudWorld.roundNumber}!`
                  : `Hiệp ${hudWorld.roundNumber} hòa!`}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Minimal Results screen (ranking only per D28)
  if (room && phase === 'MATCH_END') {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-6 text-[#1C2026]">
        <div className="w-full max-w-lg rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-6 shadow-xl">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold">Kết quả · Phòng #{room.code}</h1>
            <button
              type="button"
              onClick={handleExit}
              className="rounded-lg border border-[#1C2026]/20 px-3 py-1.5 text-xs font-bold hover:bg-white"
            >
              Thoát
            </button>
          </div>

          <ol className="mt-5 flex flex-col gap-2">
            {rankedTanks.map((t, idx) => (
              <li
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-[#1C2026]/10 bg-white px-4 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular text-base font-bold text-[#6B7280]">
                    #{idx + 1}
                  </span>
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#1C2026' }}
                  />
                  <span className="font-display font-bold">{t.name}</span>
                </div>
                <span className="font-mono-tabular text-lg font-bold">{t.score}</span>
              </li>
            ))}
          </ol>

          <p className="mt-5 text-center text-xs font-medium text-[#6B7280]">
            Đang chờ chủ phòng bấm tái đấu trên điện thoại...
          </p>
        </div>
      </div>
    );
  }

  // Minimal Waiting Room / Error screen
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#EAE5DA] p-4 text-[#1C2026] sm:p-8">
      <div className="w-full max-w-3xl rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-5 shadow-xl sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Monitor className="h-6 w-6 text-[#D93829]" />
            <h1 className="font-display text-xl font-bold sm:text-2xl">Royale · Màn hình hiển thị</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#1C2026]/8 px-2.5 py-1 text-xs font-bold">
              {status === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Đã kết nối</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>{status === 'closed' ? 'Đã đóng' : 'Đang kết nối'}</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/20 bg-white px-3 py-1.5 text-xs font-bold hover:bg-[#EAE5DA]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D93829]/30 bg-[#D93829]/10 px-4 py-2.5 text-xs font-semibold text-[#991B1B]">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={handleCreateFreshRoom}
              className="rounded-lg bg-[#D93829] px-3 py-1 text-xs font-bold text-white"
            >
              Tạo phòng mới
            </button>
          </div>
        )}

        {room ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center justify-center rounded-xl border border-[#1C2026]/10 bg-white p-5">
              <p className="text-xs font-bold tracking-wider text-[#6B7280] uppercase">Mã phòng</p>
              <p className="mt-1 font-mono-tabular text-4xl font-bold tracking-widest text-[#1C2026]">
                {room.code}
              </p>
              <div className="mt-4 rounded-xl border border-[#1C2026]/10 bg-white p-2">
                <QrCodeSvg value={joinUrl} size={172} />
              </div>
              <p className="mt-2 max-w-[210px] break-all text-center text-[11px] text-[#6B7280]">
                {joinUrl}
              </p>
            </div>

            <div className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold">
                    Người chơi ({room.players.length}/{room.maxPlayers || 10})
                  </h2>
                  <span className="text-xs font-medium text-[#6B7280]">
                    {GAME_MODE_LABELS[room.gameMode] ?? room.gameMode} · Đích{' '}
                    {room.targetScore} điểm · Map {room.mazeScale ?? 'standard'}
                  </span>
                </div>

                {room.players.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-[#1C2026]/20 bg-white/60 p-4 text-sm text-[#6B7280]">
                    Quét mã QR hoặc nhập mã <strong>{room.code}</strong> trên điện thoại để tham gia.
                    Người vào đầu tiên sẽ là Chủ phòng.
                    {closeCountdownSec !== null && (
                      <span className="mt-1 block font-mono-tabular text-xs font-bold text-[#D97706]">
                        Phòng tự đóng sau {Math.floor(closeCountdownSec / 60)}:
                        {String(closeCountdownSec % 60).padStart(2, '0')} nếu chưa có người chơi.
                      </span>
                    )}
                  </p>
                ) : (
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {room.players.map((p) => (
                      <li
                        key={p.id}
                        className={`flex items-center justify-between rounded-xl border border-[#1C2026]/10 bg-white px-3 py-2 text-sm ${
                          p.connected ? '' : 'opacity-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: TANK_PALETTES[p.color]?.body ?? '#1C2026' }}
                          />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="flex items-center gap-1 text-[11px] font-bold">
                          {p.isHost && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#FACC15]/25 px-1.5 py-0.5 text-[#92400E]">
                              <Crown className="h-3 w-3" />
                              Host
                            </span>
                          )}
                          {!p.connected && (
                            <span className="rounded bg-[#6B7280]/15 px-1.5 py-0.5 text-[#4B5563]">
                              Mất KN
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="text-xs font-medium text-[#6B7280]">
                Màn hình này chỉ hiển thị trận đấu (không điều khiển xe và không giữ quyền chủ phòng).
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-8 text-center text-sm font-medium text-[#6B7280]">
            Đang tạo phòng Royale...
          </p>
        )}
      </div>
    </div>
  );
}
