import { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  Crosshair,
  Flag,
  MapPin,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  GameModeId,
  LocalDiscoveryPeer,
  MatchConfig,
  MazeThemeSelection,
  NetworkInfoResponse,
  RoomPlayerInfo,
  RoomSummary,
  TeamId,
} from '../shared/gameTypes.ts';
import {
  GAME_MODE_LABELS,
  MAZE_THEME_OPTIONS,
  TANK_PALETTES,
  TANK_SKINS,
} from '../shared/gameTypes.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { QrCodeSvg } from './QrCodeSvg.tsx';
import { TankIcon } from './TankIcon.tsx';

interface HotspotLobbyProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  networkInfo: NetworkInfoResponse | null;
  rooms: RoomSummary[];
  peers: LocalDiscoveryPeer[];
  wsConnected: boolean;
  currentRoom: RoomSummary | null;
  myPlayerId: string | null;
  errorMsg: string | null;
  onClearError: () => void;
  onBack: () => void;
  onCreateRoom: (roomName: string, config: MatchConfig) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onAddBot: (team?: TeamId) => void;
  onRemoveBot: (botId: string) => void;
  onSetTeam: (team: TeamId, targetPlayerId?: string) => void;
  onUpdateConfig: (config: MatchConfig) => void;
  onStartMatch: () => void;
  onRefreshNetwork: () => void;
  allowMapSelection?: boolean;
  defaultMapTheme?: MazeThemeSelection;
}

const MODE_OPTIONS: Array<{ id: GameModeId; label: string; icon: typeof Crosshair }> = [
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
  { id: 'compact', label: 'Nhỏ', rectW: 15, rectH: 10 },
  { id: 'standard', label: 'Vừa', rectW: 21, rectH: 14 },
  { id: 'large', label: 'Lớn', rectW: 27, rectH: 17 },
];

const TARGET_SCORES = [3, 5, 10, 15];

