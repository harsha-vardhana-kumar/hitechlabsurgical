import { categories } from '../data/categories';
import type { PublicProduct } from './public-product';

// Kept apart from the catalogue data so client components never bundle the source records.
export function filterProducts<T extends PublicProduct>(items: readonly T[], query: string, category: string) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(product => {
    const categoryName = categories.find(item => item.id === product.category)?.name || '';
    const haystack = [product.name, product.shortDescription, product.subcategory, product.brand, categoryName, ...product.searchTerms].join(' ').toLocaleLowerCase();
    return (category === 'all' || product.category === category) && words.every(word => haystack.includes(word));
  });
}
