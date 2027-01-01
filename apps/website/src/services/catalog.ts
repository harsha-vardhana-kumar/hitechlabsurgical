import { products } from '../data/products';
import { categories } from '../data/categories';
import { toPublicProduct } from '../lib/public-product';
import type { CategoryId, Product } from '@hitech/types';

export { filterProducts } from '../lib/filter-products';

// The only catalogue access boundary. An API-backed repository can replace this.
// Server-side only: client components must receive getPublicProducts() records.
export function getProducts() { return products.filter(product => product.status === 'active'); }
export function getPublicProducts() { return getProducts().map(toPublicProduct); }
export function getProduct(slug: string) { return getProducts().find(product => product.slug === slug); }
export function getFeaturedProducts() { return getProducts().filter(product => product.featured); }

// Where a small category cannot fill the row, continue with the categories buyers use alongside it.
const companionCategories: Partial<Record<CategoryId, CategoryId[]>> = {
  'lab-consumables': ['laboratory-accessories', 'sample-collection'],
  'laboratory-accessories': ['lab-consumables', 'laboratory-equipment'],
  'laboratory-equipment': ['laboratory-accessories'],
  urinalysis: ['sample-collection'],
  'surgical-medical': ['laboratory-equipment'],
};

/** Nearest neighbours in the same category first, then its companion categories. */
export function getRelatedProducts(product: Product, limit = 3) {
  const items = getProducts();
  const position = items.findIndex(item => item.id === product.id);
  const nearest = (category: CategoryId) => items
    .map((item, index) => ({ item, distance: Math.abs(index - position) }))
    .filter(({ item }) => item.category === category && item.id !== product.id)
    .sort((a, b) => a.distance - b.distance)
    .map(({ item }) => item);
  return [product.category, ...(companionCategories[product.category] || [])].flatMap(nearest).slice(0, limit);
}

/** Products in category order, then catalogue order: the sequence visitors browse. */
export function getBrowsingOrder() {
  return categories.flatMap(category => getProducts().filter(product => product.category === category.id));
}
export function getAdjacentProducts(product: Product) {
  const order = getBrowsingOrder();
  const index = order.findIndex(item => item.id === product.id);
  return { previous: order[index - 1], next: order[index + 1] };
}
