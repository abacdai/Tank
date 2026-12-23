import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Gamepad2,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Smartphone,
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
  GameModeId,
  GameWorldState,
  LocalDiscoveryPeer,
  MatchConfig,
  MazeThemeSelection,
  NetworkInfoResponse,
  RoomSummary,
  ServerMessage,
  TankSkinId,
} from './shared/gameTypes.ts';
import {
  AVATAR_LIST,
  GAME_MODE_LABELS,
  MAZE_THEME_OPTIONS,
  TANK_SKINS,
} from './shared/gameTypes.ts';
import { createWorld } from './shared/tankEngine.ts';
import { HotspotLobby } from './components/HotspotLobby.tsx';
import {
  LocalMultiModal,
  type LocalMultiPlayerConfig,
} from './components/LocalMultiModal.tsx';
import { SoloBotModal } from './components/SoloBotModal.tsx';
import { PlayerAvatar } from './components/PlayerAvatar.tsx';
import { SkinShopModal } from './components/SkinShopModal.tsx';
import { TankCanvas, type NetCanvasStats } from './components/TankCanvas.tsx';
import { MrThankLogo } from './components/TankIcon.tsx';
import { TankSkinBadge } from './components/TankSkinBadge.tsx';
import { ThroneIntroOverlay } from './components/ThroneIntroOverlay.tsx';
import { TouchControls } from './components/TouchControls.tsx';
import { VictoryTributeModal } from './components/VictoryTributeModal.tsx';
import { WelcomeModal } from './components/WelcomeModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { SnapshotBuffer } from './net/snapshotBuffer.ts';
import { TankPredictor } from './net/prediction.ts';
import { NetImpairmentSimulator, getNetSimConfig } from './net/netSim.ts';
import { soundFx } from './utils/soundFx.ts';
import {
  enterGameFullscreen,
  exitGameFullscreen,
  useFullscreenState,
} from './utils/fullscreen.ts';

import { RoyaleDisplay } from './components/RoyaleDisplay.tsx';
import { RoyaleController } from './components/RoyaleController.tsx';

type ScreenMode = 'TITLE_MENU' | 'HOTSPOT_LOBBY' | 'PLAYING';
type PlayMode = 'solo' | 'duel2p' | 'lan';
type RoyaleRoute = 'none' | 'picker' | 'display' | 'controller';

