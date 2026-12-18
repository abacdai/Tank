export type TankColorId = 'crimson' | 'cobalt' | 'emerald' | 'amber';

export interface TankPalette {
  id: TankColorId;
  label: string;
  body: string;
  dark: string;
  light: string;
  accent: string;
}

export const TANK_PALETTES: Record<TankColorId, TankPalette> = {
  crimson: {
    id: 'crimson',
    label: 'Đỏ Signal',
    body: '#D93829',
    dark: '#991B1B',
    light: '#FCA5A5',
    accent: '#EF4444',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Xanh Cobalt',
    body: '#2563EB',
    dark: '#1E3A8A',
    light: '#93C5FD',
    accent: '#3B82F6',
  },
  emerald: {
    id: 'emerald',
    label: 'Lục Emerald',
    body: '#059669',
    dark: '#065F46',
    light: '#6EE7B7',
    accent: '#10B981',
  },
  amber: {
    id: 'amber',
    label: 'Vàng Hổ Phách',
    body: '#D97706',
    dark: '#92400E',
    light: '#FCD34D',
    accent: '#F59E0B',
  },
};

export const TANK_COLOR_ORDER: TankColorId[] = ['crimson', 'cobalt', 'emerald', 'amber'];

export type AvatarId = 'commander' | 'racer' | 'cyber' | 'santa' | 'cat' | 'viking';

export const AVATAR_LIST: Array<{ id: AvatarId; label: string }> = [
  { id: 'commander', label: 'Chỉ Huy' },
  { id: 'racer', label: 'Tay Đua' },
  { id: 'cyber', label: 'Phi Công' },
  { id: 'santa', label: 'Noel' },
  { id: 'cat', label: 'Mèo Chiến' },
  { id: 'viking', label: 'Chiến Binh' },
];

export type TankSkinCategory = 'classic' | 'superhero' | 'supercar' | 'cartoon';

export type TankSkinId =
  | 'classic'
  | 'golden_tank'
  | 'batmobile'
  | 'iron_car'
  | 'spider_buggy'
  | 'cap_shield'
  | 'flash_bolt'
  | 'hulk_smash'
  | 'thor_thunder'
  | 'ranger_zord'
  | 'f1'
  | 'lamborghini'
  | 'ferrari'
  | 'bugatti'
  | 'porsche'
  | 'cybertruck'
  | 'police_gt'
  | 'drift_jdm'
  | 'santa'
  | 'ufo'
  | 'dora_time'
  | 'pika_kart'
  | 'minion_car'
  | 'mcqueen'
  | 'mario_kart'
  | 'ghost_bus';

export interface TankSkinMeta {
  id: TankSkinId;
  name: string;
  category: TankSkinCategory;
  effectLabel: string;
  bulletLabel: string;
  soundProfile: 'tank' | 'santa' | 'f1' | 'supercar' | 'electric' | 'scifi' | 'kart' | 'jet';
}

export const SKIN_CATEGORY_LABELS: Record<'all' | TankSkinCategory, string> = {
  all: 'Tất cả',
  superhero: 'Siêu Nhân',
  supercar: 'Siêu Xe',
  cartoon: 'Hoạt Hình',
  classic: 'Cổ Điển',
};

