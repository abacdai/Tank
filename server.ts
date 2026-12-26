import { randomBytes, timingSafeEqual } from 'node:crypto';
import dgram from 'node:dgram';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AvatarId,
  ClientInputState,
  ClientMessage,
  ConnectionRole,
  GameEvent,
  GameModeId,
  GameWorldState,
  LocalDiscoveryPeer,
  MatchConfig,
  NetworkInfoResponse,
  NetworkInterfaceInfo,
  RoomPlayerInfo,
  RoomSummary,
  RoyaleDimension,
  ServerMessage,
  TankSkinId,
  TeamId,
} from './src/shared/gameTypes.ts';
import { TANK_COLOR_ORDER, TANK_SKINS } from './src/shared/gameTypes.ts';
import { createWorld, stepWorld } from './src/shared/tankEngine.ts';
import type { PlayerSeed } from './src/shared/tankEngine.ts';

const preview = process.env.TANK_PREVIEW === '1';
if (preview) process.once('disconnect', () => process.exit(0));
const PORT = Number(process.env.PORT) || 3000;
// `npm start` chạy `node server.ts --prod` (chạy được cả trên Windows, không cần đặt biến môi trường).
// Render tự đặt NODE_ENV=production nên cũng nhận ra chế độ production.
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
const UDP_DISCOVERY_PORT = 41234;
const INSTANCE_ID = `mt_${Math.random().toString(36).slice(2, 10)}`;

export const FIXED_SIM_DT = 1 / 60;
export const MAX_SIM_STEPS_PER_TICK = 5;
export const SNAPSHOT_HZ = 50;
const SNAPSHOT_INTERVAL_SEC = 1 / SNAPSHOT_HZ;

export const ROYALE_MAX_PLAYERS = 10;
export const ROYALE_3D_MAX_PLAYERS = 4;
export const ROYALE_PLAYER_DISCONNECT_TIMEOUT_MS =
  Number(process.env.ROYALE_PLAYER_TIMEOUT_MS) > 0
    ? Number(process.env.ROYALE_PLAYER_TIMEOUT_MS)
    : 10 * 60 * 1000;
export const ROYALE_EMPTY_DISPLAY_TIMEOUT_MS =
  Number(process.env.ROYALE_EMPTY_TIMEOUT_MS) > 0
    ? Number(process.env.ROYALE_EMPTY_TIMEOUT_MS)
    : 5 * 60 * 1000;

// 256-bit cryptographically secure reconnect token (ported from removed src/p2p/rooms.ts pattern)
function generateSecureToken(): string {
  return randomBytes(32).toString('hex');
}

function safeTokenEquals(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function serializeWorldForSnapshot(
  world: GameWorldState,
  includeMaze: boolean
): Omit<GameWorldState, 'maze'> & { maze?: GameWorldState['maze'] } {
  return {
    tick: world.tick,
    phase: world.phase,
    phaseTimer: round2(world.phaseTimer),
    roundNumber: world.roundNumber,
    gameMode: world.gameMode,
    config: world.config,
    maze: includeMaze ? world.maze : undefined,
    tanks: world.tanks.map((t) => ({
      ...t,
      x: round2(t.x),
      y: round2(t.y),
      angle: round4(t.angle),
      vx: round2(t.vx),
      vy: round2(t.vy),
      cooldown: round2(t.cooldown),
      recoil: round2(t.recoil),
      invulnerableTimer: round2(t.invulnerableTimer),
      respawnTimer: t.respawnTimer !== undefined ? round2(t.respawnTimer) : undefined,
      speedTimer: t.speedTimer ? round2(t.speedTimer) : undefined,
      ...(t.z !== undefined ? { z: round2(t.z) } : {}),
      ...(t.cameraYaw !== undefined ? { cameraYaw: round4(t.cameraYaw) } : {}),
      ...(t.cameraPitch !== undefined ? { cameraPitch: round4(t.cameraPitch) } : {}),
    })),
    bullets: world.bullets.map((b) => ({
      ...b,
      x: round2(b.x),
      y: round2(b.y),
      vx: round2(b.vx),
      vy: round2(b.vy),
      ttl: round2(b.ttl),
      selfGrace: round2(b.selfGrace),
      ...(b.z !== undefined ? { z: round2(b.z) } : {}),
      ...(b.vz !== undefined ? { vz: round2(b.vz) } : {}),
    })),
    powerUps: world.powerUps.map((p) => ({
      ...p,
      x: round2(p.x),
      y: round2(p.y),
      bobPhase: round2(p.bobPhase),
    })),
    powerUpSpawnTimer: round2(world.powerUpSpawnTimer),
    teamScores: world.teamScores,
    controlZone: world.controlZone
      ? {
          ...world.controlZone,
          progress: round4(world.controlZone.progress),
          tickAccumulator: round2(world.controlZone.tickAccumulator),
        }
      : undefined,
    flags: world.flags
      ? world.flags.map((f) => ({
          ...f,
          x: round2(f.x),
          y: round2(f.y),
          returnTimer: round2(f.returnTimer),
        }))
      : undefined,
    roundWinnerId: world.roundWinnerId,
    roundWinnerName: world.roundWinnerName,
    matchWinnerId: world.matchWinnerId,
    matchWinnerName: world.matchWinnerName,
  };
}

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomId: string | null;
  subscribedLobby: boolean;
  royaleRole?: ConnectionRole;
  royalePlayerId?: string | null;
}

