import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  LocalDiscoveryPeer,
  MatchConfig,
  NetworkInfoResponse,
  RoomSummary,
} from '../shared/gameTypes.ts';
import { TANK_PALETTES, TANK_SKINS } from '../shared/gameTypes.ts';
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
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onUpdateConfig: (config: MatchConfig) => void;
  onStartMatch: () => void;
  onRefreshNetwork: () => void;
}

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
  onUpdateConfig,
  onStartMatch,
  onRefreshNetwork,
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
  });

  const primaryHotspotUrl =
    networkInfo?.urls[0]?.url || (typeof window !== 'undefined' ? window.location.origin : '');

  const shareUrl = currentRoom
    ? `${primaryHotspotUrl}/?room=${currentRoom.code}`
    : primaryHotspotUrl;

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Clipboard blocked in some non-HTTPS LAN browsers; ignore silently
    }
  };

  // Combine rooms on current server + rooms discovered on other LAN hosts via UDP
  const externalRooms: RoomSummary[] = peers.flatMap((p) => p.rooms);
  const allRooms = [...rooms, ...externalRooms];

  const isHost = currentRoom?.players.some((p) => p.id === myPlayerId && p.isHost) ?? false;

  return (
    <div className="relative flex h-full w-full flex-col bg-[#F4F1EA] text-[#1C2026]">
      <header className="flex shrink-0 items-center justify-between border-b border-[#1C2026]/12 bg-[#FAF8F4] px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={currentRoom ? onLeaveRoom : onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-1.5 text-sm font-medium text-[#1C2026] hover:bg-[#EAE5DA] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{currentRoom ? 'Rời phòng' : 'Quay lại'}</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[#1C2026] sm:text-2xl">
              {currentRoom ? `Phòng ${currentRoom.name}` : 'Chơi Local qua Điểm Phát Sóng'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-[#4B5563]">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className={`h-4 w-4 ${wsConnected ? 'text-[#059669]' : 'text-[#D97706]'}`} />
            <span>{wsConnected ? 'Đã kết nối máy chủ Local' : 'Đang kết nối lại...'}</span>
          </span>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA] transition-colors whitespace-nowrap shrink-0"
          >
            <QrCode className="h-4 w-4" />
            <span>Mã QR Kết Nối</span>
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="mx-auto mt-3 flex w-full max-w-5xl items-center justify-between rounded-lg border border-[#D93829]/30 bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#991B1B]">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={onClearError}
            className="ml-4 font-semibold underline hover:no-underline"
          >
            Đóng
          </button>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 overflow-y-auto p-5 sm:p-8 lg:grid lg:grid-cols-12">
        {currentRoom ? (
          <>
            <section className="flex flex-col gap-5 lg:col-span-7">
              <div className="rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C2026]/10 pb-4">
                  <div>
                    <p className="text-xs font-medium text-[#6B7280]">Mã phòng Local</p>
                    <p className="font-mono-tabular text-3xl font-bold tracking-wider text-[#1C2026]">
                      {currentRoom.code}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[#4B5563]">
                    <span>{currentRoom.playerCount}/4 xe tăng</span>
                    <span aria-hidden="true">·</span>
                    <span>Đích {currentRoom.targetScore} điểm</span>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const p = currentRoom.players[slotIdx];
                    if (!p) {
                      return (
                        <div
                          key={slotIdx}
                          className="flex h-20 items-center justify-between rounded-lg border border-dashed border-[#1C2026]/20 bg-[#F4F1EA]/60 px-4 text-sm text-[#6B7280]"
                        >
                          <span>Chỗ trống #{slotIdx + 1}</span>
                          {isHost && (
                            <button
                              type="button"
                              onClick={onAddBot}
                              className="inline-flex items-center gap-1 rounded-md border border-[#1C2026]/15 bg-white px-2.5 py-1 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Thêm Bot</span>
                            </button>
                          )}
                        </div>
                      );
                    }

                    const pal = TANK_PALETTES[p.color];
                    const skinMeta = TANK_SKINS.find((s) => s.id === p.skinId);
                    const isMe = p.id === myPlayerId;
                    return (
                      <div
                        key={p.id}
                        className="flex h-20 items-center justify-between rounded-lg border border-[#1C2026]/15 bg-white px-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <PlayerAvatar avatarId={p.avatarId} size={38} />
                            <span
                              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#1C2026]/15 bg-white shadow-xs"
                              title={pal.label}
                            >
                              <TankIcon color={p.color} size={13} />
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#1C2026]">
                              {p.name} {isMe ? '(Bạn)' : ''}
                            </p>
                            <p className="truncate text-xs text-[#6B7280]">
                              {p.isHost ? 'Chủ phòng' : p.isBot ? 'Bot AI' : 'Người chơi'}
                              {skinMeta ? ` · ${skinMeta.name}` : ''}
                            </p>
                          </div>
                        </div>

                        {isHost && p.isBot && (
                          <button
                            type="button"
                            onClick={() => onRemoveBot(p.id)}
                            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#D93829] transition-colors"
                            aria-label={`Xóa ${p.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#1C2026]/10 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#4B5563]">
                      <span>Điểm thắng:</span>
                      <select
                        disabled={!isHost}
                        value={createConfig.targetScore}
                        onChange={(e) => {
                          const next = { ...createConfig, targetScore: Number(e.target.value) };
                          setCreateConfig(next);
                          onUpdateConfig(next);
                        }}
                        className="rounded-md border border-[#1C2026]/20 bg-white px-2 py-1 text-xs font-semibold text-[#1C2026] disabled:opacity-60"
                      >
                        <option value={3}>3 điểm</option>
                        <option value={5}>5 điểm</option>
                        <option value={10}>10 điểm</option>
                      </select>
                    </label>

                    <label className="flex items-center gap-2 text-xs font-medium text-[#4B5563]">
                      <span>Bản đồ:</span>
                      <select
                        disabled={!isHost}
                        value={createConfig.mazeScale}
                        onChange={(e) => {
                          const next = {
                            ...createConfig,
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
                  </div>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={onStartMatch}
                      disabled={currentRoom.playerCount < 2}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#D93829] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Bắt Đầu Trận Đấu</span>
                    </button>
                  ) : (
                    <p className="text-sm font-medium text-[#4B5563]">
                      Đang chờ chủ phòng bắt đầu trận...
                    </p>
                  )}
                </div>
              </div>
            </section>

            <aside className="flex flex-col gap-4 lg:col-span-5">
              <div className="rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-5">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Mời Bạn Qua Wi-Fi
                </h2>

                <div className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-[#1C2026]/10 bg-white p-4">
                  <QrCodeSvg value={shareUrl} size={160} />
                  <p className="font-mono-tabular text-xs font-medium text-[#4B5563] break-all text-center">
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
            <section className="flex flex-col gap-5 lg:col-span-5">
              <div className="rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-5">
                <label className="block text-xs font-semibold text-[#4B5563]">
                  Tên hiển thị của bạn
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => onPlayerNameChange(e.target.value)}
                    placeholder="Nhập tên chiến binh..."
                    className="mt-1.5 w-full rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2 text-sm font-medium text-[#1C2026] focus:border-[#D93829] focus:outline-none"
                  />
                </label>

                <div className="mt-5 border-t border-[#1C2026]/10 pt-4">
                  <h2 className="font-display text-lg font-bold text-[#1C2026]">
                    Tạo Phòng Chơi Mới
                  </h2>
                  <div className="mt-3 flex flex-col gap-3">
                    <input
                      type="text"
                      maxLength={26}
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="Tên phòng (vd: Chiến trường B2)"
                      className="w-full rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2 text-sm text-[#1C2026] focus:border-[#D93829] focus:outline-none"
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-xs font-medium text-[#4B5563]">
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
                        </select>
                      </label>

                      <label className="text-xs font-medium text-[#4B5563]">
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
                    </div>

                    <button
                      type="button"
                      onClick={() => onCreateRoom(roomName, createConfig)}
                      className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D93829] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C] transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tạo Phòng Local</span>
                    </button>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#1C2026]/10 pt-4">
                  <p className="text-xs font-semibold text-[#4B5563]">Vào nhanh bằng mã phòng</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (joinCode.trim()) onJoinRoom(joinCode.trim());
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="Nhập mã 4 số..."
                      className="font-mono-tabular flex-1 rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2 text-sm font-semibold text-[#1C2026] focus:border-[#1C2026] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-[#1C2026]/20 bg-[#1C2026] px-4 py-2 text-sm font-semibold text-white hover:bg-[#374151] transition-colors whitespace-nowrap"
                    >
                      Vào Phòng
                    </button>
                  </form>
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#1C2026]">
                  Phòng Đang Mở
                </h2>
                <button
                  type="button"
                  onClick={onRefreshNetwork}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1C2026]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Quét lại</span>
                </button>
              </div>

              <div className="flex flex-col gap-3">
                {allRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1C2026]/20 bg-[#FAF8F4] px-6 py-12 text-center">
                    <Users className="h-8 w-8 text-[#9CA3AF]" />
                    <p className="mt-3 text-sm font-semibold text-[#1C2026]">
                      Chưa có phòng nào đang mở
                    </p>
                  </div>
                ) : (
                  allRooms.map((rm) => {
                    const isJoinable = rm.phase === 'WAITING' && rm.playerCount < rm.maxPlayers;
                    return (
                      <div
                        key={`${rm.sourceUrl ?? 'local'}_${rm.id}`}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1C2026]/12 bg-white px-5 py-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5">
                            <h3 className="truncate font-display text-base font-bold text-[#1C2026]">
                              {rm.name}
                            </h3>
                            <span className="font-mono-tabular text-xs font-bold text-[#4B5563]">
                              #{rm.code}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                            <span>Chủ phòng: {rm.hostName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              {rm.playerCount}/{rm.maxPlayers} người chơi
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {rm.phase === 'WAITING' ? 'Đang chờ' : 'Đang thi đấu'}
                            </span>
                            {rm.isExternalPeer && rm.sourceUrl && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Máy LAN: {rm.sourceUrl}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {rm.isExternalPeer && rm.sourceUrl ? (
                          <a
                            href={`${rm.sourceUrl}/?room=${rm.code}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                          >
                            <span>Chuyển sang phòng</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={!isJoinable}
                            onClick={() => onJoinRoom(rm.code)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C2026] px-4 py-2 text-xs font-bold text-white hover:bg-[#374151] disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap"
                          >
                            <span>{isJoinable ? 'Vào Phòng' : rm.playerCount >= rm.maxPlayers ? 'Đã Đầy' : 'Đang Đấu'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-auto rounded-xl border border-[#1C2026]/12 bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1C2026]">
                      Địa chỉ Hotspot
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-sm font-bold text-[#2563EB]">
                      {primaryHotspotUrl}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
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
              <p className="font-mono-tabular text-xs font-semibold text-[#1C2026] break-all text-center">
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
