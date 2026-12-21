import { P2PClient, idle } from './p2p/P2PClient.ts';
import { P2PBadge, P2PLobby } from './components/P2PLobby.tsx';
import { Radio } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Gamepad2,
  Palette,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import type {
  AvatarId,
  ClientInputState,
  ClientMessage,
  GameEvent,
  GameWorldState,
  LocalDiscoveryPeer,
  MatchConfig,
  NetworkInfoResponse,
  PowerUpType,
  RoomSummary,
  ServerMessage,
  TankSkinId,
} from './shared/gameTypes.ts';
import { AVATAR_LIST, GAME_MODE_LABELS, TANK_PALETTES, TANK_SKINS } from './shared/gameTypes.ts';
import { createWorld } from './shared/tankEngine.ts';
import { HotspotLobby } from './components/HotspotLobby.tsx';
import { PlayerAvatar } from './components/PlayerAvatar.tsx';
import { SkinShopModal } from './components/SkinShopModal.tsx';
import { TankCanvas, type NetCanvasStats } from './components/TankCanvas.tsx';
import { MrThankLogo, TankIcon } from './components/TankIcon.tsx';
import { TouchControls } from './components/TouchControls.tsx';
import { WelcomeModal } from './components/WelcomeModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { SnapshotBuffer } from './net/snapshotBuffer.ts';
import { TankPredictor } from './net/prediction.ts';
import { NetImpairmentSimulator, getNetSimConfig } from './net/netSim.ts';
import { soundFx } from './utils/soundFx.ts';

type ScreenMode = 'P2P' | 'TITLE_MENU' | 'HOTSPOT_LOBBY' | 'PLAYING';
type PlayMode = 'solo' | 'duel2p' | 'lan' | 'p2p';

const EMPTY_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

