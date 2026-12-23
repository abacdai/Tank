import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { AVATAR_LIST } from '../shared/gameTypes.ts';
import type { AvatarId } from '../shared/gameTypes.ts';
import { PlayerAvatar } from './PlayerAvatar.tsx';

interface WelcomeModalProps {
  initialName: string;
  initialAvatar: AvatarId;
  onComplete: (name: string, avatarId: AvatarId) => void;
  onClose?: () => void;
}

export function WelcomeModal({
  initialName,
  initialAvatar,
  onComplete,
  onClose,
}: WelcomeModalProps) {
  const [name, setName] = useState(initialName);
  const [avatarId, setAvatarId] = useState<AvatarId>(initialAvatar);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim().slice(0, 18) || 'Chiến binh';
    onComplete(finalName, avatarId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-2xl bg-[#FAF8F4] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#1C2026] sm:text-2xl">
            {onClose ? 'Hồ sơ của bạn' : 'Chào mừng'}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl bg-[#F0ECE2] px-4 py-5">
          <PlayerAvatar avatarId={avatarId} size={68} className="shadow-sm" />
          <input
            type="text"
            autoFocus
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập tên của bạn..."
            aria-label="Tên hiển thị"
            className="w-full max-w-[240px] border-b-2 border-[#1C2026]/15 bg-transparent pb-1.5 text-center font-display text-lg font-bold text-[#1C2026] placeholder:font-normal placeholder:text-[#9CA3AF] focus:border-[#D93829] focus:outline-none"
          />
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold text-[#6B7280]">Ảnh đại diện</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
            {AVATAR_LIST.map((av) => {
              const selected = av.id === avatarId;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  className={`relative flex flex-col items-center gap-1.5 rounded-2xl p-3 transition-all ${
                    selected
                      ? 'bg-white shadow-md ring-2 ring-[#D93829]'
                      : 'bg-white/75 shadow-sm hover:bg-white'
                  }`}
                >
                  {selected && (
                    <span className="absolute top-2 right-2 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#D93829] text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                  <PlayerAvatar avatarId={av.id} size={46} />
                  <span className="text-xs font-bold text-[#1C2026]">{av.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl px-5 text-sm font-semibold text-[#6B7280] transition-colors hover:bg-[#EAE5DA] hover:text-[#1C2026]"
            >
              Hủy
            </button>
          )}
          <button
            type="submit"
            className="h-11 flex-1 rounded-xl bg-[#D93829] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#B91C1C]"
          >
            {onClose ? 'Lưu' : 'Vào game'}
          </button>
        </div>
      </form>
    </div>
  );
}