interface ServerRoom {
  id: string;
  code: string;
  name: string;
  hostClientId: string;
  config: MatchConfig;
  players: Array<RoomPlayerInfo & { clientId: string | null }>;
  inputs: Record<string, ClientInputState>;
  pendingFire: Record<string, boolean>;
  pendingAim?: Record<string, { dx: number; dy: number }>;
  pendingSeq: Record<string, number>;
  lastProcessedSeq: Record<string, number>;
  world: GameWorldState;
  lastStepAt: number;
  simAccumulator: number;
  snapshotAccumulator: number;
  pendingEvents: GameEvent[];
  lastSentRound: number;
  // Royale extensions (unused on legacy /ws rooms)
  isRoyale?: boolean;
  royaleMode?: RoyaleDimension;
  displayClientId?: string | null;
  displayToken?: string | null;
  displayConnected?: boolean;
  lockedDisplayIds?: Set<string>;
  playerTokens?: Map<string, string>;
  disconnectedTimers?: Map<string, NodeJS.Timeout>;
  emptyDisplayTimer?: NodeJS.Timeout | null;
  royaleDisplayClosesAt?: number | null;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, ServerRoom>();
const discoveredPeers = new Map<string, LocalDiscoveryPeer>();

function getLocalNetworkInterfaces(): { urls: NetworkInterfaceInfo[]; broadcasts: string[] } {
  const ifaces = os.networkInterfaces();
  const urls: NetworkInterfaceInfo[] = [];
  const broadcasts = new Set<string>(['255.255.255.255']);

  for (const [name, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      const addr = entry.address;
      if (addr.startsWith('169.254.')) continue;
      const isHotspotLikely =
        addr.startsWith('192.168.43.') ||
        addr.startsWith('172.20.10.') ||
        addr.startsWith('192.168.137.') ||
        addr.startsWith('192.168.') ||
        addr.startsWith('10.');

      urls.push({
        name,
        address: addr,
        url: `http://${addr}:${PORT}`,
        isHotspotLikely,
      });

      if (entry.netmask) {
        const ipParts = addr.split('.').map(Number);
        const maskParts = entry.netmask.split('.').map(Number);
        if (ipParts.length === 4 && maskParts.length === 4) {
          const bcast = ipParts.map((p, idx) => (p | (~maskParts[idx] & 255))).join('.');
          broadcasts.add(bcast);
        }
      }
    }
  }

  urls.sort((a, b) => Number(b.isHotspotLikely) - Number(a.isHotspotLikely));
  return { urls, broadcasts: Array.from(broadcasts) };
}

const VALID_AVATARS: AvatarId[] = ['commander', 'racer', 'cyber', 'santa', 'cat', 'viking'];
const VALID_SKIN_SET = new Set<TankSkinId>(TANK_SKINS.map((s) => s.id));

function sanitizeAvatar(val: unknown): AvatarId {
  return VALID_AVATARS.includes(val as AvatarId) ? (val as AvatarId) : 'commander';
}

function sanitizeSkin(val: unknown): TankSkinId {
  return VALID_SKIN_SET.has(val as TankSkinId) ? (val as TankSkinId) : 'classic';
}

const VALID_GAME_MODES: GameModeId[] = ['classic', 'control', 'ctf', 'tdm'];

function sanitizeGameMode(val: unknown): GameModeId {
  return VALID_GAME_MODES.includes(val as GameModeId) ? (val as GameModeId) : 'classic';
}

function pickBalancedTeam(players: Array<{ team?: TeamId }>): TeamId {
  let red = 0;
  let blue = 0;
  for (const p of players) {
    if (p.team === 'blue') blue += 1;
    else red += 1;
  }
  return red <= blue ? 'red' : 'blue';
}

function toRoomSummary(room: ServerRoom): RoomSummary {
  const host = room.players.find((p) => p.isHost && p.role !== 'display') ?? room.players[0];
  return {
    id: room.id,
    code: room.code,
    name: room.name,
    hostName: host ? host.name : room.isRoyale ? 'Chưa có chủ phòng' : 'Host',
    gameMode: room.config.gameMode ?? 'classic',
    playerCount: room.players.length,
    maxPlayers: room.isRoyale
      ? room.royaleMode === '3d'
        ? ROYALE_3D_MAX_PLAYERS
        : ROYALE_MAX_PLAYERS
      : 0,
    phase: room.world.phase,
    targetScore: room.config.targetScore,
    mazeScale: room.config.mazeScale,
    mapTheme: room.config.mapTheme ?? 'random',
    isRoyale: room.isRoyale ? true : undefined,
    mode: room.isRoyale ? room.royaleMode ?? '2d' : undefined,
    displayConnected: room.isRoyale ? Boolean(room.displayConnected && room.displayClientId) : undefined,
    royaleDisplayClosesAt: room.isRoyale ? room.royaleDisplayClosesAt ?? null : undefined,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team,
      avatarId: p.avatarId,
      skinId: p.skinId,
      role: 'player',
      isHost: p.isHost,
      isBot: p.isBot,
      connected: p.connected,
    })),
  };
}

function getAllLocalRoomSummaries(): RoomSummary[] {
  return Array.from(rooms.values())
    .filter((r) => !r.isRoyale)
    .map(toRoomSummary);
}

function getExternalPeersList(): LocalDiscoveryPeer[] {
  const now = Date.now();
  for (const [id, peer] of discoveredPeers.entries()) {
    if (now - peer.lastSeen > 6500) {
      discoveredPeers.delete(id);
    }
  }
  return Array.from(discoveredPeers.values());
}

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastLobbyList(): void {
  const msg: ServerMessage = {
    type: 'rooms:list',
    rooms: getAllLocalRoomSummaries(),
    peers: getExternalPeersList(),
  };
  for (const client of clients.values()) {
    if (client.subscribedLobby && client.roomId === null) {
      sendJson(client.ws, msg);
    }
  }
}

function broadcastToRoomConnections(room: ServerRoom, msg: ServerMessage): void {
  const payload = JSON.stringify(msg);
  for (const p of room.players) {
    if (p.clientId) {
      const c = clients.get(p.clientId);
      if (c && c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }
  if (room.isRoyale && room.displayClientId) {
    const dc = clients.get(room.displayClientId);
    if (dc && dc.ws.readyState === WebSocket.OPEN) {
      dc.ws.send(payload);
    }
  }
}

function broadcastRoomUpdate(room: ServerRoom): void {
  broadcastToRoomConnections(room, { type: 'room:updated', room: toRoomSummary(room) });
}

function clearEmptyDisplayTimer(room: ServerRoom): void {
  if (room.emptyDisplayTimer) {
    clearTimeout(room.emptyDisplayTimer);
    room.emptyDisplayTimer = null;
  }
  room.royaleDisplayClosesAt = null;
}

function destroyRoyaleRoom(room: ServerRoom, reason: string): void {
  clearEmptyDisplayTimer(room);
  if (room.disconnectedTimers) {
    for (const t of room.disconnectedTimers.values()) clearTimeout(t);
    room.disconnectedTimers.clear();
  }
  const msg: ServerMessage = { type: 'royale:room_closed', message: reason };
  broadcastToRoomConnections(room, msg);
  for (const p of room.players) {
    if (p.clientId) {
      const c = clients.get(p.clientId);
      if (c) {
        c.roomId = null;
        c.royaleRole = undefined;
        c.royalePlayerId = null;
      }
    }
  }
  if (room.displayClientId) {
    const dc = clients.get(room.displayClientId);
    if (dc) {
      dc.roomId = null;
      dc.royaleRole = undefined;
      dc.royalePlayerId = null;
    }
  }
  rooms.delete(room.id);
}

function refreshEmptyDisplayTimer(room: ServerRoom): void {
  if (!room.isRoyale) return;
  const connectedHumans = room.players.filter((p) => !p.isBot && p.connected).length;
  const hasDisconnectedPending = (room.disconnectedTimers?.size ?? 0) > 0;
  if (connectedHumans === 0 && room.displayConnected && room.displayClientId) {
    if (!room.emptyDisplayTimer) {
      room.royaleDisplayClosesAt = Date.now() + ROYALE_EMPTY_DISPLAY_TIMEOUT_MS;
      room.emptyDisplayTimer = setTimeout(() => {
        if (!rooms.has(room.id)) return;
        destroyRoyaleRoom(room, 'Phòng đã đóng vì không còn người chơi trong 5 phút.');
      }, ROYALE_EMPTY_DISPLAY_TIMEOUT_MS);
      room.emptyDisplayTimer.unref?.();
    }
  } else if (connectedHumans > 0) {
    clearEmptyDisplayTimer(room);
  } else if (!room.displayConnected && !hasDisconnectedPending) {
    destroyRoyaleRoom(room, 'Phòng Royale đã đóng.');
  }
}

function migrateRoyaleHost(room: ServerRoom): void {
  // Never assign host to a display connection or disconnected/bot member.
  const candidates = room.players.filter((p) => !p.isBot && p.connected && p.clientId && p.role !== 'display');
  for (const p of room.players) {
    p.isHost = false;
  }
  if (candidates.length > 0) {
    candidates[0].isHost = true;
    room.hostClientId = candidates[0].clientId ?? '';
  } else {
    room.hostClientId = '';
  }
}

function permanentlyRemoveRoyalePlayer(room: ServerRoom, playerId: string): void {
  const timer = room.disconnectedTimers?.get(playerId);
  if (timer) {
    clearTimeout(timer);
    room.disconnectedTimers?.delete(playerId);
  }
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx !== -1) {
    const wasHost = room.players[idx].isHost;
    room.players.splice(idx, 1);
    delete room.inputs[playerId];
    delete room.pendingFire[playerId];
    delete room.pendingSeq[playerId];
    delete room.lastProcessedSeq[playerId];

    if (room.world.phase !== 'WAITING') {
      const tankIdx = room.world.tanks.findIndex((t) => t.id === playerId);
      if (tankIdx !== -1) {
        room.world.tanks.splice(tankIdx, 1);
      }
      if (room.world.flags) {
        for (const flag of room.world.flags) {
          if (flag.carrierId === playerId) {
            flag.carrierId = null;
          }
        }
      }
      if (room.world.controlZone?.ownerId === playerId) {
        room.world.controlZone.ownerId = null;
        room.world.controlZone.ownerColor = null;
      }
      if (room.world.controlZone?.capturingId === playerId) {
        room.world.controlZone.capturingId = null;
        room.world.controlZone.capturingColor = null;
        room.world.controlZone.progress = 0;
      }
    } else {
      room.world = createInitialWaitingWorld(room.players, room.config);
    }

    if (wasHost) {
      migrateRoyaleHost(room);
    }
  }
  room.playerTokens?.delete(playerId);
}

function generateRoomCode(): string {
  for (let i = 0; i < 40; i += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const exists = Array.from(rooms.values()).some((r) => r.code === code);
    if (!exists) return code;
  }
  return String(Math.floor(10000 + Math.random() * 89999));
}

function createInitialWaitingWorld(players: RoomPlayerInfo[], config: MatchConfig): GameWorldState {
  const seeds: PlayerSeed[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    team: p.team,
    avatarId: p.avatarId,
    skinId: p.skinId,
    isBot: p.isBot,
  }));
  const world = createWorld(seeds, config, 1);
  world.phase = 'WAITING';
  return world;
}

