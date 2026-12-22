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
  Crown,
  Monitor,
  Play,
  RotateCcw,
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
import { GAME_MODE_LABELS, TANK_PALETTES } from '../shared/gameTypes.ts';
import { RoyaleGamepad } from './RoyaleGamepad.tsx';
import { QrScannerModal } from './QrScannerModal.tsx';
import { RoyaleDisplay } from './RoyaleDisplay.tsx';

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

  const pushMergedInput = useCallback(() => {
    const pid = playerIdRef.current;
    if (!pid) return;
    const merged: ClientInputState = {
      up: keyInputRef.current.up || touchInputRef.current.up,
      down: keyInputRef.current.down || touchInputRef.current.down,
      left: keyInputRef.current.left || touchInputRef.current.left,
      right: keyInputRef.current.right || touchInputRef.current.right,
      fire: keyInputRef.current.fire || touchInputRef.current.fire,
      joyX: touchInputRef.current.joyX ?? 0,
      joyY: touchInputRef.current.joyY ?? 0,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/65 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-5 shadow-xl">
        <h3 className="font-display text-lg font-bold text-[#1C2026]">
          Chuyển thành Màn hình hiển thị?
        </h3>
        <p className="mt-2 text-xs text-[#4B5563]">
          Xe tăng của bạn sẽ bị xóa khỏi trận đấu ngay lập tức và bạn <strong>không thể quay lại làm người chơi</strong> trong trận này.
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setConfirmBecomeDisplay(false)}
            className="flex-1 rounded-xl border border-[#1C2026]/20 bg-white py-2 text-xs font-bold text-[#1C2026]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmBecomeDisplay(false);
              sendMsg({ type: 'royale:become_display' });
            }}
            className="flex-1 rounded-xl bg-[#D93829] py-2 text-xs font-bold text-white"
          >
            Xác nhận chuyển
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
          <div className="pointer-events-auto flex items-center gap-1.5">
            <span className="rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/90 px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#1C2026]">
              #{room.code}
            </span>
            {errorMsg && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#D97706] px-2 py-1 text-[11px] font-bold text-white">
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
                className="inline-flex items-center gap-1 rounded-lg bg-[#1C2026] px-2.5 py-1 text-xs font-bold text-white shadow-sm"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Become Display</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-lg border border-[#1C2026]/20 bg-[#FAF8F4]/90 px-2.5 py-1 text-xs font-bold text-[#1C2026]"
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
        <div className="w-full max-w-md rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-5 shadow-xl">
          <h1 className="font-display text-xl font-bold">Kết quả · Phòng #{room.code}</h1>
          <ol className="mt-4 flex flex-col gap-2">
            {ranked.map((t, idx) => (
              <li
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-[#1C2026]/10 bg-white px-3.5 py-2"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <span className="font-mono-tabular text-xs font-bold text-[#6B7280]">
                    #{idx + 1}
                  </span>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: TANK_PALETTES[t.color]?.body ?? '#1C2026' }}
                  />
                  <span>{t.name}</span>
                </span>
                <span className="font-mono-tabular font-bold">{t.score}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex flex-col gap-2">
            {isHost ? (
              <button
                type="button"
                onClick={() => sendMsg({ type: 'room:rematch' })}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] py-2.5 text-sm font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tái đấu</span>
              </button>
            ) : (
              <p className="text-center text-xs font-medium text-[#6B7280]">
                Đang chờ chủ phòng tái đấu...
              </p>
            )}
            <button
              type="button"
              onClick={handleLeave}
              className="w-full rounded-xl border border-[#1C2026]/20 bg-white py-2 text-xs font-bold text-[#1C2026]"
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
      <div className="w-full max-w-md rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-xl font-bold">Royale · Điều khiển</h1>
          <button
            type="button"
            onClick={room ? handleLeave : onExit}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1C2026]/20 bg-white px-3 py-1.5 text-xs font-bold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{room ? 'Rời' : 'Quay lại'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-[#D93829]/30 bg-[#D93829]/10 px-3 py-2 text-xs font-semibold text-[#991B1B]">
            {errorMsg}
          </div>
        )}

        {!room ? (
          <div className="mt-4 flex flex-col gap-3">
            <label className="text-xs font-bold text-[#4B5563]">
              Nhập mã phòng Royale (4 chữ số hiển thị trên TV)
              <input
                type="text"
                inputMode="numeric"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="VD: 4821"
                className="mt-1.5 w-full rounded-xl border border-[#1C2026]/20 bg-white px-3.5 py-3 text-center font-mono-tabular text-2xl font-bold tracking-widest outline-none focus:border-[#D93829]"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={connecting}
                onClick={() => joinWithSocket(roomCodeInput)}
                className="flex-1 rounded-xl bg-[#D93829] py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {connecting ? 'Đang vào...' : 'Vào phòng'}
              </button>
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1C2026]/20 bg-white px-3.5 py-2.5 text-xs font-bold"
              >
                <Camera className="h-4 w-4" />
                <span>Quét QR</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-xl border border-[#1C2026]/10 bg-white px-3.5 py-2.5">
              <div>
                <p className="text-[11px] font-bold text-[#6B7280] uppercase">Phòng Royale</p>
                <p className="font-mono-tabular text-xl font-bold">#{room.code}</p>
              </div>
              <div className="text-right text-xs font-semibold text-[#4B5563]">
                {room.players.length}/{room.maxPlayers || 10} người chơi
                <div className="text-[11px] text-[#6B7280]">
                  TV: {room.displayConnected ? 'Đang kết nối' : 'Chưa có màn hình'}
                </div>
              </div>
            </div>

            {displayMissing && (
              <button
                type="button"
                onClick={() => setConfirmBecomeDisplay(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1C2026] py-2.5 text-xs font-bold text-white"
              >
                <Monitor className="h-4 w-4" />
                <span>Become Display (Chuyển thành màn hình)</span>
              </button>
            )}

            <ul className="flex flex-col gap-1.5">
              {room.players.map((p) => (
                <li
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl border border-[#1C2026]/10 bg-white px-3 py-2 text-xs ${
                    p.connected ? '' : 'opacity-50'
                  }`}
                >
                  <span className="flex items-center gap-2 font-bold">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: TANK_PALETTES[p.color]?.body ?? '#1C2026' }}
                    />
                    <span>{p.name}</span>
                    {p.id === playerId && <span className="text-[#059669]">(Bạn)</span>}
                    {p.isHost && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#FACC15]/30 px-1 py-0.5 text-[10px] text-[#92400E]">
                        <Crown className="h-2.5 w-2.5" />
                        Host
                      </span>
                    )}
                  </span>
                  {isHost && p.id !== playerId && !p.isBot && (
                    <button
                      type="button"
                      onClick={() => sendMsg({ type: 'royale:kick', targetPlayerId: p.id })}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D93829]/30 px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]"
                      title="Đuổi khỏi phòng"
                    >
                      <UserX className="h-3 w-3" />
                      <span>Đuổi</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {isHost ? (
              <div className="flex flex-col gap-2 rounded-xl border border-[#1C2026]/10 bg-white p-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="font-bold text-[#4B5563]">
                    Chế độ
                    <select
                      value={room.gameMode}
                      onChange={(e) => updateConfig({ gameMode: e.target.value as GameModeId })}
                      className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-[#FAF8F4] px-2 py-1.5 font-semibold"
                    >
                      {(['classic', 'control', 'ctf', 'tdm'] as GameModeId[]).map((m) => (
                        <option key={m} value={m}>
                          {GAME_MODE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="font-bold text-[#4B5563]">
                    Điểm thắng
                    <select
                      value={room.targetScore}
                      onChange={(e) => updateConfig({ targetScore: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-[#FAF8F4] px-2 py-1.5 font-semibold"
                    >
                      {[3, 5, 10, 15].map((s) => (
                        <option key={s} value={s}>
                          {s} điểm
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="text-xs font-bold text-[#4B5563]">
                  Kích thước bản đồ
                  <select
                    value={room.mazeScale ?? 'standard'}
                    onChange={(e) =>
                      updateConfig({
                        mazeScale: e.target.value as MatchConfig['mazeScale'],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-[#FAF8F4] px-2 py-1.5 font-semibold"
                  >
                    <option value="compact">Nhỏ (Nhanh)</option>
                    <option value="standard">Tiêu chuẩn</option>
                    <option value="large">Rộng</option>
                  </select>
                </label>

                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={() => sendMsg({ type: 'room:start' })}
                  className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Bắt đầu trận đấu ({room.players.length})</span>
                </button>
              </div>
            ) : (
              <p className="text-center text-xs font-medium text-[#6B7280]">
                Đang chờ chủ phòng bắt đầu trận đấu...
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
