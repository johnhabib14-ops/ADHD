import type { StimulusShape, InternalFeature } from '@dcait/core';

interface Props {
  shape: StimulusShape;
  feature: InternalFeature;
  visible: boolean;
  size?: number;
}

export function StimulusView({ shape, feature, visible, size = 120 }: Props) {
  if (!visible) {
    return <div style={{ width: size, height: size }} aria-hidden />;
  }

  const stroke = 4;
  const common = {
    fill: 'none' as const,
    stroke: '#111',
    strokeWidth: stroke,
  };

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label={`${shape} ${feature}`}>
      {shape === 'circle' && <circle cx="50" cy="50" r="36" {...common} />}
      {shape === 'square' && <rect x="18" y="18" width="64" height="64" {...common} />}
      {shape === 'triangle' && <polygon points="50,16 84,84 16,84" {...common} />}
      {shape === 'diamond' && <polygon points="50,14 86,50 50,86 14,50" {...common} />}
      {feature === 'dot' && <circle cx="50" cy="50" r="6" fill="#111" />}
      {feature === 'vertical_line' && (
        <line x1="50" y1="32" x2="50" y2="68" stroke="#111" strokeWidth={stroke} />
      )}
    </svg>
  );
}
