import { useEffect, useRef } from 'react';
import { Palette, Play, Users, X } from 'lucide-react';
import type {
  GameModeId,
  MatchConfig,
  MazeThemeSelection,
  TankColorId,
  TankSkinId,
  TeamId,
} from '../shared/gameTypes.ts';
import {
  GAME_MODE_LABELS,
  MAZE_THEME_OPTIONS,
  TANK_PALETTES,
  TANK_SKINS,
} from '../shared/gameTypes.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';

export interface LocalMultiPlayerConfig {
  id: string;
  name: string;
  color: TankColorId;
  team: TeamId;
  skinId: TankSkinId;
}

interface LocalMultiModalProps {
  playerCount: 2 | 3 | 4;
  onPlayerCountChange: (count: 2 | 3 | 4) => void;
  players: LocalMultiPlayerConfig[];
  onUpdatePlayer: (idx: number, patch: Partial<LocalMultiPlayerConfig>) => void;
  onOpenSkinPicker: (idx: number) => void;
  config: MatchConfig;
  onConfigChange: (next: MatchConfig) => void;
  allowMapSelection: boolean;
  onStart: () => void;
  onClose: () => void;
}

const CONTROL_HINTS = [
  'WASD · Space',
  '↑↓←→ · Enter',
  'IJKL · O',
  'TFGH · Y',
];

const GAME_MODES: GameModeId[] = ['classic', 'control', 'ctf', 'tdm'];

const MAZE_SCALES: Array<{ id: MatchConfig['mazeScale']; label: string }> = [
  { id: 'compact', label: 'Gọn (8×6)' },
  { id: 'standard', label: 'Chuẩn (10×7)' },
  { id: 'large', label: 'Rộng (12×8)' },
];

const TARGET_SCORES = [3, 5, 7, 10];

function PlayerTankPreview({
  skinId,
  color,
}: {
  skinId: TankSkinId;
  color: TankColorId;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 68;
    const h = 44;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#F7F4ED';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#E8E3D7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.translate(w * 0.44, h * 0.5);
    ctx.scale(0.86, 0.86);
    drawTankVehicle(ctx, skinId, TANK_PALETTES[color], 0, null, 0);
    ctx.restore();
  }, [skinId, color]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[44px] w-[68px] shrink-0 rounded-lg border border-[#1C2026]/12"
    />
  );
}

