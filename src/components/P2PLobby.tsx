import { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  LogIn,
  Plus,
  QrCode,
  Radio,
  Trash2,
  Users,
  Wifi,
} from 'lucide-react';
import type { MatchConfig } from '../shared/gameTypes.ts';
import { normalize, capacity } from '../p2p/protocol.ts';
import type { P2PClient, Phase } from '../p2p/P2PClient.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
import { QrCodeSvg } from './QrCodeSvg.tsx';
import { QrScannerModal } from './QrScannerModal.tsx';

const label: Record<Phase, string> = {
  DISCONNECTED: 'Chưa kết nối',
  CONNECTING: 'Đang nối máy chủ LAN…',
  IN_LOBBY: 'Chờ người chơi',
  WAITING: 'Chờ chủ phòng duyệt…',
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

type LobbyMode = 'offline' | 'server';

export function P2PLobby({
  session: s,
  error,
  back,
  connect,
  connectOfflineHost,
  connectOfflineGuest,
}: {
  session: P2PClient | null;
  error: string;
  back: () => void;
  connect: (config: MatchConfig, code?: string) => void;
  connectOfflineHost: (config: MatchConfig) => void;
  connectOfflineGuest: (offerToken: string) => void;
}) {
  const [mode, setMode] = useState<LobbyMode>('offline');
  const [code, setCode] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [invalid, validate] = useState(false);
  const [localError, setLocalError] = useState('');
  const [scanTarget, setScanTarget] = useState<'offer' | 'answer' | null>(null);
  const [config, setConfig] = useState<MatchConfig>({
    targetScore: 5,
    mazeScale: 'standard',
    gameMode: 'classic',
    powerUpsEnabled: true,
    friendlyFire: true,
  });

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      window.prompt('Sao chép mã kết nối', value);
    }
  };

  const handleHostAnswerSubmit = async (token: string) => {
    if (!s) return;
    setLocalError('');
    try {
      await s.acceptOfflineAnswer(token);
      setPasteText('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Mã phản hồi không hợp lệ.');
    }
  };

  const isServerError =
    !!error && (error.includes('máy chủ') || error.includes('không phản hồi'));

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
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">
              <p>{localError || error || s?.warning}</p>
              {!s && isServerError && mode === 'server' && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setMode('offline');
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#D93829] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <QrCode size={14} />
                  Chuyển sang Offline (QR) không cần máy chủ
                </button>
              )}
            </div>
          )}

          {!s ? (
            <>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-black/10 bg-[#EAE5DA] p-1 text-xs font-bold sm:text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setMode('offline');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 transition-colors ${
                    mode === 'offline' ? 'bg-white text-[#1C2026] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <QrCode size={16} className={mode === 'offline' ? 'text-[#D93829]' : ''} />
                  Offline (QR)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    setMode('server');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 transition-colors ${
                    mode === 'server' ? 'bg-white text-[#1C2026] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <Wifi size={16} className={mode === 'server' ? 'text-[#2563EB]' : ''} />
                  Mã 6 ký tự
                </button>
              </div>

              {mode === 'offline' ? (
                <>
                  <p className="text-sm text-stone-600">
                    Kết nối trực tiếp WebRTC qua Wi-Fi, Hotspot hoặc <strong>ESP32 AP</strong> mà{' '}
                    <strong>không cần Internet và không cần máy chủ</strong>.
                  </p>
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
                      Bản đồ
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
                  </div>

                  <button
                    type="button"
                    className={red}
                    onClick={() => {
                      setLocalError('');
                      connectOfflineHost(config);
                    }}
                  >
                    <Plus size={18} />
                    Tạo phòng Offline (QR)
                  </button>

                  <div className="flex items-center gap-3 text-xs font-bold text-stone-500">
                    <hr className="flex-1 border-black/15" />
                    HOẶC VÀO PHÒNG
                    <hr className="flex-1 border-black/15" />
                  </div>

                  <button
                    type="button"
                    className={dark}
                    onClick={() => {
                      setLocalError('');
                      setScanTarget('offer');
                    }}
                  >
                    <Camera size={18} />
                    Quét QR mời từ chủ phòng
                  </button>

                  <details className="rounded-xl border border-black/10 bg-white p-3 text-xs">
                    <summary className="cursor-pointer font-bold text-stone-700">
                      Không quét được QR? Dán mã mời (MT1…)
                    </summary>
                    <div className="mt-2 flex flex-col gap-2">
                      <textarea
                        rows={3}
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder="Dán mã bắt đầu bằng MT1..."
                        className="w-full rounded-lg border border-black/15 p-2 font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={!pasteText.trim()}
                        className={dark + ' py-2 text-sm'}
                        onClick={() => {
                          setLocalError('');
                          connectOfflineGuest(pasteText.trim());
                        }}
                      >
                        <LogIn size={16} />
                        Vào bằng mã mời
                      </button>
                    </div>
                  </details>
                </>
              ) : (
                <>
                  <p className="text-sm text-stone-600">
                    Dùng mã phòng 6 ký tự (cần truy cập được máy chủ tín hiệu LAN/Internet).
                  </p>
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
                      Bản đồ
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
                  </div>
                  <button className={red} onClick={() => connect(config)}>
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
                      if (code.length !== 6) return validate(true);
                      connect(config, code);
                    }}
                  >
                    <input
                      aria-label="Mã phòng"
                      className="rounded-xl border border-black/20 bg-white p-3 text-center font-mono text-xl font-bold tracking-widest"
                      placeholder="MÃ PHÒNG"
                      autoComplete="off"
                      value={code}
                      onChange={(e) => {
                        validate(false);
                        setCode(normalize(e.target.value));
                      }}
                    />
                    {invalid && (
                      <small className="text-red-700">Nhập 6 ký tự, không gồm O, I, 0, 1.</small>
                    )}
                    <button className={dark}>
                      <LogIn size={18} />
                      Vào phòng P2P
                    </button>
                  </form>
                </>
              )}
            </>
          ) : s.offline ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-emerald-700" role="status">
                  {label[s.state]}
                </p>
                <span className="rounded-md bg-[#EAE5DA] px-2 py-0.5 text-[11px] font-bold text-stone-700">
                  Offline QR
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
                      <small className={m.status === 'ready' ? 'text-emerald-700 font-semibold' : 'text-stone-500'}>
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
                    <p className="rounded-xl bg-white p-4 text-center text-sm font-semibold text-stone-600 border border-black/10">
                      Đang tạo mã QR kết nối nội bộ…
                    </p>
                  )}

                  {!s.preparingSignal && s.pendingOfferToken && (
                    <div className="flex flex-col gap-3 rounded-xl border border-black/15 bg-white p-4">
                      <div className="text-center">
                        <p className="text-sm font-bold text-[#1C2026]">
                          Bước 1: Cho máy bạn quét mã QR này
                        </p>
                        <div className="mt-2.5 flex justify-center">
                          <QrCodeSvg
                            value={s.pendingOfferToken}
                            size={240}
                            level="L"
                            className="h-auto w-full max-w-[240px] rounded-lg border border-black/10"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(s.pendingOfferToken, 'offer')}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                        >
                          {copiedKey === 'offer' ? <Check size={14} /> : <Copy size={14} />}
                          {copiedKey === 'offer' ? 'Đã chép mã mời' : 'Sao chép mã mời (MT1)'}
                        </button>
                      </div>

                      <hr className="border-black/10" />

                      <div className="flex flex-col gap-2">
                        <p className="text-center text-sm font-bold text-[#1C2026]">
                          Bước 2: Quét mã QR phản hồi từ máy bạn
                        </p>
                        <button
                          type="button"
                          className={dark}
                          onClick={() => {
                            setLocalError('');
                            setScanTarget('answer');
                          }}
                        >
                          <Camera size={18} />
                          Quét QR phản hồi
                        </button>
                        <details className="text-xs">
                          <summary className="cursor-pointer font-semibold text-stone-600">
                            Dán mã phản hồi (MT2…)
                          </summary>
                          <div className="mt-2 flex flex-col gap-2">
                            <textarea
                              rows={2}
                              value={pasteText}
                              onChange={(e) => setPasteText(e.target.value)}
                              placeholder="Dán mã bắt đầu bằng MT2..."
                              className="w-full rounded-lg border border-black/15 p-2 font-mono text-[11px]"
                            />
                            <button
                              type="button"
                              disabled={!pasteText.trim()}
                              className={light + ' py-2 text-xs'}
                              onClick={() => void handleHostAnswerSubmit(pasteText.trim())}
                            >
                              Xác nhận mã phản hồi
                            </button>
                          </div>
                        </details>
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
                    <button type="button" className={light} onClick={() => void s.createOfflineInvite()}>
                      <Plus size={18} />
                      Mời thêm người chơi (QR)
                    </button>
                  )}

                  <button type="button" disabled={!s.canStart} className={red} onClick={() => s.start()}>
                    Bắt đầu trận
                  </button>
                </>
              ) : (
                <>
                  {s.preparingSignal && (
                    <p className="rounded-xl border border-black/10 bg-white p-4 text-center text-sm font-semibold text-stone-600">
                      Đang tạo mã QR phản hồi…
                    </p>
                  )}

                  {!s.preparingSignal && s.state !== 'CONNECTED' && s.answerToken && (
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-black/15 bg-white p-4 text-center">
                      <p className="text-sm font-bold text-[#1C2026]">
                        Đưa mã QR này cho chủ phòng quét
                      </p>
                      <QrCodeSvg
                        value={s.answerToken}
                        size={240}
                        level="L"
                        className="h-auto w-full max-w-[240px] rounded-lg border border-black/10"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(s.answerToken, 'answer')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-black/15 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                      >
                        {copiedKey === 'answer' ? <Check size={14} /> : <Copy size={14} />}
                        {copiedKey === 'answer' ? 'Đã chép mã phản hồi' : 'Sao chép mã phản hồi (MT2)'}
                      </button>
                      <p className="text-xs text-stone-500">
                        Chờ chủ phòng quét mã và hoàn tất kết nối trực tiếp…
                      </p>
                    </div>
                  )}

                  {s.state === 'CONNECTED' && (
                    <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-bold text-emerald-800">
                      Đã kết nối trực tiếp! Chờ chủ phòng bắt đầu trận…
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
