import { useState } from 'react';
import { ArrowLeft, Copy, Radio, Plus, LogIn, Check, Users } from 'lucide-react';
import type { MatchConfig } from '../shared/gameTypes.ts';
import { normalize, capacity } from '../p2p/protocol.ts';
import type { P2PClient, Phase } from '../p2p/P2PClient.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';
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
const light = button + 'bg-white border border-black/15 hover:bg-stone-100';
export function P2PLobby({
  session: s,
  error,
  back,
  connect,
}: {
  session: P2PClient | null;
  error: string;
  back: () => void;
  connect: (config: MatchConfig, code?: string) => void;
}) {
  const [code, setCode] = useState(''),
    [copied, copy] = useState(false),
    [invalid, validate] = useState(false);
  const [config, setConfig] = useState<MatchConfig>({
    targetScore: 5,
    mazeScale: 'standard',
    gameMode: 'classic',
    powerUpsEnabled: true,
    friendlyFire: false,
  });
  return (
    <div className="h-full overflow-auto bg-[#F4F1EA] p-4 sm:p-8">
      <div className="mx-auto max-w-lg">
        <button className="flex items-center gap-2 py-3 text-sm font-bold" onClick={back}>
          <ArrowLeft size={18} />
          Màn hình chính
        </button>
        <section className="mt-3 flex flex-col gap-4 rounded-2xl border border-black/15 bg-[#FAF8F4] p-5 shadow-sm sm:p-7">
          <h1 className="font-display flex items-center gap-3 text-2xl font-bold">
            <Radio className="text-[#D93829]" />
            Đấu LAN P2P
          </h1>
          {(error || s?.warning) && (
            <p role="alert" className="text-sm font-semibold text-red-700">
              {error || s?.warning}
            </p>
          )}
          {!s ? (
            <>
              <p className="text-sm text-stone-600">
                Dùng chung Wi-Fi hoặc điểm phát sóng. Không cần Internet.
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
                      setConfig({ ...config, mazeScale: e.target.value as MatchConfig['mazeScale'] })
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
                {invalid && <small className="text-red-700">Nhập 6 ký tự, không gồm O, I, 0, 1.</small>}
                <button className={button + 'bg-[#1C2026] text-white hover:bg-stone-700'}>
                  <LogIn size={18} />
                  Vào phòng P2P
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-emerald-700" role="status">
                {label[s.state]}
              </p>
              {s.code && (
                <>
                  <div className="flex items-center justify-between rounded-xl border border-black/10 bg-white p-3">
                    <strong data-testid="code" className="select-all font-mono text-2xl tracking-widest">
                      {s.code}
                    </strong>
                    <button
                      aria-label="Sao chép mã"
                      className="p-2"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(s.code);
                          copy(true);
                        } catch {
                          window.prompt('Sao chép mã phòng', s.code);
                        }
                      }}
                    >
                      {copied ? <Check /> : <Copy size={20} />}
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
