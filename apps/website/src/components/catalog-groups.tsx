import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Category } from '@hitech/types';
import { categories as defaultCategories } from '@/data/categories';
import { productCount } from '@/lib/product-count';
import type { PublicProduct } from '@/lib/public-product';
import { CategoryIcon } from './icons';
import { ProductRow } from './product-card';

export function CategoryHeading({ category, count, action }: { category: Category; count?: number; action?: ReactNode }) {
  // Test kits have no representative artwork, so they use their icon instead.
  return <div className="catalog-heading">
    <span className="catalog-heading-media">{category.id === 'rapid-test-kits' ? <CategoryIcon category={category.id} size={20} /> : <Image src={category.image} alt="" fill sizes="96px" />}</span>
    <div><h2 id={`category-${category.id}`}>{category.name}</h2><p>{category.description}</p></div>
    {count !== undefined && <div className="catalog-heading-meta"><span>{productCount(count)}</span>{action}</div>}
  </div>;
}

export function CatalogGroups({ products, categories = defaultCategories, action }: { products: readonly PublicProduct[]; categories?: readonly Category[]; action?: (category: Category) => ReactNode }) {
  return <div className="catalog-groups">{categories.map(category => {
    const items = products.filter(product => product.category === category.id);
    if (!items.length) return null;
    return <section key={category.id} aria-labelledby={`category-${category.id}`} className="catalog-group">
      <CategoryHeading category={category} count={items.length} action={action?.(category)} />
      <div className="product-rows">{items.map(product => <ProductRow key={product.id} product={product} />)}</div>
    </section>;
  })}</div>;
}
