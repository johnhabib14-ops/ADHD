import { PRODUCT_NAME } from '@dcait/core';
import { DcaitLogo } from './DcaitLogo';
import { HabibLogo } from './HabibLogo';

export interface BrandMarkProps {
  variant?: 'hero' | 'compact' | 'footer';
  productName?: string;
  className?: string;
}

export function BrandMark({
  variant = 'hero',
  productName = PRODUCT_NAME,
  className = '',
}: BrandMarkProps) {
  const productLogoSize = variant === 'hero' ? 88 : variant === 'compact' ? 44 : 32;
  const companyLogoSize = variant === 'hero' ? 28 : 22;

  return (
    <div className={`brand-mark brand-mark--${variant} ${className}`.trim()}>
      <DcaitLogo size={productLogoSize} />
      <div className="brand-mark__text">
        {variant !== 'footer' && (
          <span className="brand-mark__product">{productName}</span>
        )}
        <div className="brand-mark__company">
          <HabibLogo size={companyLogoSize} />
          <span className="brand-mark__byline">
            {variant === 'footer' ? 'Created by Habib Labs' : 'by Habib Labs'}
          </span>
        </div>
      </div>
    </div>
  );
}