export const TANK_SKINS: TankSkinMeta[] = [
  { id: 'classic', name: 'Mr Thank', category: 'classic', effectLabel: 'Vết xích cổ điển', bulletLabel: 'Đạn thép', soundProfile: 'tank' },
  { id: 'golden_tank', name: 'Chiến Xa Vàng', category: 'classic', effectLabel: 'Bụi vàng hoàng kim', bulletLabel: 'Đạn vàng', soundProfile: 'tank' },

  { id: 'batmobile', name: 'Xe Người Dơi', category: 'superhero', effectLabel: 'Lửa phản lực tím xanh', bulletLabel: 'Phi tiêu dơi', soundProfile: 'jet' },
  { id: 'iron_car', name: 'Xe Người Sắt', category: 'superhero', effectLabel: 'Vòng năng lượng Arc', bulletLabel: 'Tia Arc', soundProfile: 'scifi' },
  { id: 'spider_buggy', name: 'Xe Người Nhện', category: 'superhero', effectLabel: 'Vệt tơ nhện trắng', bulletLabel: 'Cầu tơ nhện', soundProfile: 'kart' },
  { id: 'cap_shield', name: 'Xe Đội Trưởng', category: 'superhero', effectLabel: 'Sao lấp lánh', bulletLabel: 'Khiên sao', soundProfile: 'tank' },
  { id: 'flash_bolt', name: 'Xe Tia Chớp', category: 'superhero', effectLabel: 'Tia sét tốc độ', bulletLabel: 'Cầu sét', soundProfile: 'electric' },
  { id: 'hulk_smash', name: 'Xe Khổng Lồ', category: 'superhero', effectLabel: 'Mảnh đá xanh văng', bulletLabel: 'Đá thiên thạch', soundProfile: 'tank' },
  { id: 'thor_thunder', name: 'Chiến Xa Thần Sấm', category: 'superhero', effectLabel: 'Sấm sét xanh trắng', bulletLabel: 'Búa sét', soundProfile: 'electric' },
  { id: 'ranger_zord', name: 'Siêu Nhân Đỏ', category: 'superhero', effectLabel: 'Tia lửa chiến đội', bulletLabel: 'Cầu plasma', soundProfile: 'jet' },

  { id: 'f1', name: 'Xe Đua F1', category: 'supercar', effectLabel: 'Khói lốp & vệt gió', bulletLabel: 'Đạn tốc độ', soundProfile: 'f1' },
  { id: 'lamborghini', name: 'Lamborghini', category: 'supercar', effectLabel: 'Lửa ống xả đôi', bulletLabel: 'Cầu lửa', soundProfile: 'supercar' },
  { id: 'ferrari', name: 'Ferrari Đỏ', category: 'supercar', effectLabel: 'Vệt lửa đỏ vàng', bulletLabel: 'Đạn nhiệt đỏ', soundProfile: 'supercar' },
  { id: 'bugatti', name: 'Bugatti Chiron', category: 'supercar', effectLabel: 'Khí động xanh lam', bulletLabel: 'Đạn titan', soundProfile: 'supercar' },
  { id: 'porsche', name: 'Porsche 911', category: 'supercar', effectLabel: 'Khói drift trắng', bulletLabel: 'Đạn bạc', soundProfile: 'supercar' },
  { id: 'cybertruck', name: 'Cybertruck', category: 'supercar', effectLabel: 'Tia điện xanh ngọc', bulletLabel: 'Khối điện tử', soundProfile: 'electric' },
  { id: 'police_gt', name: 'Siêu Xe Cảnh Sát', category: 'supercar', effectLabel: 'Đèn còi xanh đỏ', bulletLabel: 'Đạn còi báo', soundProfile: 'supercar' },
  { id: 'drift_jdm', name: 'Xe Drift JDM', category: 'supercar', effectLabel: 'Khói drift tím neon', bulletLabel: 'Cầu neon', soundProfile: 'f1' },

  { id: 'santa', name: 'Xe Ông Già Noel', category: 'cartoon', effectLabel: 'Tuyết rơi & chuông Noel', bulletLabel: 'Quả cầu tuyết', soundProfile: 'santa' },
  { id: 'ufo', name: 'Đĩa Bay UFO', category: 'cartoon', effectLabel: 'Vòng sáng năng lượng', bulletLabel: 'Đĩa plasma', soundProfile: 'scifi' },
  { id: 'dora_time', name: 'Cỗ Máy Thời Gian', category: 'cartoon', effectLabel: 'Vòng xoáy thời gian', bulletLabel: 'Cầu thời gian', soundProfile: 'scifi' },
  { id: 'pika_kart', name: 'Xe Chuột Điện', category: 'cartoon', effectLabel: 'Tia điện vàng xẹt', bulletLabel: 'Cầu điện', soundProfile: 'electric' },
  { id: 'minion_car', name: 'Xe Chuối Minion', category: 'cartoon', effectLabel: 'Bong bóng vàng vui', bulletLabel: 'Đạn chuối', soundProfile: 'kart' },
  { id: 'mcqueen', name: 'Xe Đua 95', category: 'cartoon', effectLabel: 'Tia lửa số 95', bulletLabel: 'Cầu lửa 95', soundProfile: 'f1' },
  { id: 'mario_kart', name: 'Xe Nấm Kart', category: 'cartoon', effectLabel: 'Sao cầu vồng', bulletLabel: 'Mai rùa xanh', soundProfile: 'kart' },
  { id: 'ghost_bus', name: 'Xe Ma Vui Nhộn', category: 'cartoon', effectLabel: 'Đốm ma trơi tím', bulletLabel: 'Cầu ma trơi', soundProfile: 'scifi' },
];