export function HotspotLobby({
  playerName,
  onPlayerNameChange,
  networkInfo,
  rooms,
  peers,
  wsConnected,
  currentRoom,
  myPlayerId,
  errorMsg,
  onClearError,
  onBack,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onAddBot,
  onRemoveBot,
  onSetTeam,
  onUpdateConfig,
  onStartMatch,
  onRefreshNetwork,
  allowMapSelection = false,
  defaultMapTheme = 'random',
}: HotspotLobbyProps) {
  const [roomName, setRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [createConfig, setCreateConfig] = useState<MatchConfig>({
    targetScore: 5,
    powerUpsEnabled: true,
    friendlyFire: true,
    mazeScale: 'standard',
    gameMode: 'classic',
    mapTheme: defaultMapTheme,
  });

  const isLoopback =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const isLocalNetworkHost =
    typeof window !== 'undefined' &&
    (isLoopback ||
      window.location.hostname.endsWith('.local') ||
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(window.location.hostname));

  const primaryHotspotUrl =
    (isLoopback ? networkInfo?.urls[0]?.url : '') ||
    (typeof window !== 'undefined' ? window.location.origin : '') ||
    networkInfo?.urls[0]?.url ||
    '';

  const shareUrl = currentRoom
    ? `${primaryHotspotUrl}/?room=${currentRoom.code}`
    : primaryHotspotUrl;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Clipboard blocked in some non-HTTPS LAN browsers
    }
  };

  const externalRooms: RoomSummary[] = peers.flatMap((p) => p.rooms);
  const allRooms = [...rooms, ...externalRooms];
  const isHost = currentRoom?.players.some((p) => p.id === myPlayerId && p.isHost) ?? false;
  const activeMode: GameModeId = currentRoom?.gameMode ?? createConfig.gameMode ?? 'classic';
  const isTeamMode = activeMode === 'ctf' || activeMode === 'tdm';
  const myPlayer = currentRoom?.players.find((p) => p.id === myPlayerId);

  const patchRoomConfig = (patch: Partial<MatchConfig>) => {
    if (!currentRoom) return;
    const next: MatchConfig = {
      ...createConfig,
      gameMode: currentRoom.gameMode,
      targetScore: currentRoom.targetScore,
      mazeScale: currentRoom.mazeScale ?? createConfig.mazeScale,
      mapTheme: currentRoom.mapTheme ?? createConfig.mapTheme ?? 'random',
      ...patch,
    };
    setCreateConfig(next);
    onUpdateConfig(next);
  };

  const renderPlayerCard = (p: RoomPlayerInfo) => {
    const pal = TANK_PALETTES[p.color] ?? TANK_PALETTES.crimson;
    const skinMeta = TANK_SKINS.find((s) => s.id === p.skinId);
    const isMe = p.id === myPlayerId;
    const otherTeam: TeamId = p.team === 'blue' ? 'red' : 'blue';

    return (
      <div
        key={p.id}
        className="flex min-w-0 items-center justify-between gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-sm"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            <PlayerAvatar avatarId={p.avatarId} size={36} />
            <span
              className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white shadow-xs"
              title={pal.label}
            >
              <TankIcon color={p.color} size={12} />
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#1C2026]">
              {p.name}
              {isMe && <span className="ml-1.5 text-xs font-medium text-[#6B7280]">Bạn</span>}
            </p>
            <p className="truncate text-[11px] font-medium text-[#6B7280]">
              {p.isHost ? 'Chủ phòng' : p.isBot ? 'Bot' : 'Người chơi'}
              {skinMeta ? ` · ${skinMeta.name}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isTeamMode && isHost && p.isBot && (
            <button
              type="button"
              onClick={() => onSetTeam(otherTeam, p.id)}
              className="rounded-xl p-2 text-[#4B5563] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
              title="Đổi đội cho Bot"
              aria-label={`Đổi đội cho ${p.name}`}
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          )}
          {isHost && p.isBot && (
            <button
              type="button"
              onClick={() => onRemoveBot(p.id)}
              className="rounded-xl p-2 text-[#6B7280] transition-colors hover:bg-[#FEE2E2] hover:text-[#D93829]"
              aria-label={`Xóa ${p.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-x-hidden bg-[#EAE5DA] text-[#1C2026]">
      <header className="flex shrink-0 items-center justify-between gap-2 bg-[#FAF8F4] px-3 py-3 shadow-xs sm:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={currentRoom ? onLeaveRoom : onBack}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#F0ECE2] px-3 text-xs font-bold text-[#1C2026] transition-colors hover:bg-[#E4DEC9] whitespace-nowrap sm:px-3.5 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{currentRoom ? 'Rời' : 'Quay lại'}</span>
          </button>
          <h1 className="min-w-0 truncate font-display text-lg font-bold tracking-tight text-[#1C2026] sm:text-2xl">
            {currentRoom ? currentRoom.name : 'Online / Wi-Fi'}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-xs font-semibold text-[#4B5563]">
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            {!wsConnected ? (
              <WifiOff className="h-4 w-4 text-[#D93829]" />
            ) : (
              <Wifi className="h-4 w-4 text-[#059669]" />
            )}
            <span className="hidden sm:inline">
              {wsConnected ? 'Đã kết nối' : 'Đang nối...'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-[#F3EFE6] whitespace-nowrap"
          >
            <QrCode className="h-4 w-4 text-[#D93829]" />
            <span className="hidden sm:inline">Mã QR</span>
            <span className="sm:hidden">QR</span>
          </button>
        </div>
      </header>

      {!wsConnected && !currentRoom && (
        <div className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-6xl flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E] shadow-xs sm:text-sm">
          <span className="min-w-0 flex-1">
            Đang nối máy chủ phòng chơi. Hãy kiểm tra Wi-Fi hoặc điểm phát sóng.
          </span>
          <button
            type="button"
            onClick={onBack}
            className="shrink-0 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-[#92400E] shadow-xs transition-colors hover:bg-[#FEF3C7] whitespace-nowrap"
          >
            Chơi offline
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-6xl items-center justify-between rounded-2xl bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B] shadow-xs">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onClearError}
            className="ml-4 shrink-0 font-bold underline hover:no-underline"
          >
            Đóng
          </button>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-3 sm:p-8 lg:grid lg:grid-cols-12">
        {currentRoom ? (
          <>
            <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
              <div className="min-w-0 rounded-2xl bg-[#FAF8F4] p-5 shadow-md sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#1C2026]/8 pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[#6B7280]">Mã phòng</p>
                    <p className="font-mono-tabular text-3xl font-bold tracking-wider text-[#1C2026]">
                      {currentRoom.code}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#6B7280] sm:text-sm">
                    {GAME_MODE_LABELS[currentRoom.gameMode]} · {currentRoom.playerCount} xe · Đích{' '}
                    {currentRoom.targetScore}
                  </p>
                </div>

                {currentRoom.gameMode === 'classic' && currentRoom.playerCount > 4 && (
                  <p className="mt-3 rounded-xl bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A]">
                    Bản đồ tự mở rộng thành đấu trường {currentRoom.playerCount} góc.
                  </p>
                )}

                {isTeamMode ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {(['red', 'blue'] as TeamId[]).map((teamId) => {
                      const isRed = teamId === 'red';
                      const teamPlayers = currentRoom.players.filter((p) =>
                        isRed ? p.team !== 'blue' : p.team === 'blue'
                      );
                      const iAmInTeam = isRed
                        ? myPlayer?.team !== 'blue'
                        : myPlayer?.team === 'blue';

                      return (
                        <div
                          key={teamId}
                          className={`flex min-w-0 flex-col gap-2.5 rounded-2xl p-3.5 ${
                            isRed ? 'bg-[#FEE2E2]/45' : 'bg-[#DBEAFE]/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-display text-sm font-bold ${
                                isRed ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
                              }`}
                            >
                              {isRed ? 'Đội Đỏ' : 'Đội Xanh'} · {teamPlayers.length}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {!iAmInTeam && (
                                <button
                                  type="button"
                                  onClick={() => onSetTeam(teamId)}
                                  className={`rounded-xl px-2.5 py-1 text-xs font-bold text-white shadow-xs ${
                                    isRed
                                      ? 'bg-[#D93829] hover:bg-[#B91C1C]'
                                      : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                                  }`}
                                >
                                  Vào đội
                                </button>
                              )}
                              {isHost && (
                                <button
                                  type="button"
                                  onClick={() => onAddBot(teamId)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-[#1C2026] shadow-xs hover:bg-[#F3EFE6]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Bot</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col gap-2">
                            {teamPlayers.length === 0 ? (
                              <p className="py-4 text-center text-xs font-medium text-[#6B7280]">
                                Chưa có xe
                              </p>
                            ) : (
                              teamPlayers.map(renderPlayerCard)
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col gap-2.5">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {currentRoom.players.map(renderPlayerCard)}
                    </div>
                    {isHost && (
                      <button
                        type="button"
                        onClick={() => onAddBot()}
                        className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F0ECE2] text-xs font-bold text-[#1C2026] transition-colors hover:bg-[#E4DEC9]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Thêm bot</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Host match settings */}
                <div className="mt-5 flex flex-col gap-4 border-t border-[#1C2026]/8 pt-4">
                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#6B7280]">Chế độ</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {MODE_OPTIONS.map(({ id, label, icon: Icon }) => {
                        const active = currentRoom.gameMode === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={!isHost}
                            onClick={() => patchRoomConfig({ gameMode: id })}
                            className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 text-[11px] font-bold transition-all disabled:cursor-default disabled:opacity-70 sm:text-xs ${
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

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#6B7280]">Bản đồ</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {MAZE_SCALES.map(({ id, label, rectW, rectH }) => {
                          const active = (currentRoom.mazeScale ?? createConfig.mazeScale) === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              disabled={!isHost}
                              onClick={() => patchRoomConfig({ mazeScale: id })}
                              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-all disabled:cursor-default disabled:opacity-70 ${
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
                      <div className="grid grid-cols-4 gap-1.5">
                        {TARGET_SCORES.map((s) => {
                          const active = currentRoom.targetScore === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              disabled={!isHost}
                              onClick={() => patchRoomConfig({ targetScore: s })}
                              className={`h-[56px] rounded-xl font-mono-tabular text-sm font-bold transition-all disabled:cursor-default disabled:opacity-70 ${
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

                  {allowMapSelection && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#6B7280]">Địa hình</p>
                      <div className="flex flex-wrap gap-1.5">
                        {MAZE_THEME_OPTIONS.map((opt) => {
                          const active =
                            (currentRoom.mapTheme ?? createConfig.mapTheme ?? 'random') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={!isHost}
                              onClick={() =>
                                patchRoomConfig({ mapTheme: opt.id as MazeThemeSelection })
                              }
                              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all disabled:cursor-default disabled:opacity-70 ${
                                active
                                  ? 'bg-[#1C2026] text-white shadow-sm'
                                  : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {isHost ? (
                    <button
                      type="button"
                      onClick={onStartMatch}
                      disabled={currentRoom.playerCount < 2}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Bắt đầu · {currentRoom.playerCount} xe</span>
                    </button>
                  ) : (
                    <p className="py-1 text-center text-xs font-medium text-[#6B7280] sm:text-sm">
                      Chờ chủ phòng bắt đầu...
                    </p>
                  )}
                </div>
              </div>
            </section>

            <aside className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <div className="min-w-0 rounded-2xl bg-[#FAF8F4] p-5 shadow-md sm:p-6">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Mời bạn qua Wi-Fi
                </h2>

                <div className="mt-4 flex flex-col items-center gap-3.5 rounded-2xl bg-white p-5 shadow-xs">
                  <QrCodeSvg value={shareUrl} size={160} />
                  <p className="font-mono-tabular break-all text-center text-xs font-medium text-[#6B7280]">
                    {shareUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopy(shareUrl)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F0ECE2] px-4 text-xs font-bold text-[#1C2026] transition-colors hover:bg-[#E4DEC9]"
                  >
                    {copiedUrl ? (
                      <Check className="h-4 w-4 text-[#059669]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedUrl ? 'Đã sao chép' : 'Sao chép link phòng'}</span>
                  </button>
                </div>
              </div>
            </aside>
          </>
        ) : (
          <>
            <section className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <div className="min-w-0 rounded-2xl bg-[#FAF8F4] p-5 shadow-md sm:p-6">
                <label className="block">
                  <span className="text-xs font-semibold text-[#6B7280]">Tên của bạn</span>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onPlayerNameChange(e.target.value)}
                    placeholder="Nhập tên..."
                    className="mt-1 w-full border-b-2 border-[#1C2026]/15 bg-transparent pb-1.5 font-display text-lg font-bold text-[#1C2026] placeholder:font-normal placeholder:text-[#9CA3AF] focus:border-[#D93829] focus:outline-none"
                  />
                </label>

                <div className="mt-5 border-t border-[#1C2026]/8 pt-5">
                  <h2 className="font-display text-lg font-bold text-[#1C2026]">
                    Tạo phòng mới
                  </h2>
                  <div className="mt-3.5 flex flex-col gap-4">
                    <input
                      type="text"
                      maxLength={26}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Tên phòng (tùy chọn)..."
                      className="w-full rounded-xl bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C2026] shadow-xs placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#D93829]/40"
                    />

                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#6B7280]">Chế độ</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {MODE_OPTIONS.map(({ id, label, icon: Icon }) => {
                          const selected = (createConfig.gameMode ?? 'classic') === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setCreateConfig({ ...createConfig, gameMode: id })}
                              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 text-[11px] font-bold transition-all ${
                                selected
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
                            const active = createConfig.mazeScale === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setCreateConfig({ ...createConfig, mazeScale: id })}
                                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition-all ${
                                  active
                                    ? 'bg-[#1C2026] text-white shadow-sm'
                                    : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6]'
                                }`}
                              >
                                <span
                                  className={`block rounded-[2px] border-[1.5px] ${
                                    active
                                      ? 'border-white bg-white/25'
                                      : 'border-current opacity-70'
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
                            const active = createConfig.targetScore === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                onClick={() => setCreateConfig({ ...createConfig, targetScore: s })}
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

                    {allowMapSelection && (
                      <div>
                        <p className="mb-2 text-xs font-semibold text-[#6B7280]">Địa hình</p>
                        <div className="flex flex-wrap gap-1.5">
                          {MAZE_THEME_OPTIONS.map((opt) => {
                            const active = (createConfig.mapTheme ?? 'random') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setCreateConfig({
                                    ...createConfig,
                                    mapTheme: opt.id as MazeThemeSelection,
                                  })
                                }
                                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                                  active
                                    ? 'bg-[#1C2026] text-white shadow-sm'
                                    : 'bg-white text-[#4B5563] shadow-sm hover:bg-[#F3EFE6]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onCreateRoom(roomName, createConfig)}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{isLocalNetworkHost ? 'Tạo phòng Local' : 'Tạo phòng Online'}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#1C2026]/8 pt-4">
                  <p className="text-xs font-semibold text-[#6B7280]">Vào nhanh bằng mã</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const cleanCode = joinCode.replace(/[#\s]+/g, '').toUpperCase();
                      if (!cleanCode) return;
                      const extMatch = externalRooms.find(
                        (rm) => rm.code.toUpperCase() === cleanCode && rm.sourceUrl
                      );
                      if (extMatch && extMatch.sourceUrl) {
                        window.location.assign(`${extMatch.sourceUrl}/?room=${extMatch.code}`);
                        return;
                      }
                      onJoinRoom(cleanCode);
                    }}
                    className="mt-2 flex w-full min-w-0 items-center gap-2"
                  >
                    <input
                      type="text"
                      maxLength={10}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="Mã 4 số..."
                      className="font-mono-tabular min-w-0 flex-1 rounded-xl bg-white px-3.5 py-2.5 text-sm font-bold text-[#1C2026] shadow-xs placeholder:font-normal placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#1C2026]/25"
                    />
                    <button
                      type="submit"
                      className="h-10 shrink-0 rounded-xl bg-[#1C2026] px-4 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#374151] whitespace-nowrap"
                    >
                      Vào
                    </button>
                  </form>
                </div>
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Phòng đang mở
                </h2>
                <button
                  type="button"
                  onClick={onRefreshNetwork}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#FAF8F4] px-3.5 text-xs font-bold text-[#1C2026] shadow-sm transition-colors hover:bg-white whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Quét lại</span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {allRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FAF8F4]/80 px-6 py-12 text-center shadow-xs">
                    <Users className="h-9 w-9 text-[#9CA3AF]" />
                    <p className="mt-3 text-sm font-semibold text-[#4B5563]">
                      Chưa có phòng nào đang mở
                    </p>
                  </div>
                ) : (
                  allRooms.map((rm) => {
                    const mode = rm.gameMode ?? 'classic';
                    const isJoinable =
                      rm.phase === 'WAITING' || (rm.phase === 'PLAYING' && mode !== 'classic');
                    const handleCardClick = () => {
                      if (rm.isExternalPeer && rm.sourceUrl) {
                        window.location.assign(`${rm.sourceUrl}/?room=${rm.code}`);
                        return;
                      }
                      if (isJoinable) {
                        onJoinRoom(rm.code);
                      }
                    };
                    return (
                      <div
                        key={`${rm.sourceUrl ?? 'local'}_${rm.id}`}
                        role={isJoinable || (rm.isExternalPeer && rm.sourceUrl) ? 'button' : undefined}
                        tabIndex={isJoinable || (rm.isExternalPeer && rm.sourceUrl) ? 0 : undefined}
                        onClick={handleCardClick}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick();
                          }
                        }}
                        className={`flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-all sm:px-5 ${
                          isJoinable || (rm.isExternalPeer && rm.sourceUrl)
                            ? 'cursor-pointer bg-white shadow-sm hover:shadow-md'
                            : 'bg-white/75 opacity-80 shadow-xs'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-display text-base font-bold text-[#1C2026]">
                            {rm.name}
                          </h3>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-[#6B7280]">
                            <span className="font-mono-tabular font-bold text-[#1C2026]">
                              #{rm.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{GAME_MODE_LABELS[mode]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{rm.playerCount} người</span>
                            <span aria-hidden="true">·</span>
                            <span>{rm.phase === 'WAITING' ? 'Đang chờ' : 'Đang đấu'}</span>
                            {rm.isExternalPeer && rm.sourceUrl && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{rm.sourceUrl}</span>
                              </>
                            )}
                          </p>
                        </div>

                        {rm.isExternalPeer && rm.sourceUrl ? (
                          <a
                            href={`${rm.sourceUrl}/?room=${rm.code}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex h-10 shrink-0 items-center rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] whitespace-nowrap"
                          >
                            Chuyển phòng
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={!isJoinable}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJoinRoom(rm.code);
                            }}
                            className="inline-flex h-10 shrink-0 items-center rounded-xl bg-[#1C2026] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#374151] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                          >
                            {rm.phase === 'WAITING'
                              ? 'Vào phòng'
                              : isJoinable
                                ? 'Vào trận'
                                : 'Đang đấu'}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-auto min-w-0 rounded-2xl bg-[#FAF8F4] p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#6B7280]">Địa chỉ Hotspot</p>
                    <p className="mt-0.5 truncate font-mono-tabular text-sm font-bold text-[#1C2026]">
                      {primaryHotspotUrl}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(primaryHotspotUrl)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#1C2026] shadow-xs transition-colors hover:bg-[#F3EFE6] whitespace-nowrap"
                    >
                      {copiedUrl ? (
                        <Check className="h-3.5 w-3.5 text-[#059669]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedUrl ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1C2026] px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#374151] whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>QR</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-4 backdrop-blur-[2px]"
          onClick={() => setShowQrModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1C2026]">Quét mã QR</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl bg-white p-5 shadow-xs">
              <QrCodeSvg value={shareUrl} size={184} />
              <p className="font-mono-tabular break-all text-center text-xs font-semibold text-[#4B5563]">
                {shareUrl}
              </p>
            </div>
            {networkInfo && networkInfo.urls.length > 1 && (
              <div className="mt-3 text-xs text-[#6B7280]">
                <p className="font-semibold">Địa chỉ IP khác</p>
                <div className="mt-1 flex flex-col gap-0.5 font-mono-tabular">
                  {networkInfo.urls.slice(0, 3).map((u) => (
                    <span key={u.url}>
                      {u.name}: {u.url}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="mt-5 h-11 w-full rounded-xl bg-[#1C2026] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2F353F]"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
