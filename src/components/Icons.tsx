interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export function IconHome({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M3 10.2 12 3l9 7.2" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.2h4V20" />
    </svg>
  );
}

export function IconTable({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M3 9.5h18M9 9.5V19.5" />
    </svg>
  );
}

export function IconLogout({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M15 5.5H6.5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2H15" />
      <path d="M18 8.5 21.5 12 18 15.5" />
      <path d="M21 12h-9" />
    </svg>
  );
}

export function IconPin({ size = 15, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

export function IconBell({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M18 8.6a6 6 0 1 0-12 0c0 4.2-1.6 5.6-1.6 5.6h15.2S18 12.8 18 8.6Z" />
      <path d="M10.3 18a2 2 0 0 0 3.4 0" />
    </svg>
  );
}

export function IconCalendar({ size = 15, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10.5h17M8.5 3.5v4M15.5 3.5v4" />
    </svg>
  );
}

export function IconEye({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.1" />
    </svg>
  );
}

export function IconEyeOff({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M4 4.5 20 20" />
      <path d="M9.7 6.2A9.7 9.7 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-3.1 3.8" />
      <path d="M6.2 8A17.5 17.5 0 0 0 2.5 12S6 18.2 12 18.2c1.2 0 2.3-.2 3.3-.6" />
      <path d="M10 10a3 3 0 0 0 4.1 4.1" />
    </svg>
  );
}

export function IconMenu({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function IconClose({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function IconChevron({ size = 16, className, direction = 'right' }: IconProps & { direction?: 'left' | 'right' }) {
  return (
    <svg {...base(size)} className={className} aria-hidden="true" style={{ transform: direction === 'left' ? 'rotate(180deg)' : undefined }}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </svg>
  );
}

export function IconTrend({ size = 18, className, direction = 'up' }: IconProps & { direction?: 'up' | 'down' }) {
  const d = direction === 'up' ? 'M2 14.5 7.5 9l4 4L21 3.5' : 'M2 9.5 7.5 15l4-4L21 20.5';
  return (
    <svg {...base(size)} className={className} aria-hidden="true" strokeWidth={1.6}>
      <path d={d} />
    </svg>
  );
}

export function KloudspotMark({ size = 26, tone = 'light' }: { size?: number; tone?: 'light' | 'dark' }) {
  const fg = tone === 'light' ? '#ffffff' : '#0c3330';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="none" stroke={fg} strokeOpacity="0.35" strokeWidth="1.4" />
      <path
        d="M11 21.5V10.2M11 16.2l5.6-5.6M11 15.4l6.1 6.1"
        stroke={fg}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="11" r="2.1" fill="#3fb3a6" />
    </svg>
  );
}
