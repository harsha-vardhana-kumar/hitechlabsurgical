import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getCategory } from '@/data/categories';
import { getProductImage } from '@/lib/product-image';
import type { PublicProduct } from '@/lib/public-product';
import { ProductVisual } from './product-visual';

type CardProduct = Pick<PublicProduct, 'id' | 'name' | 'slug' | 'category' | 'shortDescription' | 'image' | 'imageAlt' | 'categoryName' | 'categoryImage'>;
type Props = { product: CardProduct; eager?: boolean; showCategory?: boolean; heading?: 'h2' | 'h3' };

const enquiry = (name: string) => `/contact?product=${encodeURIComponent(name)}`;

/** Image-led card for short, curated rows. */
export function ProductCard({ product, eager = false }: Props) {
  return <article className="product-card">
    <ProductVisual image={getProductImage(product)} category={product.category} name={product.name} alt={product.imageAlt} eager={eager} />
    <div className="product-card-content">
      <p className="product-category">{product.categoryName || getCategory(product.category)?.shortName}</p>
      <h3><Link className="card-link" href={`/products/${product.slug}`}>{product.name}</Link></h3>
      <p className="product-description">{product.shortDescription}</p>
      <Link className="product-enquire" href={enquiry(product.name)} aria-label={`Enquire about ${product.name}`}>Enquire <ArrowUpRight size={16} aria-hidden="true" /></Link>
    </div>
  </article>;
}

/** Compact card for browsing many products without repeating large shared artwork. */
export function ProductRow({ product, eager = false, showCategory = false, heading: Heading = 'h3' }: Props) {
  return <article className="product-row">
    <ProductVisual image={getProductImage(product)} category={product.category} name={product.name} variant="thumb" eager={eager} />
    <div className="product-row-content">
      {showCategory && <p className="product-category">{product.categoryName || getCategory(product.category)?.shortName}</p>}
      <Heading><Link className="card-link" href={`/products/${product.slug}`}>{product.name}</Link></Heading>
      <p className="product-description">{product.shortDescription}</p>
      <div className="product-row-foot"><span>{product.id}</span><Link className="product-enquire" href={enquiry(product.name)} aria-label={`Enquire about ${product.name}`}>Enquire <ArrowUpRight size={16} aria-hidden="true" /></Link></div>
    </div>
  </article>;
}
