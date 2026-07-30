export interface DcaitLogoProps {
  size?: number;
  className?: string;
  'aria-label'?: string;
}

/**
 * Attentis product mark — diamond target + dual attention arcs.
 * Distinct from the Habib Labs company HL mark.
 */
export function DcaitLogo({
  size = 72,
  className = '',
  'aria-label': ariaLabel = 'Attentis',
}: DcaitLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`dcait-logo ${className}`.trim()}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id="dcait-glow" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--color-highlight)" />
          <stop offset="1" stopColor="var(--color-accent-deep)" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="var(--color-surface-solid)"
        stroke="var(--color-border)"
        strokeWidth="1"
      />

      {/* Dual-condition arcs — vigilance / inhibition */}
      <path
        d="M18 34c0-9.4 7.6-17 17-17"
        stroke="var(--color-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.35"
      />
      <path
        d="M46 30c0 9.4-7.6 17-17 17"
        stroke="var(--color-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.35"
      />

      {/* Critical stimulus diamond */}
      <path
        d="M32 16 L48 32 L32 48 L16 32 Z"
        stroke="url(#dcait-glow)"
        strokeWidth="2.6"
        strokeLinejoin="round"
        fill="var(--color-accent-soft)"
      />

      {/* Target focus */}
      <circle cx="32" cy="32" r="5" fill="url(#dcait-glow)" />
      <circle cx="32" cy="32" r="9.5" stroke="var(--color-accent)" strokeWidth="1.4" opacity="0.45" />
    </svg>
  );
}
