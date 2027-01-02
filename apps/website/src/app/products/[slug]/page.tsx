import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Badge, SectionHeading } from '@hitech/ui';
import { getCatalogue, seoMetadata } from '@/services/published';
import { getRelatedProducts } from '@/services/catalog';
import { Breadcrumbs, JsonLd, TextLink } from '@/components/common';
import { ProductVisual } from '@/components/product-visual';
import { ProductRow } from '@/components/product-card';
import { StickyQuote } from '@/components/sticky-quote';
import { getProductImage } from '@/lib/product-image';
import { company } from '@/config/company';

type Props = { params: Promise<{ slug: string }> };
export const dynamic = 'force-dynamic';
// Unknown slugs reach the explicit notFound() guard below.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const {products,site}=await getCatalogue();
  const slug=(await params).slug;
  const product=products.find(p=>p.slug===slug);
  return product ? seoMetadata(site?.products.find(p=>p.id===product.id)?.seo,product.name, `${product.shortDescription} Request a quotation from ${company.name}.`,  `/products/${product.slug}`,site) : { title: 'Product not found', robots: { index: false } };
}

export default async function ProductPage({ params }: Props) {
  const {products,categories}=await getCatalogue();
  const slug=(await params).slug;
  const product=products.find(p=>p.slug===slug);
  if (!product) notFound();
  const category = categories.find(c=>c.id===product.category);
  if (!category) notFound();
  const related = getRelatedProducts(product,3,products);
  const order=categories.flatMap(c=>products.filter(p=>p.category===c.id));
  const idx=order.findIndex(p=>p.id===product.id);
  const previous=order[idx-1],next=order[idx+1];
  const image = getProductImage(product);
  const quoteHref = `/contact?product=${encodeURIComponent(product.name)}`;
  // The heading area already shows the short description, so the note carries only what follows it.
  const furtherDetails = product.description.replace(product.shortDescription, '').trim();
  const specifications = [
    { label: 'Product reference', value: product.id },
    { label: 'Category', value: category.name },
    { label: 'Brand', value: product.brand },
    { label: 'Range', value: product.subcategory },
    { label: 'Pack size', value: product.packSize },
    ...product.specifications,
  ].filter(item => item.value?.trim());

  return <div className="container">
    <Breadcrumbs items={[{ label: 'Products', href: '/products' }, { label: category.shortName, href: `/products?category=${category.id}` }, { label: product.name }]} />
    <article className="product-detail">
      <div className="product-head">
        <Badge>{category.name}</Badge>
        <h1>{product.name}</h1>
        <p className="product-detail-description">{product.shortDescription}</p>
        <Link id="product-quote" className="button button-primary" href={quoteHref}>Request a Quote <ArrowUpRight size={18} aria-hidden="true" /></Link>
        <p className="caption-note">Quotation based supply. No online payment is required.</p>
      </div>
      <div className="product-media">
        <ProductVisual image={image} category={product.category} name={product.name} alt={product.imageAlt} variant="large" eager />
        {image.kind === 'illustration' && <p className="caption-note">Illustrative category image. Contact us for exact product photographs.</p>}
      </div>
      <div className="product-body">
        <h2>Product details</h2>
        <dl className="product-specs">{specifications.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
        <div className="product-note"><strong>Let’s confirm the details.</strong><p>{furtherDetails} Please include any required model or instrument compatibility in your enquiry.</p></div>
      </div>
    </article>
    {related.length > 0 && <section className="related-products">
      <div className="section-top"><SectionHeading eyebrow="CONTINUE EXPLORING" title="Related products" /><TextLink href={`/products?category=${category.id}`}>View this category</TextLink></div>
      <div className="product-rows">{related.map(item => <ProductRow key={item.id} product={item} showCategory />)}</div>
    </section>}
    <nav className="product-pager" aria-label="Browse products">
      {previous && <Link className="is-previous" href={`/products/${previous.slug}`}><ArrowLeft size={18} aria-hidden="true" /><span><small>Previous product</small>{previous.name}</span></Link>}
      {next && <Link className="is-next" href={`/products/${next.slug}`}><span><small>Next product</small>{next.name}</span><ArrowRight size={18} aria-hidden="true" /></Link>}
    </nav>
    <div className="assistance-box"><div><h2>Need help with your requirement?</h2><p>Share your product list and quantities with our team.</p></div><TextLink href="/contact">Talk to our team</TextLink></div>
    <StickyQuote name={product.name} href={quoteHref} watch="product-quote" />
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Product', name: product.name, description: product.shortDescription, sku: product.id, category: category.name, url: `${company.url}/products/${product.slug}`, ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}), ...(product.image ? { image: new URL(product.image,company.url).href } : {}) }} />
  </div>;
}
