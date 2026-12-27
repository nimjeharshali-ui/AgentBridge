interface UserAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('https://')) return true;
  return /^data:image\/(png|jpeg|webp|gif);base64,/i.test(url);
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10.5px]',
  sm: 'h-8 w-8 text-[12px]',
  md: 'h-14 w-14 text-[17px]',
  lg: 'h-20 w-20 text-[22px]',
};

export function UserAvatar({ name, avatarUrl, size = 'sm' }: UserAvatarProps) {
  const classes = SIZE_CLASSES[size];

  if (isSafeImageSrc(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${classes} shrink-0 rounded-full object-cover border border-[#DCE5D8] bg-[#E8EFE5]`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={`${classes} inline-flex shrink-0 items-center justify-center rounded-full border border-[#CFDACA] bg-[#E8EFE5] font-display font-semibold tracking-tight text-[#244D3A] select-none`}
    >
      {getInitials(name)}
    </span>
  );
}
