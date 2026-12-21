import { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Users,
  Wifi,
  WifiOff,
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

const MODE_OPTIONS: Array<{ id: GameModeId; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'control', label: 'Chiếm Điểm' },
  { id: 'ctf', label: 'Cướp Cờ' },
  { id: 'tdm', label: 'Chơi Đội' },
];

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

  const renderPlayerCard = (p: RoomPlayerInfo) => {
    const pal = TANK_PALETTES[p.color] ?? TANK_PALETTES.crimson;
    const skinMeta = TANK_SKINS.find((s) => s.id === p.skinId);
    const isMe = p.id === myPlayerId;
    const otherTeam: TeamId = p.team === 'blue' ? 'red' : 'blue';

    return (
      <div
        key={p.id}
        className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-2.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative shrink-0">
            <PlayerAvatar avatarId={p.avatarId} size={34} />
            <span
              className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#1C2026]/15 bg-white shadow-xs"
              title={pal.label}
            >
              <TankIcon color={p.color} size={12} />
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#1C2026] sm:text-sm">
              {p.name} {isMe ? '(Bạn)' : ''}
            </p>
            <p className="truncate text-[11px] text-[#6B7280]">
              {p.isHost ? 'Chủ phòng' : p.isBot ? 'Bot AI' : 'Người chơi'}
              {skinMeta ? ` · ${skinMeta.name}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isTeamMode && isHost && p.isBot && (
            <button
              type="button"
              onClick={() => onSetTeam(otherTeam, p.id)}
              className="rounded-md border border-[#1C2026]/15 bg-[#FAF8F4] p-1.5 text-[#4B5563] hover:bg-[#EAE5DA] hover:text-[#1C2026]"
              title="Đổi đội cho Bot"
              aria-label={`Đổi đội cho ${p.name}`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          )}
          {isHost && p.isBot && (
            <button
              type="button"
              onClick={() => onRemoveBot(p.id)}
              className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-[#FEE2E2] hover:text-[#D93829]"
              aria-label={`Xóa ${p.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-x-hidden bg-[#F4F1EA] text-[#1C2026]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1C2026]/12 bg-[#FAF8F4] px-3 py-2.5 sm:px-8 sm:py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={currentRoom ? onLeaveRoom : onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C2026] transition-colors hover:bg-[#EAE5DA] whitespace-nowrap sm:px-3 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{currentRoom ? 'Rời' : 'Quay lại'}</span>
          </button>
          <h1 className="min-w-0 truncate font-display text-base font-bold tracking-tight text-[#1C2026] sm:text-2xl">
            {currentRoom ? currentRoom.name : 'Chơi Online / Local'}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-[#4B5563] sm:gap-3">
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-2 py-1 border border-[#1C2026]/10">
            {!wsConnected ? (
              <WifiOff className="h-3.5 w-3.5 text-[#D93829]" />
            ) : (
              <Wifi className={`h-3.5 w-3.5 ${wsConnected ? 'text-[#059669]' : 'text-[#D97706]'}`} />
            )}
            <span className="hidden sm:inline">
              {wsConnected ? 'Đã kết nối' : 'Đang nối...'}
            </span>
            <span className="sm:hidden">
              {wsConnected ? 'LAN' : '...'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C2026] transition-colors hover:bg-[#EAE5DA] whitespace-nowrap sm:px-3"
          >
            <QrCode className="h-4 w-4" />
            <span className="hidden sm:inline">Mã QR Kết Nối</span>
            <span className="sm:hidden">Mã QR</span>
          </button>
        </div>
      </header>

      {!wsConnected && !currentRoom && (
        <div className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-5xl flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#D97706]/35 bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E] sm:text-sm">
          <span className="min-w-0 flex-1">
            Đang nối máy chủ phòng chơi. Hãy kiểm tra Wi-Fi hoặc điểm phát sóng LAN.
          </span>
          <button
            type="button"
            onClick={onBack}
            className="shrink-0 rounded-md border border-[#92400E]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7]"
          >
            Chơi Bot / 2P Offline
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-5xl items-center justify-between rounded-lg border border-[#D93829]/30 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#991B1B]">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onClearError}
            className="ml-4 shrink-0 font-semibold underline hover:no-underline"
          >
            Đóng
          </button>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto p-3 sm:p-8 lg:grid lg:grid-cols-12">
        {currentRoom ? (
          <>
            <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
              <div className="min-w-0 overflow-hidden rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C2026]/10 pb-3.5">
                  <div>
                    <p className="text-xs font-medium text-[#6B7280]">Mã phòng</p>
                    <p className="font-mono-tabular text-2xl font-bold tracking-wider text-[#1C2026] sm:text-3xl">
                      {currentRoom.code}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#4B5563] sm:text-sm">
                    <span className="rounded-md bg-[#1C2026] px-2 py-0.5 text-xs font-bold text-white">
                      {GAME_MODE_LABELS[currentRoom.gameMode]}
                    </span>
                    <span>{currentRoom.playerCount} xe (Không giới hạn)</span>
                    <span aria-hidden="true">·</span>
                    <span>Đích {currentRoom.targetScore}</span>
                  </div>
                </div>

                {currentRoom.gameMode === 'classic' && currentRoom.playerCount > 4 && (
                  <div className="mt-3 rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#1E3A8A]">
                    Bản đồ tự mở rộng thành đấu trường đa giác {currentRoom.playerCount} góc (mỗi xe 1 góc).
                  </div>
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
                          className={`flex min-w-0 flex-col gap-2 rounded-xl border p-3 ${
                            isRed
                              ? 'border-[#D93829]/30 bg-[#FEF2F2]/45'
                              : 'border-[#2563EB]/30 bg-[#EFF6FF]/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-display text-sm font-bold ${
                                isRed ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
                              }`}
                            >
                              {isRed ? 'Đội Đỏ' : 'Đội Xanh'} ({teamPlayers.length})
                            </span>
                            <div className="flex items-center gap-1.5">
                              {!iAmInTeam && (
                                <button
                                  type="button"
                                  onClick={() => onSetTeam(teamId)}
                                  className={`rounded-md px-2 py-1 text-[11px] font-bold text-white ${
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
                                  className="inline-flex items-center gap-1 rounded-md border border-[#1C2026]/15 bg-white px-2 py-1 text-[11px] font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Bot</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col gap-2">
                            {teamPlayers.length === 0 ? (
                              <p className="py-3 text-center text-xs text-[#6B7280]">
                                Chưa có xe tăng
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
                  <div className="mt-4 flex flex-col gap-3">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {currentRoom.players.map(renderPlayerCard)}
                    </div>
                    {isHost && (
                      <button
                        type="button"
                        onClick={() => onAddBot()}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#1C2026]/25 bg-white/80 py-2.5 text-xs font-bold text-[#1C2026] transition-colors hover:bg-white"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Thêm Bot AI</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1C2026]/10 pt-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <span>Chế độ:</span>
                      <select
                        disabled={!isHost}
                        value={currentRoom.gameMode}
                        onChange={(e) => {
                          const next = {
                            ...createConfig,
                            targetScore: currentRoom.targetScore,
                            mazeScale: currentRoom.mazeScale ?? createConfig.mazeScale,
                            gameMode: e.target.value as GameModeId,
                          };
                          setCreateConfig(next);
                          onUpdateConfig(next);
                        }}
                        className="rounded-md border border-[#1C2026]/20 bg-white px-2 py-1 text-xs font-semibold text-[#1C2026] disabled:opacity-60"
                      >
                        {MODE_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <span>Đích:</span>
                      <select
                        disabled={!isHost}
                        value={currentRoom.targetScore}
                        onChange={(e) => {
                          const next = {
                            ...createConfig,
                            gameMode: currentRoom.gameMode,
                            mazeScale: currentRoom.mazeScale ?? createConfig.mazeScale,
                            targetScore: Number(e.target.value),
                          };
                          setCreateConfig(next);
                          onUpdateConfig(next);
                        }}
                        className="rounded-md border border-[#1C2026]/20 bg-white px-2 py-1 text-xs font-semibold text-[#1C2026] disabled:opacity-60"
                      >
                        <option value={3}>3 điểm</option>
                        <option value={5}>5 điểm</option>
                        <option value={10}>10 điểm</option>
                        <option value={15}>15 điểm</option>
                      </select>
                    </label>

                    <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <span>Bản đồ:</span>
                      <select
                        disabled={!isHost}
                        value={currentRoom.mazeScale ?? createConfig.mazeScale}
                        onChange={(e) => {
                          const next = {
                            ...createConfig,
                            gameMode: currentRoom.gameMode,
                            targetScore: currentRoom.targetScore,
                            mazeScale: e.target.value as MatchConfig['mazeScale'],
                          };
                          setCreateConfig(next);
                          onUpdateConfig(next);
                        }}
                        className="rounded-md border border-[#1C2026]/20 bg-white px-2 py-1 text-xs font-semibold text-[#1C2026] disabled:opacity-60"
                      >
                        <option value="compact">Gọn</option>
                        <option value="standard">Chuẩn</option>
                        <option value="large">Rộng</option>
                      </select>
                    </label>

                    {allowMapSelection && (
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                        <span>Địa hình:</span>
                        <select
                          disabled={!isHost}
                          value={currentRoom.mapTheme ?? createConfig.mapTheme ?? 'random'}
                          onChange={(e) => {
                            const next = {
                              ...createConfig,
                              gameMode: currentRoom.gameMode,
                              targetScore: currentRoom.targetScore,
                              mazeScale: currentRoom.mazeScale ?? createConfig.mazeScale,
                              mapTheme: e.target.value as MazeThemeSelection,
                            };
                            setCreateConfig(next);
                            onUpdateConfig(next);
                          }}
                          className="rounded-md border border-[#1C2026]/20 bg-white px-2 py-1 text-xs font-semibold text-[#1C2026] disabled:opacity-60"
                        >
                          {MAZE_THEME_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={onStartMatch}
                      disabled={currentRoom.playerCount < 2}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Bắt Đầu Trận Đấu</span>
                    </button>
                  ) : (
                    <p className="text-xs font-medium text-[#4B5563] sm:text-sm">
                      Đang chờ chủ phòng bắt đầu...
                    </p>
                  )}
                </div>
              </div>
            </section>

            <aside className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <div className="min-w-0 overflow-hidden rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-4 sm:p-5">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Mời Bạn Qua Wi-Fi
                </h2>

                <div className="mt-3 flex flex-col items-center gap-3 rounded-lg border border-[#1C2026]/10 bg-white p-4">
                  <QrCodeSvg value={shareUrl} size={150} />
                  <p className="font-mono-tabular break-all text-center text-xs font-medium text-[#4B5563]">
                    {shareUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopy(shareUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedUrl ? 'Đã sao chép' : 'Sao chép liên kết phòng'}</span>
                  </button>
                </div>
              </div>
            </aside>
          </>
        ) : (
          <>
            <section className="flex min-w-0 flex-col gap-4 lg:col-span-5">
              <div className="min-w-0 overflow-hidden rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-4 sm:p-5">
                <label className="block text-xs font-semibold text-[#4B5563]">
                  Tên hiển thị của bạn
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onPlayerNameChange(e.target.value)}
                    placeholder="Nhập tên chiến binh..."
                    className="mt-1.5 w-full min-w-0 rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2 text-sm font-medium text-[#1C2026] focus:border-[#D93829] focus:outline-none"
                  />
                </label>

                <div className="mt-4 border-t border-[#1C2026]/10 pt-4">
                  <h2 className="font-display text-lg font-bold text-[#1C2026]">
                    Tạo Phòng Chơi Mới
                  </h2>
                  <div className="mt-3 flex flex-col gap-3">
                    <input
                      type="text"
                      maxLength={26}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Tên phòng..."
                      className="w-full min-w-0 rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2 text-sm text-[#1C2026] focus:border-[#D93829] focus:outline-none"
                    />

                    <div>
                      <p className="text-xs font-medium text-[#4B5563]">Chế độ chơi</p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        {MODE_OPTIONS.map((m) => {
                          const selected = (createConfig.gameMode ?? 'classic') === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setCreateConfig({ ...createConfig, gameMode: m.id })}
                              className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                                selected
                                  ? 'border-[#1C2026] bg-[#1C2026] text-white'
                                  : 'border-[#1C2026]/15 bg-white text-[#1C2026] hover:bg-[#EAE5DA]'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="min-w-0 text-xs font-medium text-[#4B5563]">
                        Điểm thắng
                        <select
                          value={createConfig.targetScore}
                          onChange={(e) =>
                            setCreateConfig({ ...createConfig, targetScore: Number(e.target.value) })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-white px-2.5 py-2 text-sm font-medium text-[#1C2026]"
                        >
                          <option value={3}>3 điểm</option>
                          <option value={5}>5 điểm</option>
                          <option value={10}>10 điểm</option>
                          <option value={15}>15 điểm</option>
                        </select>
                      </label>

                      <label className="min-w-0 text-xs font-medium text-[#4B5563]">
                        Kích thước mê cung
                        <select
                          value={createConfig.mazeScale}
                          onChange={(e) =>
                            setCreateConfig({
                              ...createConfig,
                              mazeScale: e.target.value as MatchConfig['mazeScale'],
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-white px-2.5 py-2 text-sm font-medium text-[#1C2026]"
                        >
                          <option value="compact">Gọn (8x6)</option>
                          <option value="standard">Chuẩn (10x7)</option>
                          <option value="large">Rộng (12x8)</option>
                        </select>
                      </label>

                      {allowMapSelection && (
                        <label className="col-span-2 min-w-0 text-xs font-medium text-[#4B5563]">
                          Bản đồ đặc biệt
                          <select
                            value={createConfig.mapTheme ?? 'random'}
                            onChange={(e) =>
                              setCreateConfig({
                                ...createConfig,
                                mapTheme: e.target.value as MazeThemeSelection,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-[#1C2026]/20 bg-white px-2.5 py-2 text-sm font-medium text-[#1C2026]"
                          >
                            {MAZE_THEME_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onCreateRoom(roomName, createConfig)}
                      className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#B91C1C]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{isLocalNetworkHost ? 'Tạo Phòng Local' : 'Tạo Phòng Online'}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 border-t border-[#1C2026]/10 pt-4">
                  <p className="text-xs font-semibold text-[#4B5563]">Vào nhanh bằng mã phòng</p>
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
                      placeholder="Nhập mã 4 số..."
                      className="font-mono-tabular min-w-0 flex-1 rounded-lg border border-[#1C2026]/20 bg-white px-3 py-2 text-sm font-semibold text-[#1C2026] focus:border-[#1C2026] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded-lg border border-[#1C2026]/20 bg-[#1C2026] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#374151] whitespace-nowrap"
                    >
                      Vào Phòng
                    </button>
                  </form>
                </div>
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Phòng Đang Mở
                </h2>
                <button
                  type="button"
                  onClick={onRefreshNetwork}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Quét lại</span>
                </button>
              </div>

              <div className="flex flex-col gap-3">
                {allRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1C2026]/20 bg-[#FAF8F4] px-6 py-10 text-center">
                    <Users className="h-8 w-8 text-[#9CA3AF]" />
                    <p className="mt-3 text-sm font-semibold text-[#1C2026]">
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
                        className={`flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-colors sm:px-5 ${
                          isJoinable || (rm.isExternalPeer && rm.sourceUrl)
                            ? 'cursor-pointer border-[#1C2026]/15 bg-white hover:border-[#1C2026]/35 hover:bg-[#FAF8F4]'
                            : 'border-[#1C2026]/10 bg-white/80'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-display text-base font-bold text-[#1C2026]">
                              {rm.name}
                            </h3>
                            <span className="font-mono-tabular text-xs font-bold text-[#4B5563]">
                              #{rm.code}
                            </span>
                            <span className="rounded bg-[#EAE5DA] px-1.5 py-0.5 text-[11px] font-bold text-[#1C2026]">
                              {GAME_MODE_LABELS[mode]}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#6B7280]">
                            <span>Chủ: {rm.hostName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              {rm.playerCount} người chơi
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {rm.phase === 'WAITING' ? 'Đang chờ' : 'Đang đấu'}
                            </span>
                            {rm.isExternalPeer && rm.sourceUrl && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>LAN: {rm.sourceUrl}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {rm.isExternalPeer && rm.sourceUrl ? (
                          <a
                            href={`${rm.sourceUrl}/?room=${rm.code}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1D4ED8] whitespace-nowrap"
                          >
                            <span>Chuyển sang phòng</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={!isJoinable}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJoinRoom(rm.code);
                            }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1C2026] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#374151] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                          >
                            <span>
                              {rm.phase === 'WAITING'
                                ? 'Vào Phòng'
                                : isJoinable
                                  ? 'Vào Trận'
                                  : 'Đang Đấu'}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-auto min-w-0 overflow-hidden rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#1C2026]">
                      Địa chỉ Hotspot
                    </p>
                    <p className="mt-0.5 truncate font-mono-tabular text-sm font-bold text-[#2563EB]">
                      {primaryHotspotUrl}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(primaryHotspotUrl)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedUrl ? 'Đã chép' : 'Sao chép'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C2026] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#374151]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      <span>Hiện QR</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#1C2026]">
              Quét Mã QR
            </h3>
            <div className="my-4 flex flex-col items-center gap-3 rounded-lg border border-[#1C2026]/10 bg-white p-4">
              <QrCodeSvg value={shareUrl} size={184} />
              <p className="font-mono-tabular break-all text-center text-xs font-semibold text-[#1C2026]">
                {shareUrl}
              </p>
            </div>
            {networkInfo && networkInfo.urls.length > 1 && (
              <div className="mb-4 text-xs text-[#4B5563]">
                <p className="font-semibold">Các IP khác trên máy chủ:</p>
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
              className="w-full rounded-lg bg-[#1C2026] py-2.5 text-sm font-bold text-white hover:bg-[#374151]"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
