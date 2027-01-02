'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { CategoryId } from '@hitech/types';
import { getCategory } from '@/data/categories';
import type { ProductImage } from '@/lib/product-image';
import { CategoryIcon } from './icons';

type Props = {
  image: ProductImage;
  category: CategoryId;
  name: string;
  alt?: string;
  variant?: 'card' | 'thumb' | 'large';
  eager?: boolean;
};
const sizes = {
  card: '(max-width: 700px) 50vw, (max-width: 1150px) 33vw, 250px',
  thumb: '96px',
  large: '(max-width: 700px) 100vw, 50vw',
};

export function ProductVisual({ image, category, name, alt, variant = 'card', eager = false }: Props) {
  const [failed, setFailed] = useState(false);
  const label = getCategory(category)?.shortName || 'Laboratory';
  if (failed || image.kind === 'placeholder') {
    return <div className={`product-visual is-placeholder product-visual-${variant}`} role={variant === 'thumb' ? undefined : 'img'} aria-label={variant === 'thumb' ? undefined : `No photograph of ${name} yet; available on request`} aria-hidden={variant === 'thumb' || undefined}>
      {variant === 'thumb' ? <CategoryIcon category={category} size={20} /> : <>
        <Image className="placeholder-mark" src="/brand/hitech-mark-dark.svg" width={96} height={96} alt="" unoptimized />
        <span className="placeholder-label"><CategoryIcon category={category} size={16} />{label}</span>
        <span className="placeholder-note">Product photo on request</span>
      </>}
    </div>;
  }
  const illustrative = image.kind === 'illustration';
  // Separate the above-fold illustration URL from lazy thumbnails of the same asset.
  const src = illustrative && eager ? `${image.src}?view=lead` : image.src;
  const text = illustrative ? `Illustrative ${label.toLowerCase()} image; exact product photo available on enquiry` : alt || name;
  return <div className={`product-visual product-visual-${variant}`}>
    <Image src={src} alt={variant === 'thumb' ? '' : text} fill sizes={sizes[variant]} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
    {illustrative && variant === 'card' && <span className="image-caption">Illustrative image</span>}
  </div>;
}
