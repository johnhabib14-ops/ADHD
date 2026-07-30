export interface HabibLogoProps {
  size?: number;
  className?: string;
  'aria-label'?: string;
}

/** Habib Labs company HL monogram. */
export function HabibLogo({
  size = 32,
  className = '',
  'aria-label': ariaLabel = 'Habib Labs',
}: HabibLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`habib-logo ${className}`.trim()}
      role="img"
      aria-label={ariaLabel}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill="var(--color-surface-muted)"
        stroke="var(--color-border)"
        strokeWidth="1"
      />
      {/* H */}
      <path
        d="M14 15 V33 M14 24 H24 M24 15 V33"
        stroke="var(--color-accent-deep)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* L */}
      <path
        d="M30 15 V33 H38"
        stroke="var(--color-accent)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
