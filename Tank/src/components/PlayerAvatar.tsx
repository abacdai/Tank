import type { AvatarId } from '../shared/gameTypes.ts';

interface PlayerAvatarProps {
  avatarId?: AvatarId;
  size?: number;
  className?: string;
}

export function PlayerAvatar({ avatarId = 'commander', size = 36, className = '' }: PlayerAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {avatarId === 'commander' && (
        <>
          <rect width="40" height="40" rx="10" fill="#1E293B" />
          <circle cx="20" cy="22" r="9" fill="#FDE68A" />
          <path d="M10 17C10 11 14.5 8 20 8C25.5 8 30 11 30 17H10Z" fill="#059669" />
          <rect x="9" y="16" width="22" height="3" rx="1.5" fill="#065F46" />
          <rect x="14" y="20" width="4.5" height="2.5" rx="1" fill="#1C2026" />
          <rect x="21.5" y="20" width="4.5" height="2.5" rx="1" fill="#1C2026" />
          <path d="M16 26.5Q20 29 24 26.5" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {avatarId === 'racer' && (
        <>
          <rect width="40" height="40" rx="10" fill="#991B1B" />
          <circle cx="20" cy="21" r="11" fill="#F8FAFC" stroke="#1C2026" strokeWidth="1.5" />
          <path d="M11 18H29V23C29 25 25 26 20 26C15 26 11 25 11 23V18Z" fill="#1C2026" />
          <path d="M13 19.5H27" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          <rect x="18" y="9" width="4" height="7" rx="1" fill="#D93829" />
        </>
      )}

      {avatarId === 'cyber' && (
        <>
          <rect width="40" height="40" rx="10" fill="#1E3A8A" />
          <circle cx="20" cy="22" r="9.5" fill="#E2E8F0" />
          <rect x="12" y="17" width="16" height="6" rx="3" fill="#0F172A" />
          <rect x="14" y="19" width="5" height="2" rx="1" fill="#38BDF8" />
          <rect x="21" y="19" width="5" height="2" rx="1" fill="#38BDF8" />
          <path d="M10 17C10 10.5 14.5 7 20 7C25.5 7 30 10.5 30 17" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {avatarId === 'santa' && (
        <>
          <rect width="40" height="40" rx="10" fill="#065F46" />
          <circle cx="20" cy="22" r="8.5" fill="#FED7AA" />
          <path d="M11.5 23C11.5 29 15 33 20 33C25 33 28.5 29 28.5 23H11.5Z" fill="#FFFFFF" />
          <path d="M11 17L20 7L29 17H11Z" fill="#DC2626" />
          <rect x="10" y="15.5" width="20" height="3.5" rx="1.75" fill="#FFFFFF" />
          <circle cx="20" cy="7" r="2.6" fill="#FFFFFF" />
          <circle cx="17" cy="20.5" r="1.3" fill="#1C2026" />
          <circle cx="23" cy="20.5" r="1.3" fill="#1C2026" />
        </>
      )}

      {avatarId === 'cat' && (
        <>
          <rect width="40" height="40" rx="10" fill="#92400E" />
          <path d="M11 18L13 9L19 14H21L27 9L29 18C29 25 25 30 20 30C15 30 11 25 11 18Z" fill="#FBBF24" />
          <circle cx="16.5" cy="20" r="1.6" fill="#1C2026" />
          <circle cx="23.5" cy="20" r="1.6" fill="#1C2026" />
          <path d="M18.5 23.5L20 25L21.5 23.5" stroke="#991B1B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {avatarId === 'viking' && (
        <>
          <rect width="40" height="40" rx="10" fill="#374151" />
          <path d="M10 15C7 13 7 8 10 7C10 10 12 12 14 13" stroke="#F8FAFC" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M30 15C33 13 33 8 30 7C30 10 28 12 26 13" stroke="#F8FAFC" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="20" cy="22" r="9" fill="#FDBA74" />
          <path d="M11 18C11 12 15 9 20 9C25 9 29 12 29 18H11Z" fill="#94A3B8" />
          <path d="M13 24C14 29 17 32 20 32C23 32 26 29 27 24H13Z" fill="#D97706" />
          <circle cx="16.8" cy="20.5" r="1.3" fill="#1C2026" />
          <circle cx="23.2" cy="20.5" r="1.3" fill="#1C2026" />
        </>
      )}
    </svg>
  );
}