const WEAPON_VI_NAME: Record<PowerUpType, string> = {
  LASER: 'Laser',
  TRIPLE: 'Đạn 3',
  MISSILE: 'Tên lửa',
  GATLING: 'Súng máy',
  SHIELD: 'Khiên',
  MINE: 'Mìn',
  PHASE_BOMB: 'Bom xuyên',
  SPEED: 'Tăng tốc',
};

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [soloBotCount, setSoloBotCount] = useState<number>(2);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => soundFx.isMuted());
  const [touchMode, setTouchMode] = useState(true);

  // Player profile & cosmetic skin persisted locally
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('mr_thank_player_name') || 'Chiến binh';
    } catch {
      return 'Chiến binh';
    }
  });

  const [avatarId, setAvatarId] = useState<AvatarId>(() => {
    try {
      return (localStorage.getItem('mr_thank_avatar_id') as AvatarId) || 'commander';
    } catch {
      return 'commander';
    }
  });

  const [skinId, setSkinId] = useState<TankSkinId>(() => {
    try {
      return (localStorage.getItem('mr_thank_skin_id') as TankSkinId) || 'classic';
    } catch {
      return 'classic';
    }
  });

  const [onboarded, setOnboarded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mr_thank_onboarded') === '1';
    } catch {
      return true;
    }
  });

  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mr_thank_onboarded') !== '1';
    } catch {
      return false;
    }
  });

  const [showSkinShop, setShowSkinShop] = useState(false);

  const handlePlayerNameChange = useCallback((name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem('mr_thank_player_name', name);
    } catch {
      // Ignore storage failure
    }
  }, []);

  const handleCompleteOnboarding = useCallback((name: string, nextAvatar: AvatarId) => {
    setPlayerName(name);
    setAvatarId(nextAvatar);
    setOnboarded(true);
    setShowWelcome(false);
    try {
      localStorage.setItem('mr_thank_player_name', name);
      localStorage.setItem('mr_thank_avatar_id', nextAvatar);
      localStorage.setItem('mr_thank_onboarded', '1');
    } catch {
      // Ignore storage failure
    }
  }, []);

  const handleSelectSkin = useCallback((nextSkin: TankSkinId) => {
    setSkinId(nextSkin);
    try {
      localStorage.setItem('mr_thank_skin_id', nextSkin);
    } catch {
      // Ignore storage failure
    }
  }, []);

  // Canvas & simulation refs (never cause 60fps React re-renders)
  const worldRef = useRef<GameWorldState | null>(null);
  const eventQueueRef = useRef<GameEvent[]>([]);
  const localInputsRef = useRef<Record<string, ClientInputState>>({});
  const keyInputP1Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const keyInputP2Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputRef = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputP2Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });

  // Throttled HUD mirror of world state
  const [hudWorld, setHudWorld] = useState<GameWorldState | null>(null);
  const lastLanHudSigRef = useRef<string>('');
  const lastP2PHudSigRef = useRef<string>('');
  const lastSentInputRef = useRef<{
    ts: number;
    digitalKey: string;
    joyX: number;
    joyY: number;
  }>({ ts: 0, digitalKey: '', joyX: 0, joyY: 0 });

  // LAN / Hotspot WebSocket state
  const wsRef = useRef<WebSocket | null>(null);
  const pendingWsQueueRef = useRef<ClientMessage[]>([]);
  const playerNameRef = useRef(playerName);
  const avatarIdRef = useRef(avatarId);
  const skinIdRef = useRef(skinId);
  playerNameRef.current = playerName;
  avatarIdRef.current = avatarId;
  skinIdRef.current = skinId;

  const [wsConnected, setWsConnected] = useState(false);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfoResponse | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [peers, setPeers] = useState<LocalDiscoveryPeer[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomSummary | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const myPlayerIdRef = useRef<string | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const pendingAutoJoinRef = useRef<string | null>(null);
  const seqRef = useRef(0);
  const latestLanInputRef = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const idleResendLeftRef = useRef(0);

  const netSimConfigRef = useRef(getNetSimConfig());
  const netSimRef = useRef(new NetImpairmentSimulator(netSimConfigRef.current));
  const snapshotBufferRef = useRef<SnapshotBuffer | null>(new SnapshotBuffer());
  const predictorRef = useRef<TankPredictor | null>(new TankPredictor());
  const netDebugStatsRef = useRef<NetCanvasStats>({
    interpDelayMs: 100,
    bufferSize: 0,
    predErrorPx: 0,
    pingMs: 0,
  });
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [debugHud, setDebugHud] = useState<NetCanvasStats>({
    interpDelayMs: 100,
    bufferSize: 0,
    predErrorPx: 0,
    pingMs: 0,
  });

  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    const updateSize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  // Auto-lock hardware orientation to landscape when entering match, unlock when leaving
  useEffect(() => {
    const orientation = (window.screen as Screen & {
      orientation?: ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };
    })?.orientation;

    if (screen === 'PLAYING') {
      const isCoarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
      if (isCoarse && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
      if (orientation?.lock) {
        void orientation.lock('landscape').catch(() => {});
      }
    } else {
      if (orientation?.unlock) {
        try {
          orientation.unlock();
        } catch {
          // Ignore unsupported unlock
        }
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    }
  }, [screen]);

  const isAutoRotatedLandscape =
    screen === 'PLAYING' && viewportSize.h > viewportSize.w && viewportSize.w < 900;

  // Initialize Attract Mode world on Title Screen
  const initAttractWorld = useCallback(() => {
    const attract = createWorld(
      [
        { id: 'at_1', name: 'Đỏ', color: 'crimson', skinId: 'batmobile', isBot: true, botDifficulty: 'hard' },
        { id: 'at_2', name: 'Xanh', color: 'cobalt', skinId: 'lamborghini', isBot: true, botDifficulty: 'hard' },
        { id: 'at_3', name: 'Lục', color: 'emerald', skinId: 'santa', isBot: true, botDifficulty: 'normal' },
      ],
      { targetScore: 99, powerUpsEnabled: true, friendlyFire: true, mazeScale: 'standard' },
      1
    );
    worldRef.current = attract;
    eventQueueRef.current = [];
  }, []);

  useEffect(() => {
    initAttractWorld();
    // Check ?room=XXXX in URL (when scanned from a hotspot QR code)
    // or ?auto=1 (jumped from "Vào room có sẵn" to the host server)
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const isAutoJoin = params.get('auto') === '1';
      if (isAutoJoin) {
        const nextName = params.get('name')?.trim().slice(0, 24);
        const rawAvatar = params.get('avatar');
        const rawSkin = params.get('skin');
        const nextAvatar = AVATAR_LIST.some((a) => a.id === rawAvatar)
          ? (rawAvatar as AvatarId)
          : avatarIdRef.current;
        const nextSkin = TANK_SKINS.some((s) => s.id === rawSkin)
          ? (rawSkin as TankSkinId)
          : skinIdRef.current;
        const finalName = nextName || playerNameRef.current;
        if (nextName) setPlayerName(nextName);
        if (rawAvatar && AVATAR_LIST.some((a) => a.id === rawAvatar)) setAvatarId(nextAvatar);
        if (rawSkin && TANK_SKINS.some((s) => s.id === rawSkin)) setSkinId(nextSkin);
        setShowWelcome(false);
        setOnboarded(true);
        try {
          localStorage.setItem('mr_thank_player_name', finalName);
          localStorage.setItem('mr_thank_avatar_id', nextAvatar);
          localStorage.setItem('mr_thank_skin_id', nextSkin);
          localStorage.setItem('mr_thank_onboarded', '1');
        } catch {
          // Ignore storage failure
        }
        setScreen('P2P');
        if (!session.current) {
          const client = createP2PClient({
            targetScore: 5,
            mazeScale: 'standard',
            gameMode: 'classic',
            powerUpsEnabled: true,
            friendlyFire: true,
          });
          client.connect({ name: finalName, avatarId: nextAvatar, skinId: nextSkin }, 'MRTHNK');
        }
        return;
      }
      const roomCode = params.get('room');
      if (roomCode) {
        pendingAutoJoinRef.current = roomCode;
        setScreen('HOTSPOT_LOBBY');
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initAttractWorld]);

  const sendWs = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      if ((msg.type === 'input:update' || msg.type === 'ping') && netSimRef.current.isActive) {
        const allowDrop = msg.type === 'input:update';
        netSimRef.current.schedule(allowDrop, () => {
          const currentWs = wsRef.current;
          if (currentWs && currentWs.readyState === WebSocket.OPEN) {
            currentWs.send(JSON.stringify(msg));
          }
        });
        return;
      }
      ws.send(JSON.stringify(msg));
      return;
    }
    if (msg.type !== 'input:update' && msg.type !== 'ping') {
      pendingWsQueueRef.current.push(msg);
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        setLobbyError('Chưa kết nối được máy chủ phòng chơi. Vui lòng kiểm tra Wi-Fi / Internet rồi thử lại...');
      }
    }
  }, []);

  const fetchNetworkInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/network-info');
      if (res.ok) {
        const data = (await res.json()) as NetworkInfoResponse;
        setNetworkInfo(data);
        setPeers(data.discoveredPeers ?? []);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const wantsLanWs =
    screen === 'HOTSPOT_LOBBY' || (screen === 'PLAYING' && playMode === 'lan');

  // Connect WebSocket when entering Hotspot Lobby or playing LAN
  useEffect(() => {
    if (!wantsLanWs) {
      return;
    }

    void fetchNetworkInfo();
    const netInterval = setInterval(() => {
      void fetchNetworkInfo();
    }, 4500);

    let closedByEffect = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingInterval: ReturnType<typeof setInterval> | null = null;

    const handleServerMessage = (msg: ServerMessage) => {
      if (msg.type === 'pong') {
        const rtt = Math.max(0, performance.now() - msg.ts);
        const prev = netDebugStatsRef.current.pingMs;
        const smoothed = prev > 0 ? prev * 0.7 + rtt * 0.3 : rtt;
        netDebugStatsRef.current.pingMs = smoothed;
        setPingMs(Math.round(smoothed));
      } else if (msg.type === 'rooms:list') {
        setRooms(msg.rooms);
        setPeers(msg.peers);
      } else if (msg.type === 'room:joined') {
        setCurrentRoom(msg.room);
        setMyPlayerId(msg.playerId);
        myPlayerIdRef.current = msg.playerId;
        worldRef.current = msg.world;
        snapshotBufferRef.current?.clear();
        predictorRef.current?.reset();
        if (msg.world.phase !== 'WAITING') {
          predictorRef.current?.reconcile(msg.world, msg.playerId);
        }
        lastLanHudSigRef.current = '';
        setHudWorld(msg.world);
        setLobbyError(null);
        if (msg.world.phase !== 'WAITING') {
          setPlayMode('lan');
          setPaused(false);
          setScreen('PLAYING');
        }
      } else if (msg.type === 'room:updated') {
        setCurrentRoom(msg.room);
      } else if (msg.type === 'room:redirect') {
        window.location.assign(msg.url);
      } else if (msg.type === 'room:left') {
        setCurrentRoom(null);
        setMyPlayerId(null);
        myPlayerIdRef.current = null;
        snapshotBufferRef.current?.clear();
        predictorRef.current?.reset();
        setPingMs(null);
        lastLanHudSigRef.current = '';
        setScreen('HOTSPOT_LOBBY');
      } else if (msg.type === 'room:error') {
        setLobbyError(msg.message);
      } else if (msg.type === 'world:snapshot') {
        const prevWorld = worldRef.current;
        const prevMaze = prevWorld?.maze;
        const nextWorld: GameWorldState | null = msg.world.maze
          ? (msg.world as GameWorldState)
          : prevMaze
            ? { ...msg.world, maze: prevMaze }
            : null;
        if (!nextWorld) return;

        if (prevWorld && nextWorld.tick < prevWorld.tick) {
          snapshotBufferRef.current?.clear();
          predictorRef.current?.reset();
          seqRef.current = 0;
        }
        worldRef.current = nextWorld;
        snapshotBufferRef.current?.push(
          nextWorld,
          msg.serverTime ?? Date.now(),
          performance.now(),
          msg.lastProcessedSeq
        );
        const selfId = myPlayerIdRef.current;
        if (selfId) {
          predictorRef.current?.reconcile(
            nextWorld,
            selfId,
            msg.lastProcessedSeq?.[selfId]
          );
        }

        if (msg.events.length > 0) {
          eventQueueRef.current.push(...msg.events);
        }

        const teamSig = nextWorld.teamScores
          ? `${nextWorld.teamScores.red}:${nextWorld.teamScores.blue}`
          : '';
        const hudSig = `${nextWorld.roundNumber}|${nextWorld.phase}|${nextWorld.gameMode}|${teamSig}|${nextWorld.tanks
          .map(
            (t) =>
              `${t.id}:${t.score}:${t.alive ? 1 : 0}:${t.activePowerUp ?? ''}:${t.hasShield ? 1 : 0}`
          )
          .join(',')}`;
        if (hudSig !== lastLanHudSigRef.current) {
          lastLanHudSigRef.current = hudSig;
          setHudWorld(nextWorld);
        }

        setPlayMode('lan');
        setScreen((prev) => {
          if (prev === 'HOTSPOT_LOBBY') {
            keyInputP1Ref.current = { ...EMPTY_INPUT };
            keyInputP2Ref.current = { ...EMPTY_INPUT };
            touchInputRef.current = { ...EMPTY_INPUT };
            touchInputP2Ref.current = { ...EMPTY_INPUT };
            latestLanInputRef.current = { ...EMPTY_INPUT };
            lastSentInputRef.current = { ts: 0, digitalKey: '', joyX: 0, joyY: 0 };
            setPaused(false);
            return 'PLAYING';
          }
          return prev;
        });
      }
    };

    const connect = () => {
      if (closedByEffect) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setLobbyError(null);
        ws.send(JSON.stringify({ type: 'rooms:subscribe' } satisfies ClientMessage));

        // Initial RTT ping sample
        sendWs({ type: 'ping', ts: performance.now() });

        if (pendingWsQueueRef.current.length > 0) {
          const queued = pendingWsQueueRef.current.splice(0, pendingWsQueueRef.current.length);
          for (const qMsg of queued) {
            ws.send(JSON.stringify(qMsg));
          }
        }

        if (pendingAutoJoinRef.current) {
          const code = pendingAutoJoinRef.current;
          pendingAutoJoinRef.current = null;
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomCode: code,
              playerName: playerNameRef.current,
              avatarId: avatarIdRef.current,
              skinId: skinIdRef.current,
            } satisfies ClientMessage)
          );
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        if (
          (msg.type === 'world:snapshot' || msg.type === 'pong') &&
          netSimRef.current.isActive
        ) {
          const allowDrop = msg.type === 'world:snapshot';
          netSimRef.current.schedule(allowDrop, () => {
            if (!closedByEffect) handleServerMessage(msg);
          });
          return;
        }

        handleServerMessage(msg);
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByEffect) {
          reconnectTimer = setTimeout(connect, 1500);
        }
      };
    };

    connect();
    pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        sendWs({ type: 'ping', ts: performance.now() });
      }
    }, 1000);

    return () => {
      closedByEffect = true;
      clearInterval(netInterval);
      if (pingInterval) clearInterval(pingInterval);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      netSimRef.current.dispose();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [wantsLanWs, fetchNetworkInfo, sendWs]);

  // Start Solo vs Bots
  const startSoloMatch = useCallback(
    (botCount = soloBotCount) => {
      const botPool: TankSkinId[] = [
        'batmobile',
        'f1',
        'santa',
        'pika_kart',
        'ufo',
        'ferrari',
        'gundam_rx',
        'nyan_car',
        'thor_thunder',
        'drift_jdm',
      ];
      const seeds = [
        { id: 'p1', name: playerName.trim() || 'Bạn', avatarId, skinId, isBot: false },
        ...Array.from({ length: botCount }, (_, idx) => ({
          id: `bot_${idx + 1}`,
          name: `Bot ${idx + 1}`,
          skinId: botPool[(idx * 2 + Math.floor(Math.random() * 2)) % botPool.length],
          isBot: true,
          botDifficulty: (idx === 0 ? 'hard' : 'normal') as 'hard' | 'normal',
        })),
      ];
      const world = createWorld(
        seeds,
        {
          targetScore: 5,
          powerUpsEnabled: true,
          friendlyFire: true,
          mazeScale: botCount >= 3 ? 'large' : 'standard',
        },
        1
      );
      worldRef.current = world;
      eventQueueRef.current = [];
      localInputsRef.current = {};
      touchInputRef.current = { ...EMPTY_INPUT };
      touchInputP2Ref.current = { ...EMPTY_INPUT };
      setHudWorld(world);
      setPlayMode('solo');
      setPaused(false);
      setScreen('PLAYING');
    },
    [soloBotCount, playerName, avatarId, skinId]
  );

  // Start 2-Player Same-Keyboard Match
  const startDuel2PMatch = useCallback(() => {
    const world = createWorld(
      [
        {
          id: 'p1',
          name: playerName.trim() || 'Người chơi 1',
          color: 'crimson',
          avatarId,
          skinId,
          isBot: false,
        },
        { id: 'p2', name: 'Người chơi 2', color: 'cobalt', isBot: false },
      ],
      {
        targetScore: 5,
        powerUpsEnabled: true,
        friendlyFire: true,
        mazeScale: 'standard',
      },
      1
    );
    worldRef.current = world;
    eventQueueRef.current = [];
    localInputsRef.current = {};
    touchInputRef.current = { ...EMPTY_INPUT };
    touchInputP2Ref.current = { ...EMPTY_INPUT };
    setHudWorld(world);
    setPlayMode('duel2p');
    setPaused(false);
    setScreen('PLAYING');
  }, [playerName, avatarId, skinId]);

  const session = useRef<P2PClient | null>(null);
  const [p2pError, setP2PError] = useState('');
  const [, refreshP2P] = useState(0);
  const resetP2P = () => {
    predictorRef.current?.reset();
    snapshotBufferRef.current?.clear();
    worldRef.current = null;
    eventQueueRef.current = [];
    localInputsRef.current = {};
    keyInputP1Ref.current = {...idle};
    keyInputP2Ref.current = {...idle};
    touchInputRef.current = {...idle};
    lastP2PHudSigRef.current = '';
    seqRef.current = 0;
    setPaused(false);
  };
  const sanitizeP2PProfile = () => {
    const cleanName = playerName.trim().slice(0, 24) || 'Chiến binh';
    const cleanAvatar: AvatarId = AVATAR_LIST.some((a) => a.id === avatarId) ? avatarId : 'commander';
    const cleanSkin: TankSkinId = TANK_SKINS.some((s) => s.id === skinId) ? skinId : 'classic';
    return { name: cleanName, avatarId: cleanAvatar, skinId: cleanSkin };
  };
  const createP2PClient = (config: MatchConfig) => {
    resetP2P();
    setP2PError('');
    const client = new P2PClient({
      refresh: () => refreshP2P(n => n + 1),
      sequence: n => { seqRef.current = n; },
      events: events => { eventQueueRef.current.push(...events); },
      render: (world, frame) => {
        if (frame.type === 'map') {
          snapshotBufferRef.current?.clear();
          predictorRef.current?.reset();
          eventQueueRef.current = [];
          seqRef.current = 0;
          lastP2PHudSigRef.current = '';
          setPaused(false);
          setPlayMode('p2p');
          setScreen('PLAYING');
        }
        worldRef.current = world;
        if (!client.host) {
          snapshotBufferRef.current?.push(world, frame.time, performance.now(), frame.ack);
          predictorRef.current?.reconcile(world, client.id, frame.ack[client.id]);
        }
        const hudSig = `${frame.type}|${world.roundNumber}|${world.phase}|${world.tanks
          .map(
            (t) =>
              `${t.id}:${t.score}:${t.alive ? 1 : 0}:${t.activePowerUp ?? ''}:${t.hasShield ? 1 : 0}:${(t.speedTimer ?? 0) > 0 ? 1 : 0}`
          )
          .join(',')}`;
        if (hudSig !== lastP2PHudSigRef.current) {
          lastP2PHudSigRef.current = hudSig;
          setHudWorld({ ...world, tanks: world.tanks.map((t) => ({ ...t })) });
        }
      },
      exit: reason => {
        resetP2P();
        session.current = null;
        setHudWorld(null);
        setP2PError(reason);
        setScreen('P2P');
        refreshP2P(n => n + 1);
      }
    }, config);
    session.current = client;
    return client;
  };
  const connectP2P = (config: MatchConfig, code?: string) => {
    if (session.current) return;
    const client = createP2PClient(config);
    client.connect(sanitizeP2PProfile(), code);
  };
  const connectOfflineGuest = (offerToken: string) => {
    if (session.current) return;
    const client = createP2PClient({
      targetScore: 5,
      mazeScale: 'standard',
      gameMode: 'classic',
      powerUpsEnabled: true,
      friendlyFire: true,
    });
    void client.joinOfflineOffer(sanitizeP2PProfile(), offerToken);
  };
  useEffect(() => {
    const leave = () => session.current?.close();
    const neutral = () => {
      if (!session.current) return;
      keyInputP1Ref.current = {...idle};
      keyInputP2Ref.current = {...idle};
      touchInputRef.current = {...idle};
      localInputsRef.current[session.current.id] = idle;
      session.current.control(idle);
    };
    if (paused) neutral();
    window.addEventListener('blur', neutral);
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('blur', neutral);
      window.removeEventListener('pagehide', leave);
    };
  }, [paused]);
  useEffect(() => () => session.current?.close(), []);

  const syncMergedInputs = useCallback(() => {
    const p1: ClientInputState = {
      up: keyInputP1Ref.current.up || touchInputRef.current.up,
      down: keyInputP1Ref.current.down || touchInputRef.current.down,
      left: keyInputP1Ref.current.left || touchInputRef.current.left,
      right: keyInputP1Ref.current.right || touchInputRef.current.right,
      fire: keyInputP1Ref.current.fire || touchInputRef.current.fire,
      joyX: touchInputRef.current.joyX ?? 0,
      joyY: touchInputRef.current.joyY ?? 0,
    };

    if (playMode === 'solo') {
      // Allow Arrow keys + Enter in Solo mode as well!
      p1.up = p1.up || keyInputP2Ref.current.up;
      p1.down = p1.down || keyInputP2Ref.current.down;
      p1.left = p1.left || keyInputP2Ref.current.left;
      p1.right = p1.right || keyInputP2Ref.current.right;
      p1.fire = p1.fire || keyInputP2Ref.current.fire;
      localInputsRef.current = { p1 };
    } else if (playMode === 'duel2p') {
      const p2: ClientInputState = {
        up: keyInputP2Ref.current.up || touchInputP2Ref.current.up,
        down: keyInputP2Ref.current.down || touchInputP2Ref.current.down,
        left: keyInputP2Ref.current.left || touchInputP2Ref.current.left,
        right: keyInputP2Ref.current.right || touchInputP2Ref.current.right,
        fire: keyInputP2Ref.current.fire || touchInputP2Ref.current.fire,
        joyX: touchInputP2Ref.current.joyX ?? 0,
        joyY: touchInputP2Ref.current.joyY ?? 0,
      };
      localInputsRef.current = {
        p1,
        p2,
      };
    } else if (playMode === 'lan' || playMode === 'p2p') {
      p1.up = p1.up || keyInputP2Ref.current.up;
      p1.down = p1.down || keyInputP2Ref.current.down;
      p1.left = p1.left || keyInputP2Ref.current.left;
      p1.right = p1.right || keyInputP2Ref.current.right;
      p1.fire = p1.fire || keyInputP2Ref.current.fire;

      if (playMode === 'p2p') {
        const client = session.current;
        if (client) {
          localInputsRef.current[client.id] = p1;
          client.control(p1);
        }
        return;
      }
      latestLanInputRef.current = p1;
      if (myPlayerIdRef.current) {
        localInputsRef.current[myPlayerIdRef.current] = p1;
        localInputsRef.current.p1 = p1;
      } else {
        localInputsRef.current.p1 = p1;
      }

      const digitalKey = `${p1.up ? 1 : 0}${p1.down ? 1 : 0}${p1.left ? 1 : 0}${p1.right ? 1 : 0}${p1.fire ? 1 : 0}`;
      const joyX = p1.joyX ?? 0;
      const joyY = p1.joyY ?? 0;
      const now = performance.now();
      const prev = lastSentInputRef.current;
      const digitalChanged = digitalKey !== prev.digitalKey;
      const joyReset = joyX === 0 && joyY === 0 && (prev.joyX !== 0 || prev.joyY !== 0);
      const joyMoved = Math.abs(joyX - prev.joyX) > 0.03 || Math.abs(joyY - prev.joyY) > 0.03;

      if (digitalChanged || joyReset || (joyMoved && now - prev.ts >= 16)) {
        lastSentInputRef.current = { ts: now, digitalKey, joyX, joyY };
        const isActive =
          p1.up || p1.down || p1.left || p1.right || p1.fire || Math.hypot(joyX, joyY) > 0.14;
        idleResendLeftRef.current = isActive ? 3 : 2;
        seqRef.current += 1;
        sendWs({ type: 'input:update', input: p1, seq: seqRef.current });
      }
    }
  }, [playMode, sendWs]);

  // 30Hz LAN input keepalive while holding keys/joystick (+ trailing idle packets for packet-loss safety)
  useEffect(() => {
    if (screen !== 'PLAYING' || playMode !== 'lan' || paused) return;

    const timer = setInterval(() => {
      const inp = latestLanInputRef.current;
      const isActive =
        inp.up ||
        inp.down ||
        inp.left ||
        inp.right ||
        inp.fire ||
        Math.hypot(inp.joyX ?? 0, inp.joyY ?? 0) > 0.14;

      if (isActive) {
        idleResendLeftRef.current = 3;
      } else if (idleResendLeftRef.current > 0) {
        idleResendLeftRef.current -= 1;
      } else {
        return;
      }

      seqRef.current += 1;
      sendWs({ type: 'input:update', input: inp, seq: seqRef.current });
    }, 33);

    return () => clearInterval(timer);
  }, [screen, playMode, paused, sendWs]);

  // Throttled ?netdebug=1 telemetry HUD refresh
  useEffect(() => {
    if (!netSimConfigRef.current.debug || screen !== 'PLAYING' || playMode !== 'lan') return;
    const timer = setInterval(() => {
      setDebugHud({ ...netDebugStatsRef.current });
    }, 200);
    return () => clearInterval(timer);
  }, [screen, playMode]);

  // Global keyboard bindings + window blur guard
  useEffect(() => {
    const handleKey = (isDown: boolean) => (e: KeyboardEvent) => {
      // Ignore keyboard shortcuts while typing in inputs
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (isDown && !e.repeat) {
        if (e.code === 'KeyM') {
          setMuted(soundFx.toggleMute());
          return;
        }
        if (e.code === 'Escape' && screen === 'PLAYING') {
          if (worldRef.current?.phase !== 'MATCH_END') {
            setPaused((p) => !p);
          }
          return;
        }
        if (
          screen === 'TITLE_MENU' &&
          !showWelcome &&
          !showSkinShop &&
          (e.code === 'Enter' || e.code === 'Space')
        ) {
          e.preventDefault();
          startSoloMatch();
          return;
        }
      }

      if (screen !== 'PLAYING' || (paused && session.current)) return;

      let changed = false;
      type BooleanInputKey = 'up' | 'down' | 'left' | 'right' | 'fire';
      const setP1 = (key: BooleanInputKey) => {
        if (keyInputP1Ref.current[key] !== isDown) {
          keyInputP1Ref.current[key] = isDown;
          changed = true;
        }
      };
      const setP2 = (key: BooleanInputKey) => {
        if (keyInputP2Ref.current[key] !== isDown) {
          keyInputP2Ref.current[key] = isDown;
          changed = true;
        }
      };

      switch (e.code) {
        case 'KeyW':
          setP1('up');
          break;
        case 'KeyS':
          setP1('down');
          break;
        case 'KeyA':
          setP1('left');
          break;
        case 'KeyD':
          setP1('right');
          break;
        case 'Space':
          e.preventDefault();
          setP1('fire');
          break;
        case 'ArrowUp':
          e.preventDefault();
          setP2('up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          setP2('down');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setP2('left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          setP2('right');
          break;
        case 'Enter':
        case 'Slash':
          setP2('fire');
          break;
      }

      if (changed) {
        syncMergedInputs();
      }
    };

    const onKeyDown = handleKey(true);
    const onKeyUp = handleKey(false);
    const onBlur = () => {
      keyInputP1Ref.current = { ...EMPTY_INPUT };
      keyInputP2Ref.current = { ...EMPTY_INPUT };
      touchInputRef.current = { ...EMPTY_INPUT };
      touchInputP2Ref.current = { ...EMPTY_INPUT };
      syncMergedInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, paused, showWelcome, showSkinShop, startSoloMatch, syncMergedInputs]);

  const handleTouchInputChange = useCallback(
    (next: ClientInputState) => {
      touchInputRef.current = next;
      syncMergedInputs();
    },
    [syncMergedInputs]
  );

  const handleTouchP2InputChange = useCallback(
    (next: ClientInputState) => {
      touchInputP2Ref.current = next;
      syncMergedInputs();
    },
    [syncMergedInputs]
  );

  const returnToTitle = useCallback(() => {
    session.current?.close();
    if (playMode === 'lan') {
      sendWs({ type: 'room:leave' });
      setCurrentRoom(null);
      setMyPlayerId(null);
      myPlayerIdRef.current = null;
      snapshotBufferRef.current?.clear();
      predictorRef.current?.reset();
      setPingMs(null);
    }
    setPaused(false);
    initAttractWorld();
    setScreen('TITLE_MENU');
  }, [playMode, sendWs, initAttractWorld]);

  const returnToLobby = useCallback(() => {
    if (playMode === 'lan') {
      sendWs({ type: 'room:leave' });
      setCurrentRoom(null);
      setMyPlayerId(null);
      myPlayerIdRef.current = null;
      snapshotBufferRef.current?.clear();
      predictorRef.current?.reset();
      setPingMs(null);
      setPaused(false);
      setScreen('HOTSPOT_LOBBY');
    } else {
      returnToTitle();
    }
  }, [playMode, sendWs, returnToTitle]);

  const isLanHost =
    playMode === 'lan' &&
    (currentRoom?.players.some((p) => p.id === myPlayerId && p.isHost) ?? false);

  const p2p = playMode === 'p2p' ? session.current : null;
  const predict = playMode === 'lan' || (p2p && !p2p.host);
  const focusTankId = p2p ? p2p.id : playMode === 'lan' ? myPlayerId : playMode === 'solo' ? 'p1' : null;

  const activeSkinMeta = TANK_SKINS.find((s) => s.id === skinId) ?? TANK_SKINS[0];

  return (
    <div className="relative h-[100dvh] w-[100dvw] overflow-hidden bg-[#EAE5DA] text-[#1C2026]">
      {screen === 'TITLE_MENU' && (
        <div className="relative h-full w-full">
          <div className="absolute inset-0">
            <TankCanvas
              mode="attract"
              worldRef={worldRef}
              eventQueueRef={eventQueueRef}
              localInputsRef={localInputsRef}
            />
          </div>

          <div className="pointer-events-none relative z-10 flex h-full w-full items-center overflow-y-auto bg-gradient-to-r from-[#F4F1EA]/95 via-[#F4F1EA]/88 to-transparent p-4 sm:p-10 lg:p-16">
            <div className="pointer-events-auto my-auto flex w-full max-w-md flex-col">
              <div className="flex items-center gap-3">
                <MrThankLogo className="h-11 w-11 shrink-0 sm:h-13 sm:w-13" />
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C2026] sm:text-5xl">
                  MR THANK
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setShowWelcome(true)}
                className="mt-3.5 flex w-fit items-center gap-2 rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-1.5 text-left transition-colors hover:bg-white sm:mt-5 sm:gap-2.5 sm:px-3 sm:py-2"
              >
                <PlayerAvatar avatarId={avatarId} size={28} className="shrink-0" />
                <span className="max-w-[160px] truncate text-sm font-bold text-[#1C2026]">
                  {playerName}
                </span>
                <Pencil className="h-3.5 w-3.5 text-[#6B7280]" />
              </button>

              <div className="mt-3.5 flex flex-col gap-2 sm:mt-5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setScreen('HOTSPOT_LOBBY')}
                  className="flex items-center gap-3 rounded-xl bg-[#D93829] px-4 py-2.5 text-left text-white shadow-sm transition-colors hover:bg-[#B91C1C] sm:px-5 sm:py-3.5"
                >
                  <Wifi className="h-5 w-5 shrink-0" />
                  <span className="font-display text-sm font-bold sm:text-base">
                    Chơi Online / Local (Wi-Fi)
                  </span>
                </button>

                <button type="button" onClick={() => { setP2PError(''); setScreen('P2P'); }}
                  className="flex items-center gap-3 rounded-xl bg-[#1C2026] px-4 py-2.5 text-left text-white shadow-sm transition-colors hover:bg-[#353941] sm:px-5 sm:py-3.5">
                  <Radio className="h-5 w-5 shrink-0" />
                  <span className="font-display text-sm font-bold sm:text-base">Đấu LAN P2P</span>
                  <span className="ml-auto rounded-md bg-white/15 px-2 py-1 text-[10px] font-bold tracking-wide">WebRTC</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startSoloMatch(soloBotCount)}
                    className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4] px-3.5 py-2.5 text-left text-[#1C2026] transition-colors hover:bg-white sm:gap-3 sm:px-4 sm:py-3.5"
                  >
                    <Bot className="h-5 w-5 shrink-0 text-[#2563EB]" />
                    <span className="font-display text-sm font-bold">
                      Đấu Với Bot
                    </span>
                  </button>

                  <div className="flex items-center rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4] p-1">
                    {[1, 2, 3].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setSoloBotCount(cnt)}
                        className={`rounded-lg px-2 py-1.5 font-mono-tabular text-xs font-bold transition-colors sm:px-2.5 sm:py-2 ${
                          soloBotCount === cnt
                            ? 'bg-[#1C2026] text-white'
                            : 'text-[#4B5563] hover:text-[#1C2026]'
                        }`}
                      >
                        {cnt}B
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startDuel2PMatch}
                  className="flex items-center gap-2.5 rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4] px-3.5 py-2.5 text-left text-[#1C2026] transition-colors hover:bg-white sm:gap-3 sm:px-4 sm:py-3.5"
                >
                  <Users className="h-5 w-5 shrink-0 text-[#059669]" />
                  <span className="font-display text-sm font-bold">
                    2 Người Cùng Máy
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSkinShop(true)}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4] px-3.5 py-2.5 text-left text-[#1C2026] transition-colors hover:bg-white sm:gap-3 sm:px-4 sm:py-3"
                >
                  <span className="flex items-center gap-2.5 sm:gap-3">
                    <Palette className="h-5 w-5 shrink-0 text-[#D97706]" />
                    <span className="font-display text-sm font-bold">
                      Cửa Hàng Skin
                    </span>
                  </span>
                  <span className="max-w-[130px] truncate rounded-md bg-[#EAE5DA] px-2 py-0.5 text-xs font-semibold text-[#4B5563]">
                    {activeSkinMeta.name}
                  </span>
                </button>
              </div>

              <p className="mt-3 text-[11px] font-medium text-[#6B7280] sm:mt-5 sm:text-xs">
                Joystick / WASD · Space · M · Esc
              </p>
            </div>
          </div>

          <div className="absolute right-3 top-3 z-20 flex items-center gap-2 sm:right-5 sm:top-5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMuted(soundFx.toggleMute())}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] text-[#1C2026] transition-colors hover:bg-white sm:h-10 sm:w-10"
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              title="Bật/Tắt âm thanh (M)"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      {screen === 'P2P' && (
        <P2PLobby
          session={session.current}
          error={p2pError}
          back={returnToTitle}
          connect={connectP2P}
          connectOfflineGuest={connectOfflineGuest}
          playerProfile={{ name: playerName, avatarId, skinId }}
        />
      )}
      {screen === 'HOTSPOT_LOBBY' && (
        <HotspotLobby
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          networkInfo={networkInfo}
          rooms={rooms}
          peers={peers}
          wsConnected={wsConnected}
          currentRoom={currentRoom}
          myPlayerId={myPlayerId}
          errorMsg={lobbyError}
          onClearError={() => setLobbyError(null)}
          onBack={returnToTitle}
          onCreateRoom={(roomName, config: MatchConfig) =>
            sendWs({ type: 'room:create', roomName, playerName, avatarId, skinId, config })
          }
          onJoinRoom={(code) =>
            sendWs({ type: 'room:join', roomCode: code, playerName, avatarId, skinId })
          }
          onLeaveRoom={() => sendWs({ type: 'room:leave' })}
          onAddBot={(team) => sendWs({ type: 'room:add_bot', team })}
          onRemoveBot={(botId) => sendWs({ type: 'room:remove_bot', botId })}
          onSetTeam={(team, targetPlayerId) =>
            sendWs({ type: 'room:set_team', team, targetPlayerId })
          }
          onUpdateConfig={(config) => sendWs({ type: 'room:update_config', config })}
          onStartMatch={() => sendWs({ type: 'room:start' })}
          onRefreshNetwork={() => {
            void fetchNetworkInfo();
            sendWs({ type: 'rooms:subscribe' });
          }}
        />
      )}

      {screen === 'PLAYING' && (
        <div
          className={
            isAutoRotatedLandscape
              ? 'fixed top-0 left-0 h-[100dvw] w-[100dvh] origin-top-left translate-x-[100dvw] rotate-90 overflow-hidden bg-[#EAE5DA]'
              : 'relative h-full w-full'
          }
        >
          <div className="absolute inset-0">
            <TankCanvas
              mode={playMode === 'lan' || playMode === 'p2p' ? 'remote' : 'local'}
              worldRef={worldRef}
              eventQueueRef={eventQueueRef}
              localInputsRef={localInputsRef}
              paused={paused}
              onLocalWorldSync={setHudWorld}
              focusTankId={focusTankId}
              snapshotBufferRef={predict ? snapshotBufferRef : undefined}
              predictorRef={predict ? predictorRef : undefined}
              currentSeqRef={predict ? seqRef : undefined}
              netDebugStatsRef={playMode === 'lan' ? netDebugStatsRef : undefined}
            />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-1.5 sm:gap-4 sm:px-6 sm:pt-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
              {hudWorld?.teamScores ? (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-1 shadow-sm sm:px-3 sm:py-1.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#D93829] sm:text-sm">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#D93829]" />
                      Đỏ
                      <span className="font-mono-tabular text-sm sm:text-base">
                        {hudWorld.teamScores.red}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[#9CA3AF]">—</span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#2563EB] sm:text-sm">
                      <span className="font-mono-tabular text-sm sm:text-base">
                        {hudWorld.teamScores.blue}
                      </span>
                      Xanh
                      <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                    </span>
                  </div>
                  {(() => {
                    const selfTank = hudWorld.tanks.find((t) => t.id === (focusTankId ?? 'p1'));
                    if (!selfTank) return null;
                    return (
                      <div className="flex items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2 py-1 text-[11px] font-semibold text-[#1C2026] shadow-sm sm:px-2.5 sm:py-1.5 sm:text-xs">
                        {!selfTank.alive ? (
                          <span className="text-[#D93829]">Đang hồi sinh...</span>
                        ) : selfTank.activePowerUp ? (
                          <span className="text-[#D97706]">
                            {WEAPON_VI_NAME[selfTank.activePowerUp]}
                          </span>
                        ) : (selfTank.speedTimer ?? 0) > 0 ? (
                          <span className="text-[#0891B2]">Tăng tốc</span>
                        ) : selfTank.hasShield ? (
                          <span className="text-[#059669]">Khiên</span>
                        ) : (
                          <span>Điểm: {selfTank.score}</span>
                        )}
                      </div>
                    );
                  })()}
                </>
              ) : hudWorld && hudWorld.tanks.length > 4 ? (
                [...hudWorld.tanks]
                  .sort((a, b) => b.score - a.score)
                  .map((tank) => {
                    const pal = TANK_PALETTES[tank.color];
                    const isSelf = focusTankId && tank.id === focusTankId;
                    return (
                      <div
                        key={tank.id}
                        className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 shadow-sm transition-opacity sm:px-2 sm:py-1 ${
                          tank.alive
                            ? isSelf
                              ? 'border-[#1C2026] bg-white'
                              : 'border-[#1C2026]/15 bg-[#FAF8F4]'
                            : 'border-[#1C2026]/10 bg-[#FAF8F4]/70 opacity-60'
                        }`}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: pal.body }}
                        />
                        <span className="max-w-[54px] truncate text-[10px] font-semibold text-[#1C2026] sm:max-w-[74px] sm:text-xs">
                          {tank.name}
                        </span>
                        <span className="font-mono-tabular text-[11px] font-bold text-[#1C2026] sm:text-xs">
                          {tank.score}
                        </span>
                      </div>
                    );
                  })
              ) : (
                hudWorld?.tanks.map((tank) => {
                  const pal = TANK_PALETTES[tank.color];
                  return (
                    <div
                      key={tank.id}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 shadow-sm transition-opacity sm:gap-2 sm:px-2.5 sm:py-1.5 ${
                        tank.alive
                          ? 'border-[#1C2026]/15 bg-[#FAF8F4]'
                          : 'border-[#1C2026]/10 bg-[#FAF8F4]/70 opacity-60'
                      }`}
                    >
                      <TankIcon color={tank.color} size={20} />
                      <div className="leading-tight">
                        <p className="max-w-[72px] truncate text-[11px] font-semibold text-[#1C2026] sm:max-w-[90px] sm:text-xs">
                          {tank.name}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] text-[#6B7280] sm:text-[11px]">
                          {tank.activePowerUp && (
                            <span className="font-semibold" style={{ color: pal.body }}>
                              {WEAPON_VI_NAME[tank.activePowerUp]}
                            </span>
                          )}
                          {(tank.speedTimer ?? 0) > 0 && (
                            <span className="font-semibold text-[#0891B2]">Tốc độ</span>
                          )}
                          {tank.hasShield && !tank.activePowerUp && (
                            <span className="font-semibold text-[#059669]">Khiên</span>
                          )}
                          {!tank.alive && <span>Đã nổ</span>}
                        </div>
                      </div>
                      <span className="font-mono-tabular pl-0.5 text-sm font-bold text-[#1C2026] sm:pl-1 sm:text-base">
                        {tank.score}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              {p2p && <P2PBadge session={p2p} />}
              {playMode === 'lan' && pingMs !== null && (
                <span
                  className={`rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/90 px-2 py-1 font-mono-tabular text-[11px] font-bold sm:px-2.5 sm:py-1.5 sm:text-xs ${
                    pingMs < 60
                      ? 'text-[#059669]'
                      : pingMs < 130
                        ? 'text-[#D97706]'
                        : 'text-[#D93829]'
                  }`}
                >
                  {pingMs} ms
                </span>
              )}
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
                aria-label="Tạm dừng"
                title="Tạm dừng (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {touchMode && !paused && hudWorld?.phase !== 'MATCH_END' && (
            <TouchControls
              onInputChange={handleTouchInputChange}
              onP2InputChange={handleTouchP2InputChange}
              dualPlayer={playMode === 'duel2p'}
              rotatedLandscape={isAutoRotatedLandscape}
            />
          )}

          {netSimConfigRef.current.debug && playMode === 'lan' && (
            <div className="pointer-events-none absolute bottom-2 left-2 z-30 rounded-lg border border-[#1C2026]/20 bg-[#1C2026]/85 px-2.5 py-1.5 font-mono-tabular text-[11px] text-[#F7F4ED] shadow-md sm:bottom-4 sm:left-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span>PING {Math.round(debugHud.pingMs)}ms</span>
                <span>INTERP {Math.round(debugHud.interpDelayMs)}ms</span>
                <span>BUF {debugHud.bufferSize}</span>
                <span>ERR {debugHud.predErrorPx.toFixed(1)}px</span>
                {netSimRef.current.isActive && (
                  <span className="text-[#FCD34D]">
                    SIM {netSimConfigRef.current.lagMs}±{netSimConfigRef.current.jitterMs}ms · {netSimConfigRef.current.lossPct}%
                  </span>
                )}
              </div>
            </div>
          )}

          {hudWorld?.phase === 'ROUND_END' && (
            <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
              <div className="rounded-xl border border-[#1C2026]/20 bg-[#FAF8F4] px-5 py-2.5 shadow-md">
                <p className="font-display text-base font-bold text-[#1C2026]">
                  {hudWorld.roundWinnerName
                    ? `${hudWorld.roundWinnerName} thắng hiệp ${hudWorld.roundNumber}!`
                    : `Hiệp ${hudWorld.roundNumber} hòa!`}
                </p>
              </div>
            </div>
          )}

          {paused && hudWorld?.phase !== 'MATCH_END' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#1C2026]/55 p-4">
              <div className="w-full max-w-sm rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-6 shadow-xl">
                <h2 className="font-display text-2xl font-bold text-[#1C2026]">Tạm Dừng</h2>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Tiếp Tục</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMuted(soundFx.toggleMute())}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        !muted
                          ? 'border-[#1C2026]/20 bg-white text-[#1C2026]'
                          : 'border-[#1C2026]/15 bg-[#EAE5DA]/70 text-[#6B7280]'
                      }`}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      <span>{muted ? 'Âm thanh: Tắt' : 'Âm thanh: Bật'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTouchMode((t) => !t)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        touchMode
                          ? 'border-[#1C2026]/20 bg-white text-[#1C2026]'
                          : 'border-[#1C2026]/15 bg-[#EAE5DA]/70 text-[#6B7280]'
                      }`}
                    >
                      <Gamepad2 className="h-4 w-4" />
                      <span>{touchMode ? 'Cảm ứng: Bật' : 'Cảm ứng: Tắt'}</span>
                    </button>
                  </div>

                  {!p2p && playMode !== 'lan' && (
                    <button
                      type="button"
                      onClick={() =>
                        playMode === 'duel2p' ? startDuel2PMatch() : startSoloMatch(soloBotCount)
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#1C2026]/20 bg-white py-2.5 text-sm font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Chơi Lại Từ Đầu</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={returnToLobby}
                    className="w-full rounded-lg border border-[#1C2026]/15 bg-transparent py-2.5 text-sm font-semibold text-[#4B5563] hover:bg-[#EAE5DA] hover:text-[#1C2026]"
                  >
                    {playMode === 'lan' ? 'Rời Phòng về Sảnh Local' : 'Về Màn Hình Chính'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {hudWorld?.phase === 'MATCH_END' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#1C2026]/60 p-4">
              <div className="w-full max-w-md rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-6 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#D97706]">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#1C2026]">
                    {hudWorld.matchWinnerName
                      ? `${hudWorld.matchWinnerName} Vô Địch!`
                      : 'Kết Thúc'}
                  </h2>
                </div>

                {hudWorld.teamScores && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between rounded-lg border border-[#D93829]/30 bg-[#FEF2F2] px-3 py-2">
                      <span className="text-xs font-bold text-[#D93829]">Đội Đỏ</span>
                      <span className="font-mono-tabular text-lg font-bold text-[#D93829]">
                        {hudWorld.teamScores.red}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#2563EB]/30 bg-[#EFF6FF] px-3 py-2">
                      <span className="text-xs font-bold text-[#2563EB]">Đội Xanh</span>
                      <span className="font-mono-tabular text-lg font-bold text-[#2563EB]">
                        {hudWorld.teamScores.blue}
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
                  {[...hudWorld.tanks]
                    .sort((a, b) => b.score - a.score)
                    .map((t, idx) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-[#1C2026]/12 bg-white px-4 py-2"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular w-4 text-xs font-bold text-[#6B7280]">
                            #{idx + 1}
                          </span>
                          <TankIcon color={t.color} size={24} />
                          <span className="text-sm font-semibold text-[#1C2026]">{t.name}</span>
                        </div>
                        <span className="font-mono-tabular text-base font-bold text-[#1C2026]">
                          {t.score} điểm
                        </span>
                      </div>
                    ))}
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  {p2p ? (
                    p2p.host ? (
                      <button
                        type="button"
                        onClick={() => p2p.rematch()}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C]"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Tái Đấu (Chủ Phòng)</span>
                      </button>
                    ) : (
                      <p className="py-1 text-center text-xs font-medium text-[#6B7280]">
                        Đang chờ chủ phòng tái đấu...
                      </p>
                    )
                  ) : playMode !== 'lan' ? (
                    <button
                      type="button"
                      onClick={() =>
                        playMode === 'duel2p' ? startDuel2PMatch() : startSoloMatch(soloBotCount)
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Chơi Lại</span>
                    </button>
                  ) : isLanHost ? (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'room:rematch' })}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Tái Đấu (Chủ Phòng)</span>
                    </button>
                  ) : (
                    <p className="py-1 text-center text-xs font-medium text-[#6B7280]">
                      Đang chờ chủ phòng bắt đầu trận mới...
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={returnToLobby}
                    className="w-full rounded-lg border border-[#1C2026]/15 bg-white py-2.5 text-sm font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                  >
                    {playMode === 'lan' ? 'Rời Phòng về Sảnh Local' : 'Về Màn Hình Chính'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showWelcome && (
        <WelcomeModal
          initialName={playerName}
          initialAvatar={avatarId}
          onComplete={handleCompleteOnboarding}
          onClose={onboarded ? () => setShowWelcome(false) : undefined}
        />
      )}

      {showSkinShop && (
        <SkinShopModal
          selectedSkin={skinId}
          onSelectSkin={handleSelectSkin}
          onClose={() => setShowSkinShop(false)}
        />
      )}

      {screen !== 'PLAYING' && <OfflineIndicator />}
    </div>
  );
}