function removeClientFromRoom(client: ConnectedClient, isExplicitLeave = false): void {
  if (!client.roomId) return;
  const room = rooms.get(client.roomId);
  client.roomId = null;
  const prevRole = client.royaleRole;
  const prevPlayerId = client.royalePlayerId;
  client.royaleRole = undefined;
  client.royalePlayerId = null;
  if (!room) return;

  // Royale room lifecycle (separate from legacy /ws rooms)
  if (room.isRoyale) {
    if (prevRole === 'display' || room.displayClientId === client.id) {
      room.displayClientId = null;
      room.displayConnected = false;
      refreshEmptyDisplayTimer(room);
      if (rooms.has(room.id)) {
        broadcastRoomUpdate(room);
      }
      return;
    }

    const playerId = prevPlayerId ?? client.id;
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    if (isExplicitLeave) {
      permanentlyRemoveRoyalePlayer(room, playerId);
      refreshEmptyDisplayTimer(room);
      if (rooms.has(room.id)) {
        broadcastRoomUpdate(room);
      }
      return;
    }

    // Abrupt disconnect: keep tank on map, disabled & damage-immune, remove after 10 min
    const player = room.players[idx];
    const wasHost = player.isHost;
    player.connected = false;
    player.clientId = null;
    player.isHost = false;
    delete room.inputs[playerId];
    delete room.pendingFire[playerId];
    delete room.pendingSeq[playerId];
    delete room.lastProcessedSeq[playerId];

    if (room.world.phase !== 'WAITING') {
      const tank = room.world.tanks.find((t) => t.id === playerId);
      if (tank) {
        tank.disabled = true;
        tank.vx = 0;
        tank.vy = 0;
      }
    }

    if (wasHost) {
      migrateRoyaleHost(room);
    }

    const existingTimer = room.disconnectedTimers?.get(playerId);
    if (existingTimer) clearTimeout(existingTimer);
    const removalTimer = setTimeout(() => {
      if (!rooms.has(room.id)) return;
      permanentlyRemoveRoyalePlayer(room, playerId);
      refreshEmptyDisplayTimer(room);
      if (rooms.has(room.id)) {
        broadcastRoomUpdate(room);
      }
    }, ROYALE_PLAYER_DISCONNECT_TIMEOUT_MS);
    removalTimer.unref?.();
    room.disconnectedTimers?.set(playerId, removalTimer);

    refreshEmptyDisplayTimer(room);
    if (rooms.has(room.id)) {
      broadcastRoomUpdate(room);
    }
    return;
  }

  // Legacy /ws room removal (100% unchanged)
  const idx = room.players.findIndex((p) => p.clientId === client.id);
  if (idx !== -1) {
    const wasHost = room.players[idx].isHost;
    room.players.splice(idx, 1);
    delete room.inputs[client.id];
    delete room.pendingFire[client.id];
    delete room.pendingSeq[client.id];
    delete room.lastProcessedSeq[client.id];

    if (room.world.phase !== 'WAITING') {
      const tank = room.world.tanks.find((t) => t.id === client.id);
      if (tank) {
        tank.alive = false;
        // Người đã rời phòng không được hồi sinh thành "xe ma" đứng yên ở các chế độ hồi sinh liên tục
        tank.respawnTimer = 1e9;
        tank.vx = 0;
        tank.vy = 0;
      }
    }

    const remainingHumans = room.players.filter((p) => !p.isBot);
    if (remainingHumans.length === 0) {
      rooms.delete(room.id);
      broadcastLobbyList();
      return;
    }

    if (wasHost) {
      remainingHumans[0].isHost = true;
      room.hostClientId = remainingHumans[0].clientId ?? '';
    }

    if (room.world.phase === 'WAITING') {
      room.world = createInitialWaitingWorld(room.players, room.config);
    }
    broadcastRoomUpdate(room);
  }
  broadcastLobbyList();
}

