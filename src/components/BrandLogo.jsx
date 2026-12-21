import React from 'react';

/**
 * Reusable Fintrack AI brand lockup using compressed fast-loading WebP app icon.
 */
export default function BrandLogo({ size = 'md', showWordmark = true, variant = 'badge', className = '' }) {
  const px = size === 'sm' ? 32 : size === 'lg' ? 46 : size === 'xl' ? 56 : 38;
  const src = variant === 'mark' ? '/assets/fintrack-logo.png' : '/assets/fintrack-app-icon.webp';

  return (
    <span className={`ft-brand-lockup ft-brand-${size} ${className}`}>
      <img
        src={src}
        alt="Fintrack AI"
        width={px}
        height={px}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`ft-brand-icon ${variant === 'mark' ? 'ft-brand-icon-bare' : ''}`}
      />
      {showWordmark && <span className="ft-brand-wordmark">Fintrack AI</span>}
    </span>
  );
}