export type PowerUpType = 'LASER' | 'TRIPLE' | 'MISSILE' | 'GATLING' | 'SHIELD';

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MazeData {
  cols: number;
  rows: number;
  cellSize: number;
  wallThickness: number;
  width: number;
  height: number;
  hWalls: boolean[][];
  vWalls: boolean[][];
  walls: WallRect[];
}

export interface TankState {
  id: string;
  name: string;
  color: TankColorId;
  avatarId?: AvatarId;
  skinId?: TankSkinId;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  alive: boolean;
  score: number;
  isBot: boolean;
  botDifficulty: 'normal' | 'hard';
  activePowerUp: PowerUpType | null;
  powerUpAmmo: number;
  hasShield: boolean;
  maxBullets: number;
  cooldown: number;
  recoil: number;
  invulnerableTimer: number;
}

export type BulletKind = 'standard' | 'triple' | 'gatling' | 'missile';

export interface BulletState {
  id: string;
  ownerId: string;
  color: TankColorId;
  kind: BulletKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  bounces: number;
  selfGrace: number;
  targetId?: string | null;
}

export interface PowerUpItem {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
  bobPhase: number;
}

export interface ClientInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
  joyX?: number;
  joyY?: number;
}

export type GameEventType =
  | 'shot'
  | 'bounce'
  | 'explosion'
  | 'laser'
  | 'pickup'
  | 'shield_break'
  | 'round_end'
  | 'match_end';

export interface LaserSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GameEvent {
  id: string;
  type: GameEventType;
  x: number;
  y: number;
  angle?: number;
  color?: TankColorId;
  skinId?: TankSkinId;
  powerUp?: PowerUpType;
  winnerId?: string | null;
  winnerName?: string | null;
  segments?: LaserSegment[];
}

export type MatchPhase = 'WAITING' | 'PLAYING' | 'ROUND_END' | 'MATCH_END';

export interface MatchConfig {
  targetScore: number;
  powerUpsEnabled: boolean;
  friendlyFire: boolean;
  mazeScale: 'compact' | 'standard' | 'large';
}

export interface GameWorldState {
  tick: number;
  phase: MatchPhase;
  phaseTimer: number;
  roundNumber: number;
  config: MatchConfig;
  maze: MazeData;
  tanks: TankState[];
  bullets: BulletState[];
  powerUps: PowerUpItem[];
  powerUpSpawnTimer: number;
  roundWinnerId: string | null;
  roundWinnerName: string | null;
  matchWinnerId: string | null;
  matchWinnerName: string | null;
}

export interface RoomPlayerInfo {
  id: string;
  name: string;
  color: TankColorId;
  avatarId?: AvatarId;
  skinId?: TankSkinId;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: MatchPhase;
  targetScore: number;
  players: RoomPlayerInfo[];
  sourceUrl?: string;
  isExternalPeer?: boolean;
}

export interface NetworkInterfaceInfo {
  name: string;
  address: string;
  url: string;
  isHotspotLikely: boolean;
}

export interface LocalDiscoveryPeer {
  instanceId: string;
  hostname: string;
  url: string;
  rooms: RoomSummary[];
  lastSeen: number;
}

export interface NetworkInfoResponse {
  instanceId: string;
  hostname: string;
  port: number;
  urls: NetworkInterfaceInfo[];
  discoveredPeers: LocalDiscoveryPeer[];
}

export type ClientMessage =
  | { type: 'rooms:subscribe' }
  | {
      type: 'room:create';
      roomName: string;
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
      config: MatchConfig;
    }
  | {
      type: 'room:join';
      roomCode: string;
      playerName: string;
      avatarId?: AvatarId;
      skinId?: TankSkinId;
    }
  | { type: 'room:leave' }
  | { type: 'room:add_bot' }
  | { type: 'room:remove_bot'; botId: string }
  | { type: 'room:update_config'; config: MatchConfig }
  | { type: 'room:start' }
  | { type: 'room:rematch' }
  | { type: 'input:update'; input: ClientInputState; seq: number }
  | { type: 'ping'; ts: number };

export type ServerMessage =
  | { type: 'welcome'; clientId: string; instanceId: string }
  | { type: 'rooms:list'; rooms: RoomSummary[]; peers: LocalDiscoveryPeer[] }
  | { type: 'room:joined'; room: RoomSummary; playerId: string; world: GameWorldState }
  | { type: 'room:updated'; room: RoomSummary }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | {
      type: 'world:snapshot';
      world: Omit<GameWorldState, 'maze'> & { maze?: MazeData };
      events: GameEvent[];
    }
  | { type: 'pong'; ts: number };