function handleClientMessage(client: ConnectedClient, raw: string): void {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    return;
  }

  if (msg.type === 'ping') {
    sendJson(client.ws, { type: 'pong', ts: msg.ts });
    return;
  }

  if (msg.type === 'rooms:subscribe') {
    client.subscribedLobby = true;
    sendJson(client.ws, {
      type: 'rooms:list',
      rooms: getAllLocalRoomSummaries(),
      peers: getExternalPeersList(),
    });
    return;
  }

  // ===== ROYALE HANDLERS (separate from legacy /ws room:create / room:join) =====
  if (msg.type === 'royale:create_display') {
    removeClientFromRoom(client, true);
    const roomId = `royale_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const code = generateRoomCode();
    const displayToken = generateSecureToken();
    const royaleMode: RoyaleDimension = msg.mode === '3d' ? '3d' : '2d';
    const config: MatchConfig = {
      targetScore: 5,
      powerUpsEnabled: true,
      friendlyFire: true,
      mazeScale: 'standard',
      gameMode: 'classic',
      mapTheme: 'random',
      mode: royaleMode,
    };
    const room: ServerRoom = {
      id: roomId,
      code,
      name: `Royale ${code}`,
      hostClientId: '',
      config,
      players: [],
      inputs: {},
      pendingFire: {},
      pendingAim: {},
      pendingSeq: {},
      lastProcessedSeq: {},
      world: createInitialWaitingWorld([], config),
      lastStepAt: Date.now(),
      simAccumulator: 0,
      snapshotAccumulator: 0,
      pendingEvents: [],
      lastSentRound: -1,
      isRoyale: true,
      royaleMode,
      displayClientId: client.id,
      displayToken,
      displayConnected: true,
      lockedDisplayIds: new Set<string>(),
      playerTokens: new Map<string, string>(),
      disconnectedTimers: new Map<string, NodeJS.Timeout>(),
      emptyDisplayTimer: null,
      royaleDisplayClosesAt: null,
    };
    rooms.set(roomId, room);
    client.roomId = roomId;
    client.royaleRole = 'display';
    client.royalePlayerId = null;
    refreshEmptyDisplayTimer(room);

    sendJson(client.ws, {
      type: 'royale:display_joined',
      room: toRoomSummary(room),
      displayToken,
      world: room.world,
    });
    return;
  }

  if (msg.type === 'royale:display_reconnect') {
    const token = typeof msg.token === 'string' ? msg.token.trim() : '';
    if (!token) {
      sendJson(client.ws, { type: 'room:error', message: 'Thiếu mã kết nối màn hình.' });
      return;
    }
    const targetRoom = Array.from(rooms.values()).find(
      (r) => r.isRoyale && safeTokenEquals(r.displayToken, token)
    );
    if (!targetRoom) {
      sendJson(client.ws, { type: 'room:error', message: 'Phòng Royale không còn tồn tại hoặc mã đã hết hạn.' });
      return;
    }
    if (targetRoom.displayConnected && targetRoom.displayClientId && targetRoom.displayClientId !== client.id) {
      sendJson(client.ws, { type: 'room:error', message: 'Màn hình hiển thị đang được kết nối ở thiết bị khác.' });
      return;
    }
    if (client.roomId && client.roomId !== targetRoom.id) {
      removeClientFromRoom(client, true);
    }
    targetRoom.displayClientId = client.id;
    targetRoom.displayConnected = true;
    client.roomId = targetRoom.id;
    client.royaleRole = 'display';
    client.royalePlayerId = null;
    refreshEmptyDisplayTimer(targetRoom);

    sendJson(client.ws, {
      type: 'royale:display_joined',
      room: toRoomSummary(targetRoom),
      displayToken: targetRoom.displayToken ?? token,
      world: targetRoom.world,
    });
    broadcastRoomUpdate(targetRoom);
    return;
  }

  if (msg.type === 'royale:join') {
    const code = (msg.roomCode || '').replace(/[#\s]+/g, '').toUpperCase();
    if (!code) {
      sendJson(client.ws, { type: 'room:error', message: 'Vui lòng nhập mã phòng.' });
      return;
    }
    const targetRoom = Array.from(rooms.values()).find(
      (r) => r.isRoyale && (r.code.toUpperCase() === code || r.id.toUpperCase() === code)
    );
    if (!targetRoom) {
      sendJson(client.ws, { type: 'room:error', message: `Không tìm thấy phòng Royale mã ${code}.` });
      return;
    }

    const incomingToken = typeof msg.playerToken === 'string' ? msg.playerToken.trim() : '';

    // Prevent permanently locked display-switched identity from returning as a player (D32)
    if (
      targetRoom.lockedDisplayIds?.has(client.id) ||
      (incomingToken && targetRoom.lockedDisplayIds?.has(incomingToken))
    ) {
      sendJson(client.ws, {
        type: 'room:error',
        message: 'Bạn đã chuyển sang màn hình hiển thị và không thể quay lại chơi trong trận này.',
      });
      return;
    }

    // Reconnect or duplicate check by playerToken (D21 / D27)
    if (incomingToken && targetRoom.playerTokens) {
      let matchedId: string | null = null;
      for (const [pid, tok] of targetRoom.playerTokens.entries()) {
        if (safeTokenEquals(tok, incomingToken)) {
          matchedId = pid;
          break;
        }
      }
      if (matchedId) {
        const existing = targetRoom.players.find((p) => p.id === matchedId);
        if (existing) {
          if (existing.connected && existing.clientId && existing.clientId !== client.id) {
            sendJson(client.ws, {
              type: 'room:error',
              message: 'Tài khoản này đang kết nối trong phòng ở thiết bị khác.',
            });
            return;
          }
          // Restore disconnected player & cancel 10-min timer
          const timer = targetRoom.disconnectedTimers?.get(matchedId);
          if (timer) {
            clearTimeout(timer);
            targetRoom.disconnectedTimers?.delete(matchedId);
          }
          existing.connected = true;
          existing.clientId = client.id;
          client.roomId = targetRoom.id;
          client.royaleRole = 'player';
          client.royalePlayerId = matchedId;

          if (targetRoom.world.phase !== 'WAITING') {
            const tank = targetRoom.world.tanks.find((t) => t.id === matchedId);
            if (tank) {
              tank.disabled = false;
            }
          }
          if (!targetRoom.hostClientId || !targetRoom.players.some((p) => p.isHost && p.connected)) {
            migrateRoyaleHost(targetRoom);
          }
          refreshEmptyDisplayTimer(targetRoom);
          sendJson(client.ws, {
            type: 'royale:player_joined',
            room: toRoomSummary(targetRoom),
            playerId: matchedId,
            playerToken: incomingToken,
            world: targetRoom.world,
          });
          broadcastRoomUpdate(targetRoom);
          return;
        }
      }
    }

    // Same socket duplicate join
    if (client.roomId === targetRoom.id && client.royaleRole === 'player' && client.royalePlayerId) {
      const tok = targetRoom.playerTokens?.get(client.royalePlayerId) ?? '';
      sendJson(client.ws, {
        type: 'royale:player_joined',
        room: toRoomSummary(targetRoom),
        playerId: client.royalePlayerId,
        playerToken: tok,
        world: targetRoom.world,
      });
      return;
    }

    const maxCap =
      targetRoom.royaleMode === '3d' ? ROYALE_3D_MAX_PLAYERS : ROYALE_MAX_PLAYERS;
    const humanCount = targetRoom.players.filter((p) => !p.isBot).length;
    if (humanCount >= maxCap) {
      sendJson(client.ws, {
        type: 'room:error',
        message:
          targetRoom.royaleMode === '3d'
            ? `Phòng Royale 3D đã đủ tối đa ${ROYALE_3D_MAX_PLAYERS} người chơi.`
            : `Phòng Royale đã đủ tối đa ${ROYALE_MAX_PLAYERS} người chơi.`,
      });
      return;
    }

    const mode = targetRoom.config.gameMode ?? 'classic';
    const allowMidGameJoin = targetRoom.world.phase === 'PLAYING' && mode !== 'classic';
    if (targetRoom.world.phase !== 'WAITING' && !allowMidGameJoin) {
      sendJson(client.ws, { type: 'room:error', message: 'Trận đấu trong phòng Royale này đã bắt đầu.' });
      return;
    }

    removeClientFromRoom(client, true);

    const playerId = client.id;
    const playerToken = generateSecureToken();
    const usedColors = new Set(targetRoom.players.map((p) => p.color));
    const nextColor =
      TANK_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
      TANK_COLOR_ORDER[targetRoom.players.length % TANK_COLOR_ORDER.length];
    const cleanName =
      (msg.playerName || `Người chơi ${targetRoom.players.length + 1}`).trim().slice(0, 18) ||
      `Người chơi ${targetRoom.players.length + 1}`;
    const assignedTeam = pickBalancedTeam(targetRoom.players);
    const assignedAvatar = sanitizeAvatar(msg.avatarId);
    const assignedSkin = sanitizeSkin(msg.skinId);
    const hasConnectedHost = targetRoom.players.some((p) => !p.isBot && p.isHost && p.connected);
    const isHost = !hasConnectedHost;

    if (isHost) {
      for (const p of targetRoom.players) p.isHost = false;
      targetRoom.hostClientId = client.id;
    }

    targetRoom.players.push({
      id: playerId,
      clientId: client.id,
      name: cleanName,
      color: nextColor,
      team: assignedTeam,
      avatarId: assignedAvatar,
      skinId: assignedSkin,
      role: 'player',
      isHost,
      isBot: false,
      connected: true,
    });
    targetRoom.playerTokens?.set(playerId, playerToken);

    if (targetRoom.world.phase === 'WAITING') {
      targetRoom.world = createInitialWaitingWorld(targetRoom.players, targetRoom.config);
    } else if (allowMidGameJoin) {
      const m = targetRoom.world.maze;
      const sx =
        mode === 'ctf' || mode === 'tdm'
          ? assignedTeam === 'blue'
            ? (m.cols - 0.5) * m.cellSize
            : 0.5 * m.cellSize
          : 0.5 * m.cellSize;
      const sy = (Math.floor(m.rows / 2) + 0.5) * m.cellSize;
      targetRoom.world.tanks.push({
        id: playerId,
        name: cleanName,
        color:
          mode === 'ctf' || mode === 'tdm'
            ? assignedTeam === 'blue'
              ? 'cobalt'
              : 'crimson'
            : nextColor,
        team: mode === 'ctf' || mode === 'tdm' ? assignedTeam : undefined,
        avatarId: assignedAvatar,
        skinId: assignedSkin,
        x: sx,
        y: sy,
        angle: assignedTeam === 'blue' ? Math.PI : 0,
        vx: 0,
        vy: 0,
        alive: true,
        respawnTimer: 0,
        score: 0,
        isBot: false,
        botDifficulty: 'normal',
        activePowerUp: null,
        powerUpAmmo: 0,
        hasShield: false,
        maxBullets: 5,
        cooldown: 0.3,
        recoil: 0,
        invulnerableTimer: 1.6,
      });
    }

    client.roomId = targetRoom.id;
    client.royaleRole = 'player';
    client.royalePlayerId = playerId;
    refreshEmptyDisplayTimer(targetRoom);

    sendJson(client.ws, {
      type: 'royale:player_joined',
      room: toRoomSummary(targetRoom),
      playerId,
      playerToken,
      world: targetRoom.world,
    });
    broadcastRoomUpdate(targetRoom);
    return;
  }

  if (msg.type === 'room:create') {
    removeClientFromRoom(client);
    const cleanPlayer = (msg.playerName || 'Chiến binh').trim().slice(0, 18) || 'Chiến binh';
    const cleanRoom = (msg.roomName || `Phòng của ${cleanPlayer}`).trim().slice(0, 26) || `Phòng ${cleanPlayer}`;
    const gameMode = sanitizeGameMode(msg.config?.gameMode);
    const config: MatchConfig = {
      targetScore: [3, 5, 10, 15].includes(msg.config?.targetScore) ? msg.config.targetScore : 5,
      powerUpsEnabled: msg.config?.powerUpsEnabled ?? true,
      friendlyFire: msg.config?.friendlyFire ?? true,
      mazeScale: ['compact', 'standard', 'large'].includes(msg.config?.mazeScale)
        ? msg.config.mazeScale
        : 'standard',
      gameMode,
      mapTheme: [
        'random',
        'classic',
        'desert',
        'swamp',
        'ice',
        'factory',
        'cyberpunk',
      ].includes(msg.config?.mapTheme ?? '')
        ? msg.config.mapTheme
        : 'random',
    };

    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const code = generateRoomCode();
    const player: RoomPlayerInfo & { clientId: string | null } = {
      id: client.id,
      clientId: client.id,
      name: cleanPlayer,
      color: TANK_COLOR_ORDER[0],
      team: 'red',
      avatarId: sanitizeAvatar(msg.avatarId),
      skinId: sanitizeSkin(msg.skinId),
      isHost: true,
      isBot: false,
      connected: true,
    };

    const room: ServerRoom = {
      id: roomId,
      code,
      name: cleanRoom,
      hostClientId: client.id,
      config,
      players: [player],
      inputs: {},
      pendingFire: {},
      pendingSeq: {},
      lastProcessedSeq: {},
      world: createInitialWaitingWorld([player], config),
      lastStepAt: Date.now(),
      simAccumulator: 0,
      snapshotAccumulator: 0,
      pendingEvents: [],
      lastSentRound: -1,
    };

    rooms.set(roomId, room);
    client.roomId = roomId;

    sendJson(client.ws, {
      type: 'room:joined',
      room: toRoomSummary(room),
      playerId: client.id,
      world: room.world,
    });
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:join') {
    const code = (msg.roomCode || '').replace(/[#\s]+/g, '').toUpperCase();
    if (!code) {
      sendJson(client.ws, { type: 'room:error', message: 'Vui lòng nhập mã phòng.' });
      return;
    }
    const targetRoom = Array.from(rooms.values()).find(
      (r) => !r.isRoyale && (r.code.toUpperCase() === code || r.id.toUpperCase() === code)
    );
    if (!targetRoom) {
      const peerMatch = getExternalPeersList()
        .flatMap((p) => p.rooms.map((r) => ({ peerUrl: p.url, room: r })))
        .find((x) => x.room.code.toUpperCase() === code || x.room.id.toUpperCase() === code);
      if (peerMatch) {
        sendJson(client.ws, {
          type: 'room:redirect',
          url: `${peerMatch.peerUrl}/?room=${peerMatch.room.code}`,
          code: peerMatch.room.code,
        });
        return;
      }
      sendJson(client.ws, { type: 'room:error', message: `Không tìm thấy phòng có mã ${code}.` });
      return;
    }

    // Bấm "Vào Phòng" 2 lần (thẻ phòng + nút bên trong) hoặc gửi trùng: đã ở trong phòng này rồi
    // thì chỉ gửi lại trạng thái, KHÔNG rời rồi vào lại (làm vậy có thể xoá mất phòng).
    if (client.roomId === targetRoom.id) {
      sendJson(client.ws, {
        type: 'room:joined',
        room: toRoomSummary(targetRoom),
        playerId: client.id,
        world: targetRoom.world,
      });
      return;
    }

    const mode = targetRoom.config.gameMode ?? 'classic';
    const allowMidGameJoin = targetRoom.world.phase === 'PLAYING' && mode !== 'classic';
    if (targetRoom.world.phase !== 'WAITING' && !allowMidGameJoin) {
      sendJson(client.ws, { type: 'room:error', message: 'Trận đấu trong phòng này đã bắt đầu.' });
      return;
    }

    removeClientFromRoom(client);

    const usedColors = new Set(targetRoom.players.map((p) => p.color));
    const nextColor =
      TANK_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
      TANK_COLOR_ORDER[targetRoom.players.length % TANK_COLOR_ORDER.length];
    const cleanName = (msg.playerName || `Người chơi ${targetRoom.players.length + 1}`).trim().slice(0, 18) || `Người chơi ${targetRoom.players.length + 1}`;
    const assignedTeam = pickBalancedTeam(targetRoom.players);
    const assignedAvatar = sanitizeAvatar(msg.avatarId);
    const assignedSkin = sanitizeSkin(msg.skinId);

    targetRoom.players.push({
      id: client.id,
      clientId: client.id,
      name: cleanName,
      color: nextColor,
      team: assignedTeam,
      avatarId: assignedAvatar,
      skinId: assignedSkin,
      isHost: false,
      isBot: false,
      connected: true,
    });

    if (targetRoom.world.phase === 'WAITING') {
      targetRoom.world = createInitialWaitingWorld(targetRoom.players, targetRoom.config);
    } else if (allowMidGameJoin) {
      const m = targetRoom.world.maze;
      const sx =
        mode === 'ctf' || mode === 'tdm'
          ? assignedTeam === 'blue'
            ? (m.cols - 0.5) * m.cellSize
            : 0.5 * m.cellSize
          : 0.5 * m.cellSize;
      const sy = (Math.floor(m.rows / 2) + 0.5) * m.cellSize;
      targetRoom.world.tanks.push({
        id: client.id,
        name: cleanName,
        color:
          mode === 'ctf' || mode === 'tdm'
            ? assignedTeam === 'blue'
              ? 'cobalt'
              : 'crimson'
            : nextColor,
        team: mode === 'ctf' || mode === 'tdm' ? assignedTeam : undefined,
        avatarId: assignedAvatar,
        skinId: assignedSkin,
        x: sx,
        y: sy,
        angle: assignedTeam === 'blue' ? Math.PI : 0,
        vx: 0,
        vy: 0,
        alive: true,
        respawnTimer: 0,
        score: 0,
        isBot: false,
        botDifficulty: 'normal',
        activePowerUp: null,
        powerUpAmmo: 0,
        hasShield: false,
        maxBullets: 5,
        cooldown: 0.3,
        recoil: 0,
        invulnerableTimer: 1.6,
      });
    }

    client.roomId = targetRoom.id;

    sendJson(client.ws, {
      type: 'room:joined',
      room: toRoomSummary(targetRoom),
      playerId: client.id,
      world: targetRoom.world,
    });
    broadcastRoomUpdate(targetRoom);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:leave') {
    removeClientFromRoom(client, true);
    sendJson(client.ws, { type: 'room:left' });
    return;
  }

  const room = client.roomId ? rooms.get(client.roomId) : undefined;
  if (!room) return;

  // Royale-specific actions
  if (msg.type === 'royale:become_display') {
    if (!room.isRoyale || client.royaleRole !== 'player') return;
    if (room.displayConnected && room.displayClientId) {
      sendJson(client.ws, {
        type: 'room:error',
        message: 'Phòng hiện đã có màn hình hiển thị.',
      });
      return;
    }
    const playerId = client.royalePlayerId ?? client.id;
    const oldToken = room.playerTokens?.get(playerId);
    // Permanently lock this identity out of player role for this match (D32)
    room.lockedDisplayIds?.add(client.id);
    room.lockedDisplayIds?.add(playerId);
    if (oldToken) room.lockedDisplayIds?.add(oldToken);

    permanentlyRemoveRoyalePlayer(room, playerId);

    const newDisplayToken = generateSecureToken();
    room.displayToken = newDisplayToken;
    room.displayClientId = client.id;
    room.displayConnected = true;
    client.royaleRole = 'display';
    client.royalePlayerId = null;

    refreshEmptyDisplayTimer(room);
    sendJson(client.ws, {
      type: 'royale:switched_to_display',
      room: toRoomSummary(room),
      displayToken: newDisplayToken,
      world: room.world,
    });
    broadcastRoomUpdate(room);
    return;
  }

  if (msg.type === 'royale:kick') {
    if (!room.isRoyale || client.royaleRole !== 'player' || room.hostClientId !== client.id) {
      sendJson(client.ws, { type: 'room:error', message: 'Chỉ chủ phòng mới có quyền đuổi người chơi.' });
      return;
    }
    const targetPlayerId = msg.targetPlayerId;
    if (!targetPlayerId || targetPlayerId === (client.royalePlayerId ?? client.id)) {
      return;
    }
    const target = room.players.find((p) => p.id === targetPlayerId && !p.isBot);
    if (!target) return;
    const targetClientId = target.clientId;
    permanentlyRemoveRoyalePlayer(room, targetPlayerId);
    if (targetClientId) {
      const tc = clients.get(targetClientId);
      if (tc) {
        tc.roomId = null;
        tc.royaleRole = undefined;
        tc.royalePlayerId = null;
        sendJson(tc.ws, { type: 'royale:kicked', message: 'Chủ phòng đã mời bạn ra khỏi phòng.' });
      }
    }
    refreshEmptyDisplayTimer(room);
    if (rooms.has(room.id)) {
      broadcastRoomUpdate(room);
    }
    return;
  }

  // Display connections are strictly view-only — reject all player/host mutations
  if (room.isRoyale && client.royaleRole === 'display') {
    return;
  }

  const actorId = room.isRoyale ? (client.royalePlayerId ?? client.id) : client.id;

  if (msg.type === 'room:add_bot') {
    if (room.hostClientId !== client.id || room.world.phase !== 'WAITING') {
      return;
    }
    const usedColors = new Set(room.players.map((p) => p.color));
    const nextColor =
      TANK_COLOR_ORDER.find((c) => !usedColors.has(c)) ??
      TANK_COLOR_ORDER[room.players.length % TANK_COLOR_ORDER.length];
    const botIdx = room.players.filter((p) => p.isBot).length + 1;
    const team: TeamId =
      msg.team === 'red' || msg.team === 'blue' ? msg.team : pickBalancedTeam(room.players);
    room.players.push({
      id: `bot_${Date.now()}_${botIdx}`,
      clientId: null,
      name: `Bot ${botIdx}`,
      color: nextColor,
      team,
      skinId: TANK_SKINS[Math.floor(Math.random() * TANK_SKINS.length)].id,
      isHost: false,
      isBot: true,
      connected: true,
    });
    room.world = createInitialWaitingWorld(room.players, room.config);
    broadcastRoomUpdate(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:remove_bot') {
    if (room.hostClientId !== client.id || room.world.phase !== 'WAITING') return;
    const bIdx = room.players.findIndex((p) => p.id === msg.botId && p.isBot);
    if (bIdx !== -1) {
      room.players.splice(bIdx, 1);
      room.world = createInitialWaitingWorld(room.players, room.config);
      broadcastRoomUpdate(room);
      broadcastLobbyList();
    }
    return;
  }

  if (msg.type === 'room:set_team') {
    if (room.world.phase !== 'WAITING') return;
    const nextTeam: TeamId = msg.team === 'blue' ? 'blue' : 'red';
    const targetId = msg.targetPlayerId && room.hostClientId === client.id ? msg.targetPlayerId : actorId;
    const target = room.players.find((p) => p.id === targetId);
    if (!target) return;
    if (target.id !== actorId && !(room.hostClientId === client.id && target.isBot)) return;
    target.team = nextTeam;
    room.world = createInitialWaitingWorld(room.players, room.config);
    broadcastRoomUpdate(room);
    return;
  }

  if (msg.type === 'room:update_profile') {
    if (room.world.phase !== 'WAITING') return;
    const me = room.players.find((p) => p.id === actorId);
    if (!me) return;
    const nextName = (msg.playerName || '').trim().slice(0, 18);
    if (nextName) me.name = nextName;
    if (msg.avatarId) me.avatarId = sanitizeAvatar(msg.avatarId);
    if (msg.skinId) me.skinId = sanitizeSkin(msg.skinId);
    room.world = createInitialWaitingWorld(room.players, room.config);
    broadcastRoomUpdate(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:update_config') {
    if (room.hostClientId !== client.id || room.world.phase !== 'WAITING') return;
    room.config = {
      targetScore: [3, 5, 10, 15].includes(msg.config?.targetScore) ? msg.config.targetScore : room.config.targetScore,
      powerUpsEnabled: msg.config?.powerUpsEnabled ?? room.config.powerUpsEnabled,
      friendlyFire: msg.config?.friendlyFire ?? room.config.friendlyFire,
      mazeScale: ['compact', 'standard', 'large'].includes(msg.config?.mazeScale)
        ? msg.config.mazeScale
        : room.config.mazeScale,
      gameMode: msg.config?.gameMode ? sanitizeGameMode(msg.config.gameMode) : room.config.gameMode,
      mapTheme: [
        'random',
        'classic',
        'desert',
        'swamp',
        'ice',
        'factory',
        'cyberpunk',
      ].includes(msg.config?.mapTheme ?? '')
        ? msg.config.mapTheme
        : room.config.mapTheme ?? 'random',
      // Mode ('2d' | '3d') is immutable for the room's lifetime
      mode: room.config.mode,
    };
    room.world = createInitialWaitingWorld(room.players, room.config);
    broadcastRoomUpdate(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:start' || msg.type === 'room:rematch') {
    if (room.hostClientId !== client.id) return;
    // Bắt đầu chỉ khi đang chờ; tái đấu chỉ khi trận đã kết thúc (tránh reset giữa trận)
    if (msg.type === 'room:start' && room.world.phase !== 'WAITING') return;
    if (msg.type === 'room:rematch' && room.world.phase !== 'MATCH_END') return;
    if (room.players.length < 2) {
      sendJson(client.ws, { type: 'room:error', message: 'Cần ít nhất 2 xe tăng để bắt đầu trận đấu.' });
      return;
    }

    const mode = room.config.gameMode ?? 'classic';
    if (mode === 'ctf' || mode === 'tdm') {
      const redCount = room.players.filter((p) => p.team !== 'blue').length;
      const blueCount = room.players.filter((p) => p.team === 'blue').length;
      if (redCount === 0 || blueCount === 0) {
        sendJson(client.ws, {
          type: 'room:error',
          message: 'Mỗi đội (Đỏ & Xanh) cần ít nhất 1 xe tăng để bắt đầu.',
        });
        return;
      }
    }

    const seeds: PlayerSeed[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team,
      avatarId: p.avatarId,
      skinId: p.skinId,
      isBot: p.isBot,
      botDifficulty: 'hard',
    }));

    room.world = createWorld(seeds, room.config, 1);
    room.inputs = {};
    room.pendingAim = {};
    room.pendingFire = {};
    room.pendingSeq = {};
    room.lastProcessedSeq = {};
    room.pendingEvents = [];
    room.lastSentRound = room.world.roundNumber;
    room.lastStepAt = Date.now();
    room.simAccumulator = 0;
    room.snapshotAccumulator = 0;

    const snap: ServerMessage = {
      type: 'world:snapshot',
      serverTime: round2((room.world.tick * 1000) / 60),
      lastProcessedSeq: { ...room.lastProcessedSeq },
      world: serializeWorldForSnapshot(room.world, true),
      events: [],
    };
    broadcastToRoomConnections(room, snap);
    broadcastRoomUpdate(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'input:update') {
    const incomingSeq = Number(msg.seq ?? 0);
    if (Number.isFinite(incomingSeq) && incomingSeq > 0) {
      const prevSeq = room.pendingSeq[actorId] ?? 0;
      if (incomingSeq <= prevSeq) {
        return;
      }
      room.pendingSeq[actorId] = incomingSeq;
    }

    const rawJx = Number(msg.input?.joyX ?? 0);
    const rawJy = Number(msg.input?.joyY ?? 0);
    const joyX = Number.isFinite(rawJx) ? Math.max(-1, Math.min(1, rawJx)) : 0;
    const joyY = Number.isFinite(rawJy) ? Math.max(-1, Math.min(1, rawJy)) : 0;
    const firePressed = Boolean(msg.input?.fire);
    if (firePressed) {
      room.pendingFire[actorId] = true;
    }
    const rawAimDx = Number(msg.input?.aimDeltaX ?? 0);
    const rawAimDy = Number(msg.input?.aimDeltaY ?? 0);
    if (
      (Number.isFinite(rawAimDx) && rawAimDx !== 0) ||
      (Number.isFinite(rawAimDy) && rawAimDy !== 0)
    ) {
      if (!room.pendingAim) room.pendingAim = {};
      const prevAim = room.pendingAim[actorId] ?? { dx: 0, dy: 0 };
      const addDx = Number.isFinite(rawAimDx) ? Math.max(-1.2, Math.min(1.2, rawAimDx)) : 0;
      const addDy = Number.isFinite(rawAimDy) ? Math.max(-1.2, Math.min(1.2, rawAimDy)) : 0;
      room.pendingAim[actorId] = {
        dx: Math.max(-2.4, Math.min(2.4, prevAim.dx + addDx)),
        dy: Math.max(-2.4, Math.min(2.4, prevAim.dy + addDy)),
      };
    }
    room.inputs[actorId] = {
      up: Boolean(msg.input?.up),
      down: Boolean(msg.input?.down),
      left: Boolean(msg.input?.left),
      right: Boolean(msg.input?.right),
      fire: firePressed,
      joyX,
      joyY,
    };
  }
}

// Authoritative Fixed-Timestep 60Hz Simulation Loop + Configurable Snapshot Rate
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.world.phase === 'WAITING' || room.world.phase === 'MATCH_END') {
      room.lastStepAt = now;
      room.simAccumulator = 0;
      continue;
    }

    const elapsedSec = Math.min(Math.max((now - room.lastStepAt) / 1000, 0), 0.25);
    room.lastStepAt = now;
    room.simAccumulator += elapsedSec;

    const prevPhase = room.world.phase;
    let steps = 0;
    while (room.simAccumulator >= FIXED_SIM_DT && steps < MAX_SIM_STEPS_PER_TICK) {
      room.simAccumulator -= FIXED_SIM_DT;
      steps += 1;

      const stepInputs: Record<string, ClientInputState> = {};
      for (const [cid, inp] of Object.entries(room.inputs)) {
        const latchedFire = room.pendingFire[cid];
        const aim = room.pendingAim?.[cid];
        const hasAim = Boolean(aim && (aim.dx !== 0 || aim.dy !== 0));
        stepInputs[cid] =
          latchedFire || hasAim
            ? {
                ...inp,
                fire: latchedFire ? true : inp.fire,
                ...(hasAim ? { aimDeltaX: aim!.dx, aimDeltaY: aim!.dy } : {}),
              }
            : inp;
        room.pendingFire[cid] = false;
        if (room.pendingAim && hasAim) {
          delete room.pendingAim[cid];
        }
        if (room.pendingSeq[cid] !== undefined) {
          room.lastProcessedSeq[cid] = room.pendingSeq[cid];
        }
      }
      for (const [cid, latched] of Object.entries(room.pendingFire)) {
        if (latched && !stepInputs[cid]) {
          stepInputs[cid] = {
            up: false,
            down: false,
            left: false,
            right: false,
            fire: true,
          };
          room.pendingFire[cid] = false;
        }
      }
      if (room.pendingAim) {
        for (const [cid, aim] of Object.entries(room.pendingAim)) {
          if (!stepInputs[cid] && (aim.dx !== 0 || aim.dy !== 0)) {
            stepInputs[cid] = {
              up: false,
              down: false,
              left: false,
              right: false,
              fire: false,
              aimDeltaX: aim.dx,
              aimDeltaY: aim.dy,
            };
          }
          delete room.pendingAim[cid];
        }
      }

      const events = stepWorld(room.world, stepInputs, FIXED_SIM_DT);
      if (events.length > 0) {
        room.pendingEvents.push(...events);
      }
      if (room.world.phase !== prevPhase) {
        break;
      }
    }

    // Prevent spiral of death if process paused for long periods
    if (steps >= MAX_SIM_STEPS_PER_TICK && room.simAccumulator > FIXED_SIM_DT * 2) {
      room.simAccumulator = 0;
    }

    room.snapshotAccumulator += elapsedSec;
    const phaseChanged = room.world.phase !== prevPhase;
    if (
      room.snapshotAccumulator >= SNAPSHOT_INTERVAL_SEC ||
      room.pendingEvents.length > 0 ||
      phaseChanged
    ) {
      if (room.snapshotAccumulator >= SNAPSHOT_INTERVAL_SEC) {
        room.snapshotAccumulator %= SNAPSHOT_INTERVAL_SEC;
      } else {
        room.snapshotAccumulator = 0;
      }

      const includeMaze = room.world.roundNumber !== room.lastSentRound || phaseChanged;
      room.lastSentRound = room.world.roundNumber;

      const worldPayload = serializeWorldForSnapshot(room.world, includeMaze);

      const payloadStr = JSON.stringify({
        type: 'world:snapshot',
        serverTime: round2((room.world.tick * 1000) / 60),
        lastProcessedSeq: { ...room.lastProcessedSeq },
        world: worldPayload,
        events: room.pendingEvents,
      } satisfies ServerMessage);
      room.pendingEvents = [];

      const mustDeliver = includeMaze || phaseChanged;
      for (const p of room.players) {
        if (p.clientId) {
          const c = clients.get(p.clientId);
          if (
            c &&
            c.ws.readyState === WebSocket.OPEN &&
            (mustDeliver || c.ws.bufferedAmount < 65536)
          ) {
            c.ws.send(payloadStr);
          }
        }
      }
      if (room.isRoyale && room.displayClientId) {
        const dc = clients.get(room.displayClientId);
        if (
          dc &&
          dc.ws.readyState === WebSocket.OPEN &&
          (mustDeliver || dc.ws.bufferedAmount < 65536)
        ) {
          dc.ws.send(payloadStr);
        }
      }

      if (phaseChanged) {
        broadcastRoomUpdate(room);
        broadcastLobbyList();
      }
    }
  }
}, 8);

function startUdpDiscoveryBeacon(): void {
  try {
    const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udp.on('error', () => {
      // Gracefully ignore if UDP broadcast is restricted in containerized environments
    });

    udp.on('message', (msgBuffer, rinfo) => {
      try {
        const data = JSON.parse(msgBuffer.toString('utf8')) as {
          app?: string;
          instanceId?: string;
          hostname?: string;
          port?: number;
          rooms?: RoomSummary[];
        };
        if (data.app !== 'mr-thank-local' || !data.instanceId || data.instanceId === INSTANCE_ID) {
          return;
        }
        const peerUrl = `http://${rinfo.address}:${data.port ?? PORT}`;
        const roomsWithPeer = (data.rooms ?? []).map((r) => ({
          ...r,
          sourceUrl: peerUrl,
          isExternalPeer: true,
        }));
        discoveredPeers.set(data.instanceId, {
          instanceId: data.instanceId,
          hostname: data.hostname || rinfo.address,
          url: peerUrl,
          rooms: roomsWithPeer,
          lastSeen: Date.now(),
        });
      } catch {
        // Ignore malformed UDP packets
      }
    });

    udp.bind(UDP_DISCOVERY_PORT, () => {
      try {
        udp.setBroadcast(true);
      } catch {
        // Ignore
      }

      setInterval(() => {
        const { broadcasts } = getLocalNetworkInterfaces();
        const payload = Buffer.from(
          JSON.stringify({
            app: 'mr-thank-local',
            instanceId: INSTANCE_ID,
            hostname: os.hostname(),
            port: PORT,
            rooms: getAllLocalRoomSummaries(),
          })
        );
        for (const bcast of broadcasts) {
          udp.send(payload, 0, payload.length, UDP_DISCOVERY_PORT, bcast, () => {
            // Ignore send errors on virtual interfaces
          });
        }
      }, 1500);
    });
  } catch {
    // Ignore UDP init failure
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());

  app.get('/api/network-info', (_req, res) => {
    const { urls } = getLocalNetworkInterfaces();
    const payload: NetworkInfoResponse = {
      instanceId: INSTANCE_ID,
      hostname: os.hostname(),
      port: PORT,
      urls,
      discoveredPeers: getExternalPeersList(),
    };
    res.json(payload);
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({
      rooms: getAllLocalRoomSummaries(),
      peers: getExternalPeersList(),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    const reqPath = req.url?.split('?')[0];
    if (reqPath !== '/ws') {
      if (IS_PRODUCTION) socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws) => {
    const rawSocket = (ws as unknown as { _socket?: { setNoDelay?: (noDelay: boolean) => void } })._socket;
    rawSocket?.setNoDelay?.(true);

    const clientId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const client: ConnectedClient = {
      id: clientId,
      ws,
      roomId: null,
      subscribedLobby: false,
    };
    clients.set(clientId, client);

    sendJson(ws, { type: 'welcome', clientId, instanceId: INSTANCE_ID });

    ws.on('message', (data) => {
      try {
        handleClientMessage(client, String(data));
      } catch (err) {
        // Một tin nhắn lỗi không được phép làm sập cả server
        console.error('Lỗi xử lý tin nhắn client:', err);
      }
    });

    ws.on('error', () => {
      // Lỗi socket (rớt mạng đột ngột...) — 'close' sẽ dọn dẹp ngay sau đó
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  // Keepalive: gửi ping định kỳ để proxy (Render...) không cắt kết nối rảnh trong lúc chờ phòng
  setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.ping();
        } catch {
          // Ignore
        }
      }
    }
  }, 25000);

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (base === 'sw.js' || base === 'registerSW.js' || base === 'manifest.webmanifest') {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.ENABLE_HMR === 'true' ? { server } : false,
        ws: process.env.ENABLE_HMR === 'true' ? { server } : false,
      },
      appType: 'spa',
    });
    if (process.env.ENABLE_HMR !== 'true') {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) return next();
          const code = result.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled */'
            )
            .replace(
              'wsTransport.send(data);',
              '/* HMR send disabled */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.type('application/javascript').set('Cache-Control', 'no-cache').send(code);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  }

  // Fallback for SPA HTML in case dist exists or root requested
  if (!fs.existsSync(path.resolve(process.cwd(), 'dist')) && IS_PRODUCTION) {
    console.warn('Không tìm thấy thư mục dist/. Hãy chạy "npm run build" trước khi "npm start".');
  }

  if (!preview) startUdpDiscoveryBeacon();

  server.listen(PORT, preview ? '127.0.0.1' : '0.0.0.0', () => {
    if (preview) process.send?.('ready');
    const { urls } = getLocalNetworkInterfaces();
    console.log(`Mr Thank running at http://localhost:${PORT}`);
    if (urls.length > 0) {
      console.log(`Local Hotspot / LAN URLs: ${urls.map((u) => u.url).join(', ')}`);
    }
  });
}

startServer();
