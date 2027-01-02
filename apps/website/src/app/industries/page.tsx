import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { Breadcrumbs, PageIntro, QuoteCta } from '@/components/common';
import { IndustryIcon } from '@/components/icons';
import { getCategory } from '@/data/categories';
import { industries } from '@/data/industries';
import { getPublishedSite, metadataForPage } from '@/services/published';

export const generateMetadata = () => metadataForPage('industries','Industries We Serve', 'Laboratory supply procurement for diagnostic laboratories, hospitals, clinics, research, education and pharmaceutical organisations.', '/industries');
export default async function IndustriesPage() {
  const page=(await getPublishedSite())?.pages.find(p=>p.id==='industries');
  return <>
    <div className="page-banner"><div className="container"><Breadcrumbs items={[{ label: 'Industries' }]} /><PageIntro eyebrow="INDUSTRIES WE SERVE" title={page?.heading || "Supporting the places where progress happens."}>{page?.description || 'Every facility works differently. We bring a clear, practical approach to laboratory and diagnostic procurement across disciplines.'}</PageIntro></div></div>
    <section className="container industry-cards" aria-label="Industries served">{industries.map(item => <article className="industry-card" key={item.name}>
      <span className="icon-tile"><IndustryIcon name={item.icon} /></span>
      <h2><Link className="card-link" href={`/products?category=${item.category}`}>{item.name}</Link></h2>
      <p>{item.text}</p>
      <span className="text-link">Explore {getCategory(item.category)?.shortName.toLowerCase()}<ArrowRight size={18} aria-hidden="true" /></span>
    </article>)}</section>
    <QuoteCta heading={page?.procurementHeading} description={page?.procurementDescription} />
  </>;
}
