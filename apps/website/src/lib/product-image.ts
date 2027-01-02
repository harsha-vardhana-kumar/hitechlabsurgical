import type { CategoryId } from '@hitech/types';
import { getCategory } from '../data/categories';

// The shared category artwork would show a different item for these entries,
// so they use the neutral brand panel until an approved photograph exists.
const unrepresentedProducts = new Set(['hemometer', 'pipettes', 'fixed-pipettes', 'test-tube-holders', 'forceps', 'urine-strips', 'blood-grouping-kits']);
const unrepresentedCategories = new Set<CategoryId>(['rapid-test-kits']);

export type ProductImage = { kind: 'photo' | 'illustration'; src: string } | { kind: 'placeholder' };

export function getProductImage(product: { slug: string; category: CategoryId; image: string | null; categoryImage?: string }): ProductImage {
  if (product.image) return { kind: 'photo', src: product.image };
  const artwork = product.categoryImage || getCategory(product.category)?.image;
  if (!artwork || unrepresentedProducts.has(product.slug) || unrepresentedCategories.has(product.category)) return { kind: 'placeholder' };
  return { kind: 'illustration', src: artwork };
}
