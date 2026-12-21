import { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  DoorOpen,
  LogIn,
  Plus,
  QrCode,
  Radio,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import {
  MAZE_THEME_OPTIONS,
  type MatchConfig,
  type MazeThemeSelection,
} from '../shared/gameTypes.ts';
import { normalize, capacity } from '../p2p/protocol.ts';
import type { P2PClient, Phase } from '../p2p/P2PClient.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { QrCodeSvg } from './QrCodeSvg.tsx';
import { QrScannerModal } from './QrScannerModal.tsx';

const DEFAULT_HOST_URL = 'http://192.168.43.1:3000/';
const HOST_URL_STORAGE_KEY = 'mr_thank_host_url';
const SHARED_ROOM_CODE = 'MRTHNK';

function normalizeHostUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname) return null;
    return `${u.origin}/`;
  } catch {
    return null;
  }
}

const label: Record<Phase, string> = {
  DISCONNECTED: 'Chưa kết nối',
  CONNECTING: 'Đang kết nối…',
  IN_LOBBY: 'Chờ người chơi',
  WAITING: 'Đang vào phòng…',
  NEGOTIATING: 'Đang kết nối WebRTC…',
  CONNECTED: 'Đã kết nối',
  STARTING: 'Đang bắt đầu…',
  PLAYING: 'Đang chơi',
  RECONNECTING: 'Đang kết nối lại…',
  ENDED: 'Kết thúc',
  ERROR: 'Mất kết nối',
};

const button =
  'flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-display font-bold disabled:opacity-40 transition-colors ';
const red = button + 'bg-[#D93829] text-white hover:bg-[#B91C1C]';
const dark = button + 'bg-[#1C2026] text-white hover:bg-stone-700';
const light = button + 'bg-white border border-black/15 hover:bg-stone-100';

