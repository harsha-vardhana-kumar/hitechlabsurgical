import type { Product } from '@hitech/types';

/** Catalogue fields that may reach a visitor's browser. Internal review fields are excluded. */
export type PublicProduct = Omit<Product, 'needsReview' | 'reviewNotes'>;

// An explicit allow-list: a new internal field stays private until it is added here.
export function toPublicProduct(product: Product): PublicProduct {
  return {
    id: product.id, name: product.name, slug: product.slug, category: product.category, categoryName: product.categoryName, categoryImage: product.categoryImage, subcategory: product.subcategory,
    shortDescription: product.shortDescription, description: product.description, image: product.image, imageAlt: product.imageAlt,
    brand: product.brand, packSize: product.packSize, specifications: product.specifications,
    featured: product.featured, status: product.status, searchTerms: product.searchTerms,
  };
}
