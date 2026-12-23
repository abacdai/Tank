import { useEffect, useRef } from 'react';
import { Bot, Crosshair, Flag, MapPin, Play, Shield, X } from 'lucide-react';
import type {
  GameModeId,
  MazeThemeSelection,
  TankColorId,
  TankSkinId,
} from '../shared/gameTypes.ts';
import {
  MAZE_THEME_OPTIONS,
  TANK_PALETTES,
} from '../shared/gameTypes.ts';
import { drawTankVehicle } from './tankSkinRenderer.ts';

interface SoloBotModalProps {
  playerName: string;
  playerSkinId: TankSkinId;
  botCount: number;
  onBotCountChange: (count: number) => void;
  gameMode: GameModeId;
  onGameModeChange: (mode: GameModeId) => void;
  targetScore: number;
  onTargetScoreChange: (score: number) => void;
  mapTheme: MazeThemeSelection;
  onMapThemeChange: (theme: MazeThemeSelection) => void;
  allowMapSelection: boolean;
  onStart: () => void;
  onClose: () => void;
}

const BOT_PREVIEW_SKINS: TankSkinId[] = ['batmobile', 'f1', 'ufo'];
const BOT_PREVIEW_COLORS: TankColorId[] = ['cobalt', 'emerald', 'amber'];
const TARGET_SCORES = [3, 5, 7, 10];

const MODE_CHOICES: Array<{ id: GameModeId; label: string; icon: typeof Crosshair }> = [
  { id: 'classic', label: 'Cổ điển', icon: Crosshair },
  { id: 'control', label: 'Chiếm điểm', icon: MapPin },
  { id: 'ctf', label: 'Cướp cờ', icon: Flag },
  { id: 'tdm', label: 'Đội', icon: Shield },
];

function MiniTankCanvas({
  skinId,
  color,
  facing = 0,
}: {
  skinId: TankSkinId;
  color: TankColorId;
  facing?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 72;
    const h = 48;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(0.84, 0.84);
    drawTankVehicle(ctx, skinId, TANK_PALETTES[color], facing, null, 0);
    ctx.restore();
  }, [skinId, color, facing]);

  return <canvas ref={canvasRef} className="h-[48px] w-[72px] shrink-0" />;
}

export function SoloBotModal({
  playerName,
  playerSkinId,
  botCount,
  onBotCountChange,
  gameMode,
  onGameModeChange,
  targetScore,
  onTargetScoreChange,
  mapTheme,
  onMapThemeChange,
  allowMapSelection,
  onStart,
  onClose,
}: SoloBotModalProps) {
  const isTeamMode = gameMode === 'ctf' || gameMode === 'tdm';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1C2026]/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 shrink-0 text-[#2563EB]" />
            <h2 className="font-display text-xl font-bold leading-tight text-[#1C2026]">
              Đấu Với Bot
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

        <div className="mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto">
          {/* Live Matchup Strip */}
          <div className="flex items-center justify-center gap-3 rounded-2xl bg-[#F0ECE2] px-4 py-4 sm:gap-5">
            <div className="flex flex-col items-center gap-1">
              <MiniTankCanvas skinId={playerSkinId} color="crimson" facing={0} />
              <span className="max-w-[84px] truncate text-xs font-semibold text-[#1C2026]">
                {playerName.trim() || 'Bạn'}
              </span>
            </div>

            <span className="font-display text-sm font-bold text-[#6B7280]">VS</span>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: botCount }, (_, idx) => {
                const botColor: TankColorId = isTeamMode
                  ? idx % 2 === 1
                    ? 'crimson'
                    : 'cobalt'
                  : BOT_PREVIEW_COLORS[idx % BOT_PREVIEW_COLORS.length];
                return (
                  <div key={idx} className="flex flex-col items-center gap-1">
                    <MiniTankCanvas
                      skinId={BOT_PREVIEW_SKINS[idx % BOT_PREVIEW_SKINS.length]}
                      color={botColor}
                      facing={Math.PI}
                    />
                    <span className="text-xs font-medium text-[#4B5563]">
                      Bot {idx + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bot Count */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#1C2026]">Số bot</span>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#EAE5DA]/80 p-1">
              {[1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onBotCountChange(cnt)}
                  className={`h-11 rounded-lg font-display text-sm font-bold whitespace-nowrap transition-all ${
                    botCount === cnt
                      ? 'bg-[#1C2026] text-white shadow-sm'
                      : 'text-[#4B5563] hover:text-[#1C2026]'
                  }`}
                >
                  {cnt} Bot
                </button>
              ))}
            </div>
          </div>

          {/* Game Mode */}
          <div className="space-y-2 border-t border-[#1C2026]/8 pt-4">
            <span className="block text-sm font-semibold text-[#1C2026]">Chế độ</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MODE_CHOICES.map(({ id, label, icon: Icon }) => {
                const active = gameMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onGameModeChange(id)}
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

          {/* Target Score */}
          <div className="space-y-2 border-t border-[#1C2026]/8 pt-4">
            <span className="block text-sm font-semibold text-[#1C2026]">Điểm thắng</span>
            <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#EAE5DA]/80 p-1">
              {TARGET_SCORES.map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => onTargetScoreChange(score)}
                  className={`h-10 rounded-lg font-mono-tabular text-sm font-bold transition-all ${
                    targetScore === score
                      ? 'bg-[#1C2026] text-white shadow-sm'
                      : 'text-[#4B5563] hover:text-[#1C2026]'
                  }`}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>

          {/* Optional hidden-unlocked map theme selector */}
          {allowMapSelection && (
            <div className="space-y-2 border-t border-[#1C2026]/8 pt-4">
              <span className="block text-sm font-semibold text-[#1C2026]">Bản đồ</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MAZE_THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMapThemeChange(opt.id as MazeThemeSelection)}
                    className={`h-10 rounded-xl px-2.5 text-xs font-bold whitespace-nowrap transition-all ${
                      mapTheme === opt.id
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

        {/* Footer CTA */}
        <div className="mt-5 shrink-0">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D93829] px-6 font-display text-base font-bold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Bắt đầu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