export function P2PLobby({
  session: s,
  error,
  back,
  connect,
  connectOfflineGuest,
  playerProfile,
  allowMapSelection = false,
  defaultMapTheme = 'random',
}: {
  session: P2PClient | null;
  error: string;
  back: () => void;
  connect: (config: MatchConfig, code?: string) => void;
  connectOfflineGuest: (offerToken: string) => void;
  playerProfile?: { name: string; avatarId: string; skinId: string };
  allowMapSelection?: boolean;
  defaultMapTheme?: MazeThemeSelection;
}) {
  const [joinInput, setJoinInput] = useState('');
  const [replyInput, setReplyInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [showQr, setShowQr] = useState(false);
  const [showHostEditor, setShowHostEditor] = useState(false);
  const [hostUrl, setHostUrl] = useState(() => {
    try {
      const saved = localStorage.getItem(HOST_URL_STORAGE_KEY);
      return (saved && normalizeHostUrl(saved)) || DEFAULT_HOST_URL;
    } catch {
      return DEFAULT_HOST_URL;
    }
  });
  const [hostDraft, setHostDraft] = useState(hostUrl);
  const [invalid, setInvalid] = useState(false);
  const [localError, setLocalError] = useState('');
  const [scanTarget, setScanTarget] = useState<'offer' | 'answer' | null>(null);
  const [config, setConfig] = useState<MatchConfig>({
    targetScore: 5,
    mazeScale: 'standard',
    gameMode: 'classic',
    powerUpsEnabled: true,
    friendlyFire: true,
    mapTheme: defaultMapTheme,
  });

  const isLocalHostServer =
    typeof location !== 'undefined' &&
    (location.search.includes('auto=1') ||
      (location.protocol === 'http:' &&
        location.hostname !== 'localhost' &&
        location.hostname !== '127.0.0.1'));

  const autoParams = new URLSearchParams({ auto: '1' });
  if (playerProfile?.name) autoParams.set('name', playerProfile.name);
  if (playerProfile?.avatarId) autoParams.set('avatar', playerProfile.avatarId);
  if (playerProfile?.skinId) autoParams.set('skin', playerProfile.skinId);
  const sharedRoomHref = `${hostUrl}?${autoParams.toString()}`;

  const saveHostUrl = () => {
    const valid = normalizeHostUrl(hostDraft);
    if (!valid) {
      setLocalError('Địa chỉ máy chủ không hợp lệ (ví dụ: 192.168.43.1:3000).');
      return;
    }
    setLocalError('');
    setHostUrl(valid);
    setHostDraft(valid);
    setShowHostEditor(false);
    try {
      localStorage.setItem(HOST_URL_STORAGE_KEY, valid);
    } catch {
      // Ignore storage error
    }
  };

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      window.prompt('Sao chép mã kết nối', value);
    }
  };

  const handleJoinSubmit = (raw: string) => {
    const trimmed = raw.trim();
    const compact = trimmed.replace(/\s+/g, '');
    setLocalError('');
    setInvalid(false);

    if (compact.startsWith('M1') || compact.startsWith('MT1')) {
      connectOfflineGuest(compact);
      return;
    }

    const code6 = normalize(trimmed);
    if (code6.length !== 6) {
      setInvalid(true);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLocalError('Đang offline — hãy dán mã M1… hoặc quét QR.');
      return;
    }
    connect(config, code6);
  };

  const handleHostAnswerSubmit = async (token: string) => {
    if (!s) return;
    setLocalError('');
    try {
      await s.acceptOfflineAnswer(token);
      setReplyInput('');
      setShowQr(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Mã phản hồi không hợp lệ.');
    }
  };

  return (
    <div className="h-full overflow-auto bg-[#F4F1EA] p-4 sm:p-8">
      <div className="mx-auto max-w-lg pb-12">
        <button className="flex items-center gap-2 py-3 text-sm font-bold" onClick={back}>
          <ArrowLeft size={18} />
          Màn hình chính
        </button>

        <section className="mt-2 flex flex-col gap-4 rounded-2xl border border-black/15 bg-[#FAF8F4] p-5 shadow-sm sm:p-7">
          <h1 className="font-display flex items-center gap-3 text-2xl font-bold">
            <Radio className="text-[#D93829]" />
            Đấu LAN P2P
          </h1>

          {(localError || error || s?.warning) && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700"
              role="alert"
            >
              {localError || error || s?.warning}
            </p>
          )}

          {!s ? (
            <>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  {isLocalHostServer ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError('');
                        connect(config, SHARED_ROOM_CODE);
                      }}
                      className={
                        button +
                        'flex-1 border border-emerald-700/20 bg-emerald-600 py-3 text-sm text-white hover:bg-emerald-700'
                      }
                    >
                      <DoorOpen size={18} />
                      Vào room có sẵn
                    </button>
                  ) : (
                    <>
                      <a
                        href={sharedRoomHref}
                        className={
                          button +
                          'flex-1 border border-emerald-700/20 bg-emerald-600 py-3 text-sm text-white hover:bg-emerald-700'
                        }
                      >
                        <DoorOpen size={18} />
                        Vào room có sẵn
                      </a>
                      <button
                        type="button"
                        aria-label="Đổi địa chỉ máy chủ"
                        title="Đổi địa chỉ máy chủ"
                        onClick={() => {
                          setHostDraft(hostUrl);
                          setShowHostEditor((v) => !v);
                        }}
                        className={light + ' shrink-0 px-3.5'}
                      >
                        <Settings size={18} />
                      </button>
                    </>
                  )}
                </div>

                {showHostEditor && !isLocalHostServer && (
                  <form
                    className="flex gap-2 rounded-xl border border-black/15 bg-white p-2.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveHostUrl();
                    }}
                  >
                    <input
                      aria-label="Địa chỉ máy host"
                      value={hostDraft}
                      onChange={(e) => setHostDraft(e.target.value)}
                      placeholder="192.168.43.1:3000"
                      className="min-w-0 flex-1 rounded-lg border border-black/15 px-3 py-2 font-mono text-xs"
                    />
                    <button type="submit" className={dark + ' shrink-0 px-3.5 py-2 text-xs'}>
                      Lưu
                    </button>
                  </form>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm font-bold">
                <label>
                  Điểm thắng
                  <select
                    className="mt-1 block w-full rounded-lg border border-black/15 bg-white p-3"
                    value={config.targetScore}
                    onChange={(e) => setConfig({ ...config, targetScore: +e.target.value })}
                  >
                    {[3, 5, 10].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Kích thước
                  <select
                    className="mt-1 block w-full rounded-lg border border-black/15 bg-white p-3"
                    value={config.mazeScale}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        mazeScale: e.target.value as MatchConfig['mazeScale'],
                      })
                    }
                  >
                    <option value="compact">Nhỏ</option>
                    <option value="standard">Tiêu chuẩn</option>
                    <option value="large">Lớn</option>
                  </select>
                </label>
                {allowMapSelection && (
                  <label className="col-span-2">
                    Bản đồ đặc biệt
                    <select
                      className="mt-1 block w-full rounded-lg border border-black/15 bg-white p-3"
                      value={config.mapTheme ?? 'random'}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          mapTheme: e.target.value as MazeThemeSelection,
                        })
                      }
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
                className={red}
                onClick={() => {
                  setLocalError('');
                  setInvalid(false);
                  connect(config);
                }}
              >
                <Plus size={18} />
                Tạo phòng P2P
              </button>

              <div className="flex items-center gap-3 text-xs font-bold text-stone-500">
                <hr className="flex-1 border-black/15" />
                HOẶC
                <hr className="flex-1 border-black/15" />
              </div>

              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleJoinSubmit(joinInput);
                }}
              >
                <input
                  aria-label="Mã phòng hoặc mã mời"
                  className="rounded-xl border border-black/20 bg-white p-3 text-center font-mono text-base font-bold tracking-wide"
                  placeholder="Mã phòng hoặc M1…"
                  autoComplete="off"
                  value={joinInput}
                  onChange={(e) => {
                    setInvalid(false);
                    setLocalError('');
                    setJoinInput(e.target.value);
                  }}
                />
                {invalid && (
                  <small className="text-red-700">Mã phòng không hợp lệ.</small>
                )}
                <div className="flex gap-2">
                  <button type="submit" className={dark + ' flex-1'}>
                    <LogIn size={18} />
                    Vào phòng P2P
                  </button>
                  <button
                    type="button"
                    aria-label="Quét mã QR"
                    title="Quét mã QR mời"
                    onClick={() => {
                      setLocalError('');
                      setScanTarget('offer');
                    }}
                    className={light + ' shrink-0 px-3.5'}
                  >
                    <Camera size={18} />
                  </button>
                </div>
              </form>
            </>
          ) : s.offline ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-emerald-700" role="status">
                  {label[s.state]}
                </p>
                <span className="rounded-md bg-[#EAE5DA] px-2 py-0.5 text-[11px] font-bold text-stone-700">
                  Trực tiếp Offline
                </span>
              </div>

              {s.host && (
                <p className="text-xs font-semibold text-stone-600">
                  Cổ điển · Đích {s.config.targetScore} ·{' '}
                  {{ compact: 'Nhỏ', standard: 'Tiêu chuẩn', large: 'Lớn' }[s.config.mazeScale]}
                </p>
              )}

              <h2 className="flex items-center gap-2 font-bold">
                <Users size={19} />
                Người chơi {s.members.length}/{capacity}
              </h2>

              <div className="flex flex-col">
                {s.members.map((m, i) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center gap-2 border-t border-black/10 py-2.5"
                  >
                    <PlayerAvatar avatarId={m.avatarId} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">
                        {m.name} {s.id === m.id ? '(Bạn)' : ''}
                      </div>
                      <small
                        className={
                          m.status === 'ready' ? 'font-semibold text-emerald-700' : 'text-stone-500'
                        }
                      >
                        {!i
                          ? 'Chủ phòng'
                          : m.status === 'ready'
                            ? 'Đã kết nối trực tiếp ✓'
                            : 'Đang ghép WebRTC…'}
                      </small>
                    </div>
                    {s.host && i > 0 && (
                      <button
                        type="button"
                        aria-label="Xóa người chơi"
                        onClick={() => s.remove(m.id)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-200 hover:text-red-700"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {s.host ? (
                <>
                  {s.preparingSignal && (
                    <p className="rounded-xl border border-black/10 bg-white p-3 text-center text-sm font-semibold text-stone-600">
                      Đang tạo mã mời trực tiếp…
                    </p>
                  )}

                  {!s.preparingSignal && s.pendingOfferToken && (
                    <div className="flex flex-col gap-3 rounded-xl border border-black/15 bg-white p-4">
                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-bold text-[#1C2026]">
                          1. Mã mời
                        </p>
                        <textarea
                          readOnly
                          rows={2}
                          value={s.pendingOfferToken}
                          onFocus={(e) => e.currentTarget.select()}
                          className="w-full rounded-lg border border-black/15 bg-[#FAF8F4] p-2 font-mono text-[11px] text-stone-700"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void copyText(s.pendingOfferToken, 'offer')}
                            className={dark + ' flex-1 py-2.5 text-sm'}
                          >
                            {copiedKey === 'offer' ? <Check size={16} /> : <Copy size={16} />}
                            {copiedKey === 'offer' ? 'Đã sao chép' : 'Sao chép mã'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowQr((v) => !v)}
                            className={light + ' shrink-0 py-2.5 text-sm'}
                          >
                            <QrCode size={16} />
                            {showQr ? 'Ẩn QR' : 'QR'}
                          </button>
                        </div>
                        {showQr && (
                          <div className="mt-1 flex justify-center">
                            <QrCodeSvg
                              value={s.pendingOfferToken}
                              size={232}
                              level="L"
                              className="h-auto w-full max-w-[232px] rounded-lg border border-black/10"
                            />
                          </div>
                        )}
                      </div>

                      <hr className="border-black/10" />

                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-bold text-[#1C2026]">
                          2. Mã phản hồi
                        </p>
                        <div className="flex gap-2">
                          <input
                            value={replyInput}
                            onChange={(e) => setReplyInput(e.target.value)}
                            placeholder="Dán mã M2..."
                            className="min-w-0 flex-1 rounded-lg border border-black/15 px-3 py-2 font-mono text-xs"
                          />
                          <button
                            type="button"
                            aria-label="Quét QR phản hồi"
                            title="Quét QR phản hồi"
                            onClick={() => {
                              setLocalError('');
                              setScanTarget('answer');
                            }}
                            className={light + ' shrink-0 px-3 py-2'}
                          >
                            <Camera size={17} />
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={!replyInput.trim()}
                          className={dark + ' py-2.5 text-sm'}
                          onClick={() => void handleHostAnswerSubmit(replyInput.trim())}
                        >
                          Xác nhận kết nối
                        </button>
                      </div>

                      {s.members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => s.cancelOfflineInvite()}
                          className="text-xs font-semibold text-stone-500 underline"
                        >
                          Hủy mã mời đang chờ
                        </button>
                      )}
                    </div>
                  )}

                  {!s.preparingSignal && !s.pendingOfferToken && s.members.length < capacity && (
                    <button
                      type="button"
                      className={light}
                      onClick={() => {
                        setShowQr(false);
                        void s.createOfflineInvite();
                      }}
                    >
                      <Plus size={18} />
                      Mời thêm người chơi
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!s.canStart}
                    className={red}
                    onClick={() => s.start()}
                  >
                    Bắt đầu trận
                  </button>
                </>
              ) : (
                <>
                  {s.preparingSignal && (
                    <p className="rounded-xl border border-black/10 bg-white p-3 text-center text-sm font-semibold text-stone-600">
                      Đang tạo mã phản hồi…
                    </p>
                  )}

                  {!s.preparingSignal && s.state !== 'CONNECTED' && s.answerToken && (
                    <div className="flex flex-col gap-2.5 rounded-xl border border-black/15 bg-white p-4">
                      <p className="text-sm font-bold text-[#1C2026]">
                        Mã phản hồi
                      </p>
                      <textarea
                        readOnly
                        rows={2}
                        value={s.answerToken}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full rounded-lg border border-black/15 bg-[#FAF8F4] p-2 font-mono text-[11px] text-stone-700"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void copyText(s.answerToken, 'answer')}
                          className={dark + ' flex-1 py-2.5 text-sm'}
                        >
                          {copiedKey === 'answer' ? <Check size={16} /> : <Copy size={16} />}
                          {copiedKey === 'answer' ? 'Đã sao chép' : 'Sao chép mã phản hồi'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowQr((v) => !v)}
                          className={light + ' shrink-0 py-2.5 text-sm'}
                        >
                          <QrCode size={16} />
                          {showQr ? 'Ẩn QR' : 'QR'}
                        </button>
                      </div>
                      {showQr && (
                        <div className="mt-1 flex justify-center">
                          <QrCodeSvg
                            value={s.answerToken}
                            size={232}
                            level="L"
                            className="h-auto w-full max-w-[232px] rounded-lg border border-black/10"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {s.state === 'CONNECTED' && (
                    <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-bold text-emerald-800">
                      Đã kết nối · Chờ bắt đầu
                    </p>
                  )}
                </>
              )}

              <button className={light} onClick={() => s.close()}>
                {s.host ? 'Đóng phòng' : 'Rời phòng'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-emerald-700" role="status">
                {label[s.state]}
              </p>
              {s.code && (
                <>
                  <div className="flex items-center justify-between rounded-xl border border-black/10 bg-white p-3">
                    <strong
                      data-testid="code"
                      className="select-all font-mono text-2xl tracking-widest"
                    >
                      {s.code}
                    </strong>
                    <button
                      aria-label="Sao chép mã"
                      className="p-2"
                      onClick={() => void copyText(s.code, 'code')}
                    >
                      {copiedKey === 'code' ? <Check /> : <Copy size={20} />}
                    </button>
                  </div>
                  {s.host && (
                    <p className="text-sm font-semibold">
                      Cổ điển · Đích {s.config.targetScore} ·{' '}
                      {{ compact: 'Nhỏ', standard: 'Tiêu chuẩn', large: 'Lớn' }[s.config.mazeScale]}
                    </p>
                  )}
                  <h2 className="flex items-center gap-2 font-bold">
                    <Users size={19} />
                    Người chơi {s.members.length}/{capacity}
                  </h2>
                  {s.members.map((m, i) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center gap-2 border-t border-black/10 pt-3"
                    >
                      <PlayerAvatar avatarId={m.avatarId} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold">
                          {m.name} {s.id === m.id ? '(Bạn)' : ''}
                        </div>
                        <small>
                          {!i
                            ? 'Chủ phòng'
                            : m.status === 'pending'
                              ? 'Chờ duyệt'
                              : m.status === 'ready'
                                ? 'Sẵn sàng'
                                : 'Đang nối…'}
                        </small>
                      </div>
                      {s.host && m.status === 'pending' && (
                        <div className="flex gap-1 text-xs">
                          <button className={light} onClick={() => s.remove(m.id)}>
                            Từ chối
                          </button>
                          <button className={red} onClick={() => s.accept(m.id)}>
                            Duyệt
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {s.host && (
                    <button disabled={!s.canStart} className={red} onClick={() => s.start()}>
                      Bắt đầu trận
                    </button>
                  )}
                </>
              )}
              <button className={light} onClick={() => s.close()}>
                {s.host ? 'Đóng phòng' : 'Rời phòng'}
              </button>
            </>
          )}
        </section>
      </div>

      {scanTarget === 'offer' && (
        <QrScannerModal
          title="Quét QR mời"
          hint="Hướng camera vào mã QR Bước 1 trên màn hình chủ phòng."
          onScan={(value) => {
            setScanTarget(null);
            connectOfflineGuest(value);
          }}
          onClose={() => setScanTarget(null)}
        />
      )}

      {scanTarget === 'answer' && (
        <QrScannerModal
          title="Quét QR phản hồi"
          hint="Hướng camera vào mã QR phản hồi trên màn hình máy bạn."
          onScan={(value) => {
            setScanTarget(null);
            void handleHostAnswerSubmit(value);
          }}
          onClose={() => setScanTarget(null)}
        />
      )}
    </div>
  );
}

export function P2PBadge({ session: s }: { session: P2PClient }) {
  const rtt = Math.max(-1, ...Array.from(s.peers.values(), (p) => p.rtt ?? -1));
  return (
    <details className="relative rounded-lg border border-black/15 bg-[#FAF8F4] px-2 py-1.5 text-xs font-bold">
      <summary
        className={
          s.state === 'RECONNECTING' || rtt > 150
            ? 'text-red-700'
            : rtt > 70
              ? 'text-amber-700'
              : 'text-emerald-700'
        }
      >
        P2P {s.host ? '· Host' : ''}{' '}
        {s.state === 'RECONNECTING' ? label[s.state] : rtt >= 0 ? `· ${rtt} ms` : '✓'}
      </summary>
      <pre className="absolute top-full right-0 z-50 mt-2 max-h-[55vh] max-w-[76vw] overflow-auto rounded-lg bg-stone-900 p-3 text-[11px] text-white">
        {JSON.stringify(s.stats, null, 2)}
      </pre>
    </details>
  );
}