export function LocalMultiModal({
  playerCount,
  onPlayerCountChange,
  players,
  onUpdatePlayer,
  onOpenSkinPicker,
  config,
  onConfigChange,
  allowMapSelection,
  onStart,
  onClose,
}: LocalMultiModalProps) {
  const activePlayers = players.slice(0, playerCount);
  const activeMode: GameModeId = config.gameMode ?? 'classic';
  const isTeamMode = activeMode === 'ctf' || activeMode === 'tdm';
  const redCount = activePlayers.filter((p) => p.team === 'red').length;
  const blueCount = activePlayers.filter((p) => p.team === 'blue').length;
  const teamsInvalid = isTeamMode && (redCount === 0 || blueCount === 0);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1C2026]/60 p-2 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col rounded-2xl border border-[#1C2026]/15 bg-[#FAF8F4] p-3.5 shadow-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#1C2026]/10 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669]/12 text-[#059669]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-[#1C2026] sm:text-xl">
                Chơi Nhiều Người
              </h2>
              <p className="text-[11px] font-medium text-[#6B7280]">
                2–4 người chơi chung 1 máy (bàn phím hoặc cảm ứng)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1C2026]/15 bg-white text-[#1C2026] hover:bg-[#EAE5DA] sm:h-9 sm:w-9"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="mt-3 min-h-0 flex-1 space-y-3.5 overflow-y-auto pr-0.5">
          {/* Player count selector */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1C2026]/12 bg-white p-2">
            <span className="pl-1.5 text-xs font-bold text-[#1C2026] sm:text-sm">
              Số người chơi
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-[#EAE5DA]/80 p-1">
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onPlayerCountChange(cnt)}
                  className={`rounded-md px-3 py-1.5 font-display text-xs font-bold transition-colors sm:px-4 sm:text-sm ${
                    playerCount === cnt
                      ? 'bg-[#1C2026] text-white shadow-sm'
                      : 'text-[#4B5563] hover:text-[#1C2026]'
                  }`}
                >
                  {cnt} Người
                </button>
              ))}
            </div>
          </div>

          {/* Player cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activePlayers.map((p, idx) => {
              const effectiveColor: TankColorId = isTeamMode
                ? p.team === 'blue'
                  ? 'cobalt'
                  : 'crimson'
                : p.color;
              const pal = TANK_PALETTES[effectiveColor];
              const skinMeta =
                TANK_SKINS.find((s) => s.id === p.skinId) ?? TANK_SKINS[0];

              return (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#1C2026]/15 bg-white p-2.5 shadow-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <PlayerTankPreview skinId={p.skinId} color={effectiveColor} />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-[#1C2026]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: pal.body }}
                          />
                          P{idx + 1}
                        </span>
                        {isTeamMode ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePlayer(idx, {
                                team: p.team === 'red' ? 'blue' : 'red',
                              })
                            }
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold text-white transition-colors ${
                              p.team === 'red'
                                ? 'bg-[#D93829] hover:bg-[#B91C1C]'
                                : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                            }`}
                            title="Chạm để đổi đội"
                          >
                            {p.team === 'red' ? 'Đội Đỏ' : 'Đội Xanh'}
                          </button>
                        ) : (
                          <span className="rounded bg-[#EAE5DA] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#4B5563]">
                            {CONTROL_HINTS[idx]}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={p.name}
                        maxLength={18}
                        onChange={(e) =>
                          onUpdatePlayer(idx, { name: e.target.value })
                        }
                        placeholder={`Người chơi ${idx + 1}`}
                        className="w-full rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold text-[#1C2026] outline-none focus:border-[#1C2026]/40"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {isTeamMode && (
                      <span className="rounded bg-[#EAE5DA] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#4B5563]">
                        {CONTROL_HINTS[idx]}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenSkinPicker(idx)}
                      className="flex flex-1 items-center justify-between gap-2 rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-1.5 text-left transition-colors hover:bg-[#EAE5DA]/70"
                    >
                      <span className="flex items-center gap-1.5 text-xs font-bold text-[#1C2026]">
                        <Palette className="h-3.5 w-3.5 text-[#D97706]" />
                        Đổi skin
                      </span>
                      <span className="max-w-[115px] truncate rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#4B5563]">
                        {skinMeta.name}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {teamsInvalid && (
            <div className="rounded-lg border border-[#D97706]/40 bg-[#FEF3C7] px-3 py-2 text-xs font-semibold text-[#92400E]">
              Chế độ chia đội cần ít nhất 1 người ở Đội Đỏ và 1 người ở Đội Xanh.
            </div>
          )}

          {/* Match settings matching online lobbies */}
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#1C2026]/12 bg-white p-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
                Chế độ chơi
              </label>
              <select
                value={activeMode}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    gameMode: e.target.value as GameModeId,
                  })
                }
                className="w-full rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-2 text-xs font-semibold text-[#1C2026] outline-none focus:border-[#1C2026]/40 sm:text-sm"
              >
                {GAME_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {GAME_MODE_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
                Độ rộng map
              </label>
              <select
                value={config.mazeScale}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    mazeScale: e.target.value as MatchConfig['mazeScale'],
                  })
                }
                className="w-full rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-2 text-xs font-semibold text-[#1C2026] outline-none focus:border-[#1C2026]/40 sm:text-sm"
              >
                {MAZE_SCALES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={allowMapSelection ? '' : 'sm:col-span-2'}>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
                Điểm thắng
              </label>
              <div className="flex items-center gap-1 rounded-lg bg-[#EAE5DA]/80 p-1">
                {TARGET_SCORES.map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() =>
                      onConfigChange({ ...config, targetScore: score })
                    }
                    className={`flex-1 rounded-md py-1.5 font-mono-tabular text-xs font-bold transition-colors ${
                      config.targetScore === score
                        ? 'bg-[#1C2026] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#1C2026]'
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>

            {allowMapSelection && (
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">
                  Bản đồ đặc biệt
                </label>
                <select
                  value={config.mapTheme ?? 'random'}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      mapTheme: e.target.value as MazeThemeSelection,
                    })
                  }
                  className="w-full rounded-lg border border-[#1C2026]/15 bg-[#FAF8F4] px-2.5 py-2 text-xs font-semibold text-[#1C2026] outline-none focus:border-[#1C2026]/40 sm:text-sm"
                >
                  {MAZE_THEME_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="mt-3 shrink-0 pt-1">
          <button
            type="button"
            disabled={teamsInvalid}
            onClick={onStart}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] py-3 font-display text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Bắt Đầu Trận Đấu ({playerCount} Người)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
