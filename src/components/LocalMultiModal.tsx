import { useEffect, useRef } from 'react';
import { Crosshair, Flag, MapPin, Play, Shield, Users, X } from 'lucide-react';
import type {
  GameModeId,
  MatchConfig,
  MazeThemeSelection,
  TankColorId,
  TankSkinId,
  TeamId,
} from '../shared/gameTypes.ts';
import {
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

const MODE_CHOICES: Array<{ id: GameModeId; label: string; icon: typeof Crosshair }> = [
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
  { id: 'compact', label: 'Nhỏ', rectW: 16, rectH: 11 },
  { id: 'standard', label: 'Vừa', rectW: 22, rectH: 14 },
  { id: 'large', label: 'Lớn', rectW: 28, rectH: 17 },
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
    const w = 92;
    const h = 56;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w * 0.46, h * 0.5);
    ctx.scale(0.95, 0.95);
    drawTankVehicle(ctx, skinId, TANK_PALETTES[color], 0, null, 0);
    ctx.restore();
  }, [skinId, color]);

  return (
    <canvas
      ref={canvasRef}
      className="h-[56px] w-[92px] shrink-0"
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1C2026]/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 shrink-0 text-[#059669]" />
            <h2 className="font-display text-xl font-bold leading-tight text-[#1C2026]">
              Chơi Nhiều Người
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4B5563] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto pr-0.5">
          {/* Player count selector */}
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#EAE5DA]/80 p-1">
            {([2, 3, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onPlayerCountChange(cnt)}
                className={`h-11 rounded-lg font-display text-sm font-bold whitespace-nowrap transition-all ${
                  playerCount === cnt
                    ? 'bg-[#1C2026] text-white shadow-sm'
                    : 'text-[#4B5563] hover:text-[#1C2026]'
                }`}
              >
                {cnt} người
              </button>
            ))}
          </div>

          {/* Visual player cards (single elevation, tap tank to pick skin) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSkinPicker(idx)}
                    title="Chạm để đổi xe"
                    className="group relative flex shrink-0 flex-col items-center justify-center rounded-xl bg-[#F3EFE6] px-2 py-1.5 transition-colors hover:bg-[#E7E1D4]"
                  >
                    <PlayerTankPreview skinId={p.skinId} color={effectiveColor} />
                    <span className="max-w-[92px] truncate text-[11px] font-semibold text-[#4B5563] group-hover:text-[#1C2026]">
                      {skinMeta.name}
                    </span>
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#1C2026]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: pal.body }}
                        />
                        P{idx + 1}
                      </span>

                      {isTeamMode && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePlayer(idx, {
                              team: p.team === 'red' ? 'blue' : 'red',
                            })
                          }
                          className={`h-7 rounded-lg px-2.5 text-[11px] font-bold text-white whitespace-nowrap transition-colors ${
                            p.team === 'red'
                              ? 'bg-[#D93829] hover:bg-[#B91C1C]'
                              : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                          }`}
                          title="Chạm để đổi đội"
                        >
                          {p.team === 'red' ? 'Đỏ' : 'Xanh'}
                        </button>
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
                      className="w-full border-b border-[#1C2026]/15 bg-transparent pb-1 text-sm font-semibold text-[#1C2026] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#1C2026]"
                    />

                    <span className="font-mono-tabular text-[11px] font-medium text-[#6B7280]">
                      {CONTROL_HINTS[idx]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {teamsInvalid && (
            <p className="text-center text-xs font-semibold text-[#B45309]">
              Cần ít nhất 1 người ở Đội Đỏ và 1 người ở Đội Xanh.
            </p>
          )}

          {/* Match Setup: clean visual segmented controls separated by whitespace & hairline */}
          <div className="space-y-4 border-t border-[#1C2026]/8 pt-4">
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-[#1C2026]">Chế độ</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MODE_CHOICES.map(({ id, label, icon: Icon }) => {
                  const active = activeMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        onConfigChange({ ...config, gameMode: id })
                      }
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-all ${
                        active
                          ? 'bg-[#1C2026] text-white shadow-sm'
                          : 'bg-[#EAE5DA]/75 text-[#4B5563] hover:bg-[#EAE5DA] hover:text-[#1C2026]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[#1C2026]">Bản đồ</span>
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#EAE5DA]/80 p-1">
                  {MAZE_SCALES.map((opt) => {
                    const active = config.mazeScale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onConfigChange({ ...config, mazeScale: opt.id })
                        }
                        className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                          active
                            ? 'bg-[#1C2026] text-white shadow-sm'
                            : 'text-[#4B5563] hover:text-[#1C2026]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ width: opt.rectW, height: opt.rectH }}
                          className={`block rounded-[2px] border-[1.5px] ${
                            active ? 'border-white/90' : 'border-current opacity-65'
                          }`}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[#1C2026]">Điểm thắng</span>
                <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#EAE5DA]/80 p-1">
                  {TARGET_SCORES.map((score) => (
                    <button
                      key={score}
                      type="button"
                      onClick={() =>
                        onConfigChange({ ...config, targetScore: score })
                      }
                      className={`h-11 rounded-lg font-mono-tabular text-sm font-bold transition-all ${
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
            </div>

            {allowMapSelection && (
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[#1C2026]">Chủ đề bản đồ</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MAZE_THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onConfigChange({
                          ...config,
                          mapTheme: opt.id as MazeThemeSelection,
                        })
                      }
                      className={`h-10 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-all ${
                        (config.mapTheme ?? 'random') === opt.id
                          ? 'bg-[#1C2026] text-white shadow-sm'
                          : 'bg-[#EAE5DA]/75 text-[#4B5563] hover:bg-[#EAE5DA] hover:text-[#1C2026]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="mt-5 shrink-0">
          <button
            type="button"
            disabled={teamsInvalid}
            onClick={onStart}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] px-6 font-display text-base font-bold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Bắt đầu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
