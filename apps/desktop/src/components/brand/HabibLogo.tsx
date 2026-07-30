export interface HabibLogoProps {
  size?: number;
  className?: string;
  'aria-label'?: string;
}

/** Habib Labs HL neural monogram — shared brand mark with NeuroOS. */
export function HabibLogo({
  size = 48,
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
        rx="12"
        fill="var(--color-surface-muted)"
        stroke="var(--color-border)"
        strokeWidth="1"
      />
      <g
        stroke="var(--color-accent)"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      >
        <path d="M16 17 L24 14" />
        <path d="M24 14 L32 17" />
        <path d="M16 17 L14 27" />
        <path d="M32 17 L34 27" />
        <path d="M14 27 L24 25" />
        <path d="M34 27 L24 25" />
        <path d="M24 25 L20 34" />
        <path d="M24 25 L29 34" />
        <path d="M20 34 L29 34" />
        <path d="M16 17 L24 25" />
        <path d="M32 17 L24 25" />
      </g>
      <circle cx="24" cy="14" r="2.4" fill="var(--color-accent-hover)" />
      <circle cx="16" cy="17" r="2.2" fill="var(--color-accent-hover)" />
      <circle cx="32" cy="17" r="2.2" fill="var(--color-accent-hover)" />
      <circle cx="14" cy="27" r="2" fill="var(--color-accent)" />
      <circle cx="34" cy="27" r="2" fill="var(--color-accent)" />
      <circle cx="24" cy="25" r="3" fill="var(--color-accent-hover)" />
      <circle cx="20" cy="34" r="2" fill="var(--color-accent)" />
      <circle cx="29" cy="34" r="2.2" fill="var(--status-warning-fg)" />
    </svg>
  );
}
