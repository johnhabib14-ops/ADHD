import { HabibLogo } from './HabibLogo';

export interface BrandMarkProps {
  variant?: 'hero' | 'compact' | 'footer';
  productName?: string;
  className?: string;
}

export function BrandMark({
  variant = 'hero',
  productName = 'DCAIT-1',
  className = '',
}: BrandMarkProps) {
  const logoSize = variant === 'hero' ? 72 : variant === 'compact' ? 40 : 28;

  return (
    <div className={`brand-mark brand-mark--${variant} ${className}`.trim()}>
      <HabibLogo size={logoSize} />
      <div className="brand-mark__text">
        {variant !== 'footer' && (
          <span className="brand-mark__product">{productName}</span>
        )}
        <span className="brand-mark__byline">
          {variant === 'footer' ? 'Created by Habib Labs' : 'by Habib Labs'}
        </span>
      </div>
    </div>
  );
}
