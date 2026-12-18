import { useState } from 'react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2026]/65 p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-xl border border-[#1C2026]/15 bg-[#FAF8F4] p-4 shadow-xl sm:p-6"
      >
        <div className="flex items-center gap-3.5">
          <PlayerAvatar avatarId={avatarId} size={52} className="shrink-0" />
          <h2 className="font-display text-2xl font-bold text-[#1C2026]">
            Chào Mừng Tân Thủ
          </h2>
        </div>

        <label className="mt-5 block text-xs font-semibold text-[#4B5563]">
          Tên hiển thị
          <input
            type="text"
            autoFocus
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nhập tên của bạn..."
            className="mt-1.5 w-full rounded-lg border border-[#1C2026]/20 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1C2026] focus:border-[#D93829] focus:outline-none"
          />
        </label>

        <div className="mt-5">
          <p className="text-xs font-semibold text-[#4B5563]">Chọn ảnh đại diện</p>
          <div className="mt-2 grid grid-cols-3 gap-2.5">
            {AVATAR_LIST.map((av) => {
              const selected = av.id === avatarId;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors ${
                    selected
                      ? 'border-[#D93829] bg-[#FEF2F2]'
                      : 'border-[#1C2026]/12 bg-white hover:bg-[#F4F1EA]'
                  }`}
                >
                  <PlayerAvatar avatarId={av.id} size={42} />
                  <span className="text-xs font-semibold text-[#1C2026]">{av.label}</span>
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
              className="flex-1 rounded-lg border border-[#1C2026]/15 bg-white py-2.5 text-sm font-semibold text-[#1C2026] hover:bg-[#EAE5DA]"
            >
              Đóng
            </button>
          )}
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#D93829] py-2.5 text-sm font-bold text-white hover:bg-[#B91C1C] transition-colors"
          >
            Vào Game
          </button>
        </div>
      </form>
    </div>
  );
}