const EMPTY_INPUT: ClientInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  joyX: 0,
  joyY: 0,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('TITLE_MENU');
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [royaleRoute, setRoyaleRoute] = useState<RoyaleRoute>('none');
  const [royaleJoinCode, setRoyaleJoinCode] = useState<string>('');
  const [soloBotCount, setSoloBotCount] = useState<number>(2);
  const [soloGameMode, setSoloGameMode] = useState<GameModeId>('classic');
  const [soloTargetScore, setSoloTargetScore] = useState<number>(5);
  const [showSoloBotModal, setShowSoloBotModal] = useState(false);
  const [selectedMapTheme, setSelectedMapTheme] = useState<MazeThemeSelection>('random');
  const [mapSelectorUnlocked, setMapSelectorUnlocked] = useState(false);
  const [showMapSelector, setShowMapSelector] = useState(false);
  const [isHoldingLogo, setIsHoldingLogo] = useState(false);
  const logoHoldTimerRef = useRef<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(() => soundFx.isMuted());
  const [touchMode, setTouchMode] = useState(true);
  const {
    isFullscreen,
    isSupported: fullscreenSupported,
    toggleFullscreen,
  } = useFullscreenState();
  const [showScoreHud, setShowScoreHud] = useState(false);
  const scoreHudTimerRef = useRef<number | null>(null);
  const [showThroneIntro, setShowThroneIntro] = useState(false);
  const lastShownThroneKeyRef = useRef<string>('');
  const prevRoundKeyRef = useRef<string>('');
  const prevScoreSigRef = useRef<string>('');

  const cancelLogoHold = useCallback(() => {
    if (logoHoldTimerRef.current !== null) {
      window.clearTimeout(logoHoldTimerRef.current);
      logoHoldTimerRef.current = null;
    }
    setIsHoldingLogo(false);
  }, []);

  const startLogoHold = useCallback(() => {
    if (logoHoldTimerRef.current !== null) {
      window.clearTimeout(logoHoldTimerRef.current);
    }
    setIsHoldingLogo(true);
    logoHoldTimerRef.current = window.setTimeout(() => {
      logoHoldTimerRef.current = null;
      setIsHoldingLogo(false);
      setMapSelectorUnlocked(true);
      setShowMapSelector(true);
      soundFx.playPickup('OVERDRIVE');
      try {
        navigator.vibrate?.(35);
      } catch {
        // ignore vibration unsupported
      }
    }, 650);
  }, []);

  useEffect(() => {
    return () => {
      if (logoHoldTimerRef.current !== null) {
        window.clearTimeout(logoHoldTimerRef.current);
      }
    };
  }, []);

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
  const [showLocalMultiModal, setShowLocalMultiModal] = useState(false);
  const [editingLocalPlayerIdx, setEditingLocalPlayerIdx] = useState<number | null>(null);
  const [localPlayerCount, setLocalPlayerCount] = useState<2 | 3 | 4>(2);
  const [localPlayers, setLocalPlayers] = useState<LocalMultiPlayerConfig[]>(() => [
    {
      id: 'p1',
      name: (() => {
        try {
          return localStorage.getItem('mr_thank_player_name') || 'Người chơi 1';
        } catch {
          return 'Người chơi 1';
        }
      })(),
      color: 'crimson',
      team: 'red',
      skinId: (() => {
        try {
          return (localStorage.getItem('mr_thank_skin_id') as TankSkinId) || 'classic';
        } catch {
          return 'classic';
        }
      })(),
    },
    { id: 'p2', name: 'Người chơi 2', color: 'cobalt', team: 'blue', skinId: 'golden_tank' },
    { id: 'p3', name: 'Người chơi 3', color: 'emerald', team: 'red', skinId: 'camo_tank' },
    { id: 'p4', name: 'Người chơi 4', color: 'amber', team: 'blue', skinId: 'f1' },
  ]);
  const [localMultiConfig, setLocalMultiConfig] = useState<MatchConfig>({
    targetScore: 5,
    powerUpsEnabled: true,
    friendlyFire: true,
    mazeScale: 'standard',
    gameMode: 'classic',
  });

  const handleUpdateLocalPlayer = useCallback(
    (idx: number, patch: Partial<LocalMultiPlayerConfig>) => {
      setLocalPlayers((prev) =>
        prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
      );
    },
    []
  );

  const handlePlayerNameChange = useCallback((name: string) => {
    setPlayerName(name);
    setLocalPlayers((prev) =>
      prev.map((p, i) => (i === 0 ? { ...p, name } : p))
    );
    try {
      localStorage.setItem('mr_thank_player_name', name);
    } catch {
      // Ignore storage failure
    }
  }, []);

  const handleCompleteOnboarding = useCallback((name: string, nextAvatar: AvatarId) => {
    setPlayerName(name);
    setAvatarId(nextAvatar);
    setLocalPlayers((prev) =>
      prev.map((p, i) => (i === 0 ? { ...p, name } : p))
    );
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
    setLocalPlayers((prev) =>
      prev.map((p, i) => (i === 0 ? { ...p, skinId: nextSkin } : p))
    );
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
  const keyInputP3Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const keyInputP4Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputRef = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputP2Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputP3Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });
  const touchInputP4Ref = useRef<ClientInputState>({ ...EMPTY_INPUT });

  // Throttled HUD mirror of world state
  const [hudWorld, setHudWorld] = useState<GameWorldState | null>(null);
  const lastLanHudSigRef = useRef<string>('');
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

  // Auto-lock hardware orientation to landscape, harden fullscreen against notification/chrome peeks when entering match
  useEffect(() => {
    const orientation = (window.screen as Screen & {
      orientation?: ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };
    })?.orientation;

    document.documentElement.classList.toggle('in-match-active', screen === 'PLAYING');

    if (screen === 'PLAYING') {
      const isCoarse = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
      if (isCoarse) {
        void enterGameFullscreen();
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
      void exitGameFullscreen();
    }

    return () => {
      document.documentElement.classList.remove('in-match-active');
    };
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
      {
        targetScore: 99,
        powerUpsEnabled: true,
        friendlyFire: true,
        mazeScale: 'standard',
        mapTheme: 'classic',
      },
      1
    );
    worldRef.current = attract;
    eventQueueRef.current = [];
  }, []);

  useEffect(() => {
    initAttractWorld();
    // Check URL query params for Royale (?royale_display=1 or ?royale=XXXX) or legacy LAN ?room=XXXX
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('royale_display') === '1') {
        setRoyaleRoute('display');
        return;
      }
      const royaleCode = params.get('royale');
      if (royaleCode) {
        setRoyaleJoinCode(royaleCode.trim().toUpperCase());
        setRoyaleRoute('controller');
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
    (botCount = soloBotCount, modeOverride = soloGameMode, scoreOverride = soloTargetScore) => {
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
      const isTeamMode = modeOverride === 'ctf' || modeOverride === 'tdm';
      const seeds = [
        {
          id: 'p1',
          name: playerName.trim() || 'Bạn',
          team: isTeamMode ? ('red' as const) : undefined,
          avatarId,
          skinId,
          isBot: false,
        },
        ...Array.from({ length: botCount }, (_, idx) => ({
          id: `bot_${idx + 1}`,
          name: `Bot ${idx + 1}`,
          team: isTeamMode ? ((idx % 2 === 1 ? 'red' : 'blue') as 'red' | 'blue') : undefined,
          skinId: botPool[(idx * 2 + Math.floor(Math.random() * 2)) % botPool.length],
          isBot: true,
          botDifficulty: (idx === 0 ? 'hard' : 'normal') as 'hard' | 'normal',
        })),
      ];
      const world = createWorld(
        seeds,
        {
          targetScore: scoreOverride,
          powerUpsEnabled: true,
          friendlyFire: true,
          mazeScale: botCount >= 3 ? 'large' : 'standard',
          gameMode: modeOverride,
          mapTheme: selectedMapTheme,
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
      setShowSoloBotModal(false);
      setPaused(false);
      lastShownThroneKeyRef.current = '';
      setShowThroneIntro(false);
      setScreen('PLAYING');
    },
    [soloBotCount, soloGameMode, soloTargetScore, selectedMapTheme, playerName, avatarId, skinId]
  );

  // Start 2-4 Player Same-Device Match
  const startLocalMultiMatch = useCallback(() => {
    const activePlayers = localPlayers.slice(0, localPlayerCount);
    const activeMode = localMultiConfig.gameMode ?? 'classic';
    const isTeamMode = activeMode === 'ctf' || activeMode === 'tdm';
    const seeds = activePlayers.map((p, idx) => ({
      id: p.id,
      name: p.name.trim() || `Người chơi ${idx + 1}`,
      color: p.color,
      team: isTeamMode ? p.team : undefined,
      avatarId: idx === 0 ? avatarId : undefined,
      skinId: p.skinId,
      isBot: false,
    }));
    const world = createWorld(
      seeds,
      {
        ...localMultiConfig,
        mapTheme: localMultiConfig.mapTheme ?? selectedMapTheme,
      },
      1
    );
    worldRef.current = world;
    eventQueueRef.current = [];
    localInputsRef.current = {};
    keyInputP1Ref.current = { ...EMPTY_INPUT };
    keyInputP2Ref.current = { ...EMPTY_INPUT };
    keyInputP3Ref.current = { ...EMPTY_INPUT };
    keyInputP4Ref.current = { ...EMPTY_INPUT };
    touchInputRef.current = { ...EMPTY_INPUT };
    touchInputP2Ref.current = { ...EMPTY_INPUT };
    touchInputP3Ref.current = { ...EMPTY_INPUT };
    touchInputP4Ref.current = { ...EMPTY_INPUT };
    setHudWorld(world);
    setPlayMode('duel2p');
    setShowLocalMultiModal(false);
    setEditingLocalPlayerIdx(null);
    setPaused(false);
    lastShownThroneKeyRef.current = '';
    setShowThroneIntro(false);
    setScreen('PLAYING');
  }, [localPlayers, localPlayerCount, localMultiConfig, selectedMapTheme, avatarId]);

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
      const merged: Record<string, ClientInputState> = { p1, p2 };
      if (localPlayerCount >= 3) {
        merged.p3 = {
          up: keyInputP3Ref.current.up || touchInputP3Ref.current.up,
          down: keyInputP3Ref.current.down || touchInputP3Ref.current.down,
          left: keyInputP3Ref.current.left || touchInputP3Ref.current.left,
          right: keyInputP3Ref.current.right || touchInputP3Ref.current.right,
          fire: keyInputP3Ref.current.fire || touchInputP3Ref.current.fire,
          joyX: touchInputP3Ref.current.joyX ?? 0,
          joyY: touchInputP3Ref.current.joyY ?? 0,
        };
      }
      if (localPlayerCount >= 4) {
        merged.p4 = {
          up: keyInputP4Ref.current.up || touchInputP4Ref.current.up,
          down: keyInputP4Ref.current.down || touchInputP4Ref.current.down,
          left: keyInputP4Ref.current.left || touchInputP4Ref.current.left,
          right: keyInputP4Ref.current.right || touchInputP4Ref.current.right,
          fire: keyInputP4Ref.current.fire || touchInputP4Ref.current.fire,
          joyX: touchInputP4Ref.current.joyX ?? 0,
          joyY: touchInputP4Ref.current.joyY ?? 0,
        };
      }
      localInputsRef.current = merged;
    } else if (playMode === 'lan') {
      p1.up = p1.up || keyInputP2Ref.current.up;
      p1.down = p1.down || keyInputP2Ref.current.down;
      p1.left = p1.left || keyInputP2Ref.current.left;
      p1.right = p1.right || keyInputP2Ref.current.right;
      p1.fire = p1.fire || keyInputP2Ref.current.fire;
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
  }, [playMode, localPlayerCount, sendWs]);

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
          !showLocalMultiModal &&
          !showSoloBotModal &&
          royaleRoute === 'none' &&
          editingLocalPlayerIdx === null &&
          (e.code === 'Enter' || e.code === 'Space')
        ) {
          e.preventDefault();
          startSoloMatch();
          return;
        }
      }

      if (screen !== 'PLAYING' || paused) return;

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
      const setP3 = (key: BooleanInputKey) => {
        if (keyInputP3Ref.current[key] !== isDown) {
          keyInputP3Ref.current[key] = isDown;
          changed = true;
        }
      };
      const setP4 = (key: BooleanInputKey) => {
        if (keyInputP4Ref.current[key] !== isDown) {
          keyInputP4Ref.current[key] = isDown;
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
        case 'KeyI':
          setP3('up');
          break;
        case 'KeyK':
          setP3('down');
          break;
        case 'KeyJ':
          setP3('left');
          break;
        case 'KeyL':
          setP3('right');
          break;
        case 'KeyO':
        case 'KeyU':
          setP3('fire');
          break;
        case 'KeyT':
          setP4('up');
          break;
        case 'KeyG':
          setP4('down');
          break;
        case 'KeyF':
          setP4('left');
          break;
        case 'KeyH':
          setP4('right');
          break;
        case 'KeyY':
        case 'KeyR':
          setP4('fire');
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
      keyInputP3Ref.current = { ...EMPTY_INPUT };
      keyInputP4Ref.current = { ...EMPTY_INPUT };
      touchInputRef.current = { ...EMPTY_INPUT };
      touchInputP2Ref.current = { ...EMPTY_INPUT };
      touchInputP3Ref.current = { ...EMPTY_INPUT };
      touchInputP4Ref.current = { ...EMPTY_INPUT };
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
  }, [
    screen,
    paused,
    showWelcome,
    showSkinShop,
    showLocalMultiModal,
    showSoloBotModal,
    royaleRoute,
    editingLocalPlayerIdx,
    startSoloMatch,
    syncMergedInputs,
  ]);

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

  const handleTouchP3InputChange = useCallback(
    (next: ClientInputState) => {
      touchInputP3Ref.current = next;
      syncMergedInputs();
    },
    [syncMergedInputs]
  );

  const handleTouchP4InputChange = useCallback(
    (next: ClientInputState) => {
      touchInputP4Ref.current = next;
      syncMergedInputs();
    },
    [syncMergedInputs]
  );

  const returnToTitle = useCallback(() => {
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
    lastShownThroneKeyRef.current = '';
    setShowThroneIntro(false);
    initAttractWorld();
    setScreen('TITLE_MENU');
  }, [playMode, sendWs, initAttractWorld]);

  const returnToLobby = useCallback(() => {
    lastShownThroneKeyRef.current = '';
    setShowThroneIntro(false);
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

  const predict = playMode === 'lan';
  const focusTankId = playMode === 'lan' ? myPlayerId : playMode === 'solo' ? 'p1' : null;

  const activeSkinMeta = TANK_SKINS.find((s) => s.id === skinId) ?? TANK_SKINS[0];
  const isLocalMultiTouch = playMode === 'duel2p' && localPlayerCount >= 2 && touchMode;
  const isCompactTopBar = isLocalMultiTouch;

  // Trigger explosive Throne ("CÂN HẾT") intro animation once per Throne round
  useEffect(() => {
    if (screen !== 'PLAYING' || !hudWorld || hudWorld.phase !== 'PLAYING') {
      if (showThroneIntro) {
        setShowThroneIntro(false);
      }
      return;
    }
    if (hudWorld.maze.theme !== 'throne') {
      if (showThroneIntro) {
        setShowThroneIntro(false);
      }
      return;
    }
    const key = `${hudWorld.roundNumber}_${hudWorld.throneTankId ?? 'king'}_${playMode}`;
    if (lastShownThroneKeyRef.current !== key) {
      lastShownThroneKeyRef.current = key;
      setShowThroneIntro(true);
    }
  }, [screen, hudWorld, playMode, showThroneIntro]);

  // Auto-hide minimal scoreboard: only show briefly at round start, when someone scores, and during ROUND_END
  useEffect(() => {
    const clearTimer = () => {
      if (scoreHudTimerRef.current !== null) {
        window.clearTimeout(scoreHudTimerRef.current);
        scoreHudTimerRef.current = null;
      }
    };

    if (screen !== 'PLAYING' || !hudWorld) {
      clearTimer();
      prevRoundKeyRef.current = '';
      prevScoreSigRef.current = '';
      setShowScoreHud(false);
      return;
    }

    const roundKey = `${playMode}:${hudWorld.roundNumber}`;
    const scoreSig = hudWorld.teamScores
      ? `T:${hudWorld.teamScores.red}:${hudWorld.teamScores.blue}`
      : hudWorld.tanks.map((t) => `${t.id}:${t.score}`).join(',');

    const flashScoreboard = () => {
      clearTimer();
      setShowScoreHud(true);
      scoreHudTimerRef.current = window.setTimeout(() => {
        scoreHudTimerRef.current = null;
        setShowScoreHud(false);
      }, 3000);
    };

    if (hudWorld.phase === 'ROUND_END') {
      clearTimer();
      setShowScoreHud(true);
      prevRoundKeyRef.current = roundKey;
      prevScoreSigRef.current = scoreSig;
      return;
    }

    if (hudWorld.phase === 'MATCH_END') {
      clearTimer();
      setShowScoreHud(false);
      return;
    }

    if (prevRoundKeyRef.current !== roundKey || prevScoreSigRef.current !== scoreSig) {
      prevRoundKeyRef.current = roundKey;
      prevScoreSigRef.current = scoreSig;
      flashScoreboard();
    }
  }, [screen, playMode, hudWorld]);

  useEffect(() => {
    return () => {
      if (scoreHudTimerRef.current !== null) {
        window.clearTimeout(scoreHudTimerRef.current);
      }
    };
  }, []);

  const scoreboardVisible = showScoreHud || hudWorld?.phase === 'ROUND_END';

  const scorePillsContent = hudWorld?.teamScores ? (
    <div className="flex items-center gap-2 rounded-full border border-[#1C2026]/15 bg-[#FAF8F4]/95 px-3 py-1.5 shadow-md backdrop-blur-[2px]">
      <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-[#D93829] sm:text-base">
        <span className="h-2.5 w-2.5 rounded-full bg-[#D93829]" />
        {hudWorld.teamScores.red}
      </span>
      <span className="text-xs font-bold text-[#9CA3AF]">—</span>
      <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-[#2563EB] sm:text-base">
        {hudWorld.teamScores.blue}
        <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
      </span>
    </div>
  ) : (
    hudWorld?.tanks.map((tank) => (
      <div
        key={tank.id}
        className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 shadow-md backdrop-blur-[2px] transition-opacity ${
          tank.alive
            ? 'border-[#1C2026]/15 bg-[#FAF8F4]/95'
            : 'border-[#1C2026]/10 bg-[#FAF8F4]/75 opacity-60'
        }`}
      >
        <TankSkinBadge skinId={tank.skinId ?? 'classic'} color={tank.color} size={32} />
        <span className="font-mono-tabular pr-0.5 text-sm font-bold text-[#1C2026] sm:text-base">
          {tank.score}
        </span>
      </div>
    ))
  );

  if (royaleRoute === 'display') {
    return <RoyaleDisplay onExit={() => setRoyaleRoute('none')} />;
  }

  if (royaleRoute === 'controller') {
    return (
      <RoyaleController
        initialRoomCode={royaleJoinCode}
        playerName={playerName}
        avatarId={avatarId}
        skinId={skinId}
        onExit={() => {
          setRoyaleJoinCode('');
          setRoyaleRoute('none');
        }}
      />
    );
  }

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
              <div className="pt-8 sm:pt-12">
                <h1 className="font-display select-none text-[38px] font-bold leading-none tracking-[0.05em] text-[#1C2026] sm:text-[54px]">
                  <span className="relative inline-block">
                    <button
                      type="button"
                      onPointerDown={startLogoHold}
                      onPointerUp={cancelLogoHold}
                      onPointerLeave={cancelLogoHold}
                      onPointerCancel={cancelLogoHold}
                      onContextMenu={(e) => e.preventDefault()}
                      aria-label="Mr Thank"
                      className={`absolute -top-[0.62em] -left-[0.16em] z-10 origin-bottom cursor-pointer touch-none select-none transition-transform duration-150 focus:outline-none ${
                        isHoldingLogo
                          ? '-rotate-[14deg] scale-95'
                          : '-rotate-[20deg] scale-100'
                      }`}
                    >
                      <MrThankLogo className="h-[0.96em] w-auto max-w-none drop-shadow-[0_4px_3px_rgba(28,32,38,0.28)]" />
                    </button>
                    M
                  </span>
                  R THANK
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

              <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setScreen('HOTSPOT_LOBBY')}
                  className="flex h-13 items-center justify-between gap-3 rounded-xl bg-[#D93829] px-5 text-left text-white shadow-sm transition-colors hover:bg-[#B91C1C] sm:h-14"
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Wifi className="h-5 w-5 shrink-0" />
                    <span className="font-display text-base font-bold">
                      Online / Local
                    </span>
                  </span>
                  <span className="text-xs font-medium text-white/80 whitespace-nowrap">
                    Wi-Fi
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setRoyaleRoute('picker')}
                  className="flex h-13 items-center justify-between gap-3 rounded-xl bg-[#1C2026] px-5 text-left text-white shadow-sm transition-colors hover:bg-[#353941] sm:h-14"
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Monitor className="h-5 w-5 shrink-0" />
                    <span className="font-display text-base font-bold">
                      Royale
                    </span>
                  </span>
                  <span className="text-xs font-medium text-white/75 whitespace-nowrap">
                    TV · Điện thoại
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSoloBotModal(true)}
                  className="flex h-13 items-center justify-between gap-3 rounded-xl bg-[#FAF8F4] px-5 text-left text-[#1C2026] shadow-sm transition-colors hover:bg-white sm:h-14"
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Bot className="h-5 w-5 shrink-0 text-[#2563EB]" />
                    <span className="font-display text-base font-bold">
                      Đấu Với Bot
                    </span>
                  </span>
                  <span className="font-mono-tabular text-xs font-medium text-[#6B7280] whitespace-nowrap">
                    {soloBotCount} bot
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLocalMultiModal(true)}
                  className="flex h-13 items-center justify-between gap-3 rounded-xl bg-[#FAF8F4] px-5 text-left text-[#1C2026] shadow-sm transition-colors hover:bg-white sm:h-14"
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Users className="h-5 w-5 shrink-0 text-[#059669]" />
                    <span className="font-display text-base font-bold">
                      Chơi Nhiều Người
                    </span>
                  </span>
                  <span className="font-mono-tabular text-xs font-medium text-[#6B7280] whitespace-nowrap">
                    2–4 người
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSkinShop(true)}
                  className="flex h-12 items-center justify-between gap-3 rounded-xl bg-[#FAF8F4]/90 px-5 text-left text-[#1C2026] shadow-sm transition-colors hover:bg-white"
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Palette className="h-5 w-5 shrink-0 text-[#D97706]" />
                    <span className="font-display text-sm font-bold sm:text-base">
                      Cửa Hàng Skin
                    </span>
                  </span>
                  <span className="max-w-[140px] truncate text-xs font-medium text-[#6B7280]">
                    {activeSkinMeta.name}
                  </span>
                </button>
              </div>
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
          allowMapSelection={mapSelectorUnlocked}
          defaultMapTheme={selectedMapTheme}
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
              mode={playMode === 'lan' ? 'remote' : 'local'}
              worldRef={worldRef}
              eventQueueRef={eventQueueRef}
              localInputsRef={localInputsRef}
              paused={paused || (playMode !== 'lan' && showThroneIntro)}
              onLocalWorldSync={setHudWorld}
              focusTankId={focusTankId}
              snapshotBufferRef={predict ? snapshotBufferRef : undefined}
              predictorRef={predict ? predictorRef : undefined}
              currentSeqRef={predict ? seqRef : undefined}
              netDebugStatsRef={playMode === 'lan' ? netDebugStatsRef : undefined}
              touchPlayerCount={touchMode && playMode === 'duel2p' ? localPlayerCount : 0}
            />
          </div>

          {isCompactTopBar ? (
            <>
              <div className="pointer-events-auto absolute left-1/2 top-2 z-40 flex -translate-x-1/2 items-center gap-1.5">
                {fullscreenSupported && (
                  <button
                    type="button"
                    onClick={() => void toggleFullscreen()}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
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
                  onClick={() => setPaused((p) => !p)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
                  aria-label="Tạm dừng"
                  title="Tạm dừng (Esc)"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>

              <div
                className={`pointer-events-none absolute left-1/2 top-13 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 transition-all duration-300 ${
                  scoreboardVisible
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-2 opacity-0'
                }`}
              >
                {scorePillsContent}
              </div>
            </>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-2.5 pt-1.5 sm:gap-4 sm:px-6 sm:pt-3">
              <div
                className={`flex flex-wrap items-center gap-1.5 transition-all duration-300 sm:gap-2 ${
                  scoreboardVisible
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-2 opacity-0'
                }`}
              >
                {scorePillsContent}
              </div>

              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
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
                {fullscreenSupported && (
                  <button
                    type="button"
                    onClick={() => void toggleFullscreen()}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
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
                  onClick={() => setPaused((p) => !p)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4]/95 text-[#1C2026] shadow-sm transition-colors hover:bg-white"
                  aria-label="Tạm dừng"
                  title="Tạm dừng (Esc)"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {touchMode && !paused && !showThroneIntro && hudWorld?.phase !== 'MATCH_END' && (
            <TouchControls
              onInputChange={handleTouchInputChange}
              onP2InputChange={handleTouchP2InputChange}
              onP3InputChange={handleTouchP3InputChange}
              onP4InputChange={handleTouchP4InputChange}
              playerCount={playMode === 'duel2p' ? localPlayerCount : 1}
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
              <div className="rounded-2xl bg-[#FAF8F4]/95 px-6 py-2.5 shadow-lg backdrop-blur-xs">
                <p className="font-display text-base font-bold text-[#1C2026]">
                  {hudWorld.roundWinnerName
                    ? `${hudWorld.roundWinnerName} thắng hiệp ${hudWorld.roundNumber}!`
                    : `Hiệp ${hudWorld.roundNumber} hòa!`}
                </p>
              </div>
            </div>
          )}

          {paused && hudWorld?.phase !== 'MATCH_END' && (
            <div
              className="absolute inset-0 z-40 flex items-center justify-center bg-[#1C2026]/55 p-4 backdrop-blur-[2px]"
              onClick={() => setPaused(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] p-6 shadow-2xl"
              >
                <h2 className="font-display text-2xl font-bold text-[#1C2026]">Tạm dừng</h2>

                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Tiếp tục</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMuted(soundFx.toggleMute())}
                      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                        !muted
                          ? 'bg-white text-[#1C2026] shadow-sm'
                          : 'bg-[#F0ECE2] text-[#6B7280]'
                      }`}
                    >
                      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      <span>{muted ? 'Âm thanh tắt' : 'Âm thanh bật'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTouchMode((t) => !t)}
                      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                        touchMode
                          ? 'bg-white text-[#1C2026] shadow-sm'
                          : 'bg-[#F0ECE2] text-[#6B7280]'
                      }`}
                    >
                      <Gamepad2 className="h-4 w-4" />
                      <span>{touchMode ? 'Cảm ứng bật' : 'Cảm ứng tắt'}</span>
                    </button>
                  </div>

                  {fullscreenSupported && (
                    <button
                      type="button"
                      onClick={() => void toggleFullscreen()}
                      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
                        isFullscreen
                          ? 'bg-[#1C2026] text-white shadow-sm hover:bg-[#2C323B]'
                          : 'bg-white text-[#1C2026] shadow-sm hover:bg-[#F3EFE6]'
                      }`}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-4 w-4" />
                      ) : (
                        <Maximize2 className="h-4 w-4" />
                      )}
                      <span>{isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}</span>
                    </button>
                  )}

                  {playMode !== 'lan' && (
                    <button
                      type="button"
                      onClick={() =>
                        playMode === 'duel2p' ? startLocalMultiMatch() : startSoloMatch(soloBotCount)
                      }
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#F3EFE6]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Chơi lại từ đầu</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={returnToLobby}
                    className="h-11 w-full rounded-xl text-sm font-semibold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
                  >
                    {playMode === 'lan' ? 'Rời phòng về sảnh' : 'Về màn hình chính'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {hudWorld?.phase === 'MATCH_END' && (
            <VictoryTributeModal
              world={hudWorld}
              isLocalMulti={playMode === 'duel2p'}
              localTankId={focusTankId}
              showTouchControls={touchMode}
              canRematch={playMode === 'lan' ? isLanHost : true}
              rematchLabel={playMode === 'lan' ? 'Tái Đấu (Chủ Phòng)' : 'Chơi Lại'}
              waitingText="Đang chờ chủ phòng bắt đầu trận mới..."
              backLabel={
                playMode === 'lan' ? 'Rời Phòng về Sảnh Local' : 'Về Màn Hình Chính'
              }
              onRematch={() => {
                if (playMode === 'lan') {
                  sendWs({ type: 'room:rematch' });
                } else if (playMode === 'duel2p') {
                  startLocalMultiMatch();
                } else {
                  startSoloMatch(soloBotCount);
                }
              }}
              onBack={returnToLobby}
            />
          )}

          {showThroneIntro &&
            hudWorld?.maze.theme === 'throne' &&
            hudWorld.phase === 'PLAYING' && (
              <ThroneIntroOverlay
                world={hudWorld}
                onDone={() => setShowThroneIntro(false)}
              />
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

      {showSoloBotModal && (
        <SoloBotModal
          playerName={playerName}
          playerSkinId={skinId}
          botCount={soloBotCount}
          onBotCountChange={setSoloBotCount}
          gameMode={soloGameMode}
          onGameModeChange={setSoloGameMode}
          targetScore={soloTargetScore}
          onTargetScoreChange={setSoloTargetScore}
          mapTheme={selectedMapTheme}
          onMapThemeChange={setSelectedMapTheme}
          allowMapSelection={mapSelectorUnlocked}
          onStart={() => startSoloMatch(soloBotCount, soloGameMode, soloTargetScore)}
          onClose={() => setShowSoloBotModal(false)}
        />
      )}

      {showLocalMultiModal && (
        <LocalMultiModal
          playerCount={localPlayerCount}
          onPlayerCountChange={setLocalPlayerCount}
          players={localPlayers}
          onUpdatePlayer={handleUpdateLocalPlayer}
          onOpenSkinPicker={(idx) => setEditingLocalPlayerIdx(idx)}
          config={localMultiConfig}
          onConfigChange={setLocalMultiConfig}
          allowMapSelection={mapSelectorUnlocked}
          onStart={startLocalMultiMatch}
          onClose={() => {
            setShowLocalMultiModal(false);
            setEditingLocalPlayerIdx(null);
          }}
        />
      )}

      {(showSkinShop || editingLocalPlayerIdx !== null) && (
        <SkinShopModal
          selectedSkin={
            editingLocalPlayerIdx !== null
              ? localPlayers[editingLocalPlayerIdx]?.skinId ?? skinId
              : skinId
          }
          onSelectSkin={(nextSkin) => {
            if (editingLocalPlayerIdx !== null) {
              handleUpdateLocalPlayer(editingLocalPlayerIdx, { skinId: nextSkin });
            } else {
              handleSelectSkin(nextSkin);
            }
          }}
          onClose={() => {
            if (editingLocalPlayerIdx !== null) {
              setEditingLocalPlayerIdx(null);
            } else {
              setShowSkinShop(false);
            }
          }}
        />
      )}

      {showMapSelector && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setShowMapSelector(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-xl font-bold text-[#1C2026]">
              Tùy chọn bản đồ
            </h2>
            <p className="mt-1 text-xs font-medium text-[#6B7280]">
              Đã mở khóa cho mọi chế độ chơi.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {MAZE_THEME_OPTIONS.map((opt) => {
                const active = selectedMapTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedMapTheme(opt.id)}
                    className={`rounded-xl px-3 py-3 text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#1C2026] text-white shadow-sm'
                        : 'bg-white text-[#1C2026] shadow-sm hover:bg-[#F3EFE6]'
                    } ${opt.id === 'random' ? 'col-span-2 text-center' : 'text-left'}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedMapTheme('random');
                  setMapSelectorUnlocked(false);
                  setShowMapSelector(false);
                }}
                className="h-11 flex-1 rounded-xl text-xs font-bold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
              >
                Khóa lại
              </button>
              <button
                type="button"
                onClick={() => setShowMapSelector(false)}
                className="h-11 flex-1 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
              >
                Xong
              </button>
            </div>
          </div>
        </div>
      )}

      {royaleRoute === 'picker' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setRoyaleRoute('none')}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-xl font-bold text-[#1C2026]">
              Royale
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRoyaleRoute('display')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#1C2026] px-4 py-7 text-center text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Monitor className="h-9 w-9" />
                <span className="font-display text-sm font-bold whitespace-nowrap sm:text-base">
                  TV / Laptop
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoyaleJoinCode('');
                  setRoyaleRoute('controller');
                }}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white px-4 py-7 text-center text-[#1C2026] shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#F3EFE6] active:scale-[0.98]"
              >
                <Smartphone className="h-9 w-9 text-[#D93829]" />
                <span className="font-display text-sm font-bold whitespace-nowrap sm:text-base">
                  Điện thoại
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setRoyaleRoute('none')}
              className="mt-4 h-11 w-full rounded-xl text-sm font-semibold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {screen !== 'PLAYING' && <OfflineIndicator />}
    </div>
  );
}
