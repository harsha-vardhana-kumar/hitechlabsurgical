import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Boxes, ClipboardList, Dna, FlaskConical, GraduationCap, Headset, Hospital, LayoutGrid, Microscope, PackageCheck } from 'lucide-react';
import { SectionHeading } from '@hitech/ui';
import { industries } from '@/data/industries';
import { getCatalogue, metadataForPage } from '@/services/published';
import { CategoryIcon, IndustryIcon } from '@/components/icons';
import { ProductCard } from '@/components/product-card';
import { QuoteCta, TextLink } from '@/components/common';
import { company } from '@/config/company';
import { productCount } from '@/lib/product-count';

export const generateMetadata = async () => { const m = await metadataForPage('home','Laboratory & Diagnostic Supplies', `Explore laboratory equipment, consumables, diagnostic reagents and scientific supplies from ${company.name}. Request a B2B quotation.`, '/'); return {...m,title:{absolute:typeof m.title === 'string' ? (m.title.includes(company.name) ? m.title : `${company.name} | ${m.title}`) : company.name}}; };
const audiences = [
  { icon: Microscope, name: 'Laboratories' },
  { icon: Hospital, name: 'Healthcare' },
  { icon: GraduationCap, name: 'Research & education' },
  { icon: Dna, name: 'Life sciences' },
];
const values = [
  { icon: Boxes, title: 'A considered product range', text: 'Equipment, consumables and diagnostic supplies, brought together for simpler sourcing.' },
  { icon: PackageCheck, title: 'Supply with clarity', text: 'Discuss availability, brands and specifications before you place your order.' },
  { icon: ClipboardList, title: 'Procurement that fits', text: 'Share your requirements, quantities and preferred formats for a tailored quotation.' },
  { icon: Headset, title: 'A team you can talk to', text: 'Get support with product enquiries and the details that matter to your facility.' },
];

export default async function Home() {
  const {products,categories: allCategories,site} = await getCatalogue();
  const page=site?.pages.find(p=>p.id==='home');
  const categories=page?.featuredCategoryIds.length ? page.featuredCategoryIds.flatMap(id=>allCategories.filter(c=>c.id===id)) : allCategories;
  const featured=site?.settings?.site.showFeatured===false ? [] : site?.settings?.site.homepageFeaturedIds.length ? site.settings.site.homepageFeaturedIds.flatMap(id=>products.filter(p=>p.id===id)).slice(0,4) : products.filter(p=>p.featured).slice(0,4);
  const countIn = (category: string) => productCount(products.filter(product => product.category === category).length);
  return <>
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-content">
          <p className="eyebrow"><span className="eyebrow-line" />LABORATORY &amp; DIAGNOSTIC SUPPLIES</p>
          <h1>{page?.heading || <>Reliable supplies.<br />For the science<br /><span>that matters.</span></>}</h1>
          <p className="hero-description">{page?.description || 'From everyday lab essentials to specialised diagnostic products. Supporting the people who move healthcare and research forward.'}</p>
          <div className="button-row">
            <Link className="button button-primary" href={page?.ctaLink || "/products"}>{page?.ctaLabel || "Explore Products"} <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link className="button button-outline" href="/contact">Request a Quote <ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
          <p className="hero-note"><FlaskConical size={18} aria-hidden="true" />Built around your laboratory’s needs.</p>
        </div>
        <div className="hero-visual">
          <div className="hero-image-frame">
            <Image src="/images/laboratory.webp?view=hero" alt="Illustrative modern microscope and laboratory glassware on a blue laboratory bench" fill sizes="(max-width: 700px) 100vw, 50vw" loading="eager" fetchPriority="high" className="hero-image" />
            <span className="image-caption">Illustrative laboratory image</span>
          </div>
          <div className="hero-strip"><span>PRECISION IN EVERY REQUIREMENT</span><p>Your work matters. So do your supplies.</p></div>
        </div>
      </div>
    </section>

    <div className="audience-strip"><div className="container">
      <span>SUPPORTING YOUR WORK IN</span>
      {audiences.map(item => <p key={item.name}><item.icon size={20} aria-hidden="true" />{item.name}</p>)}
    </div></div>

    <section className="section container">
      <div className="section-top"><SectionHeading eyebrow="OUR PRODUCT RANGE" title="Everyday essentials. Specialised solutions.">Find the supplies your facility needs, all in one place.</SectionHeading><TextLink href="/products">View all products</TextLink></div>
      <div className="category-feature-grid">{categories.slice(0, 3).map(category => <Link href={`/products?category=${category.id}`} className="category-feature" key={category.id}>
        <div className="category-feature-image"><Image src={category.image} alt={`Illustrative ${category.shortName.toLowerCase()} collection`} fill sizes="(max-width: 700px) 90vw, 33vw" /></div>
        <div className="category-feature-copy">
          <h3>{category.name}</h3><p>{category.description}</p>
          <span className="category-feature-foot">{countIn(category.id)}<ArrowUpRight size={18} aria-hidden="true" /></span>
        </div>
      </Link>)}</div>
      <div className="category-mini-grid">
        {categories.slice(3).map(category => <Link className="category-mini" key={category.id} href={`/products?category=${category.id}`}><span className="icon-tile"><CategoryIcon category={category.id} /></span><span>{category.name}</span></Link>)}
        <Link className="category-mini is-all" href="/products"><span className="icon-tile"><LayoutGrid size={20} strokeWidth={1.75} aria-hidden="true" /></span><span>All Products</span></Link>
      </div>
      <p className="caption-note">Category imagery is illustrative. Ask our team for exact product photographs.</p>
    </section>

    <section className="why-section"><div className="container why-grid">
      <div><SectionHeading eyebrow="THE HITECH APPROACH" title="Good science needs a dependable supply partner.">We focus on the details of procurement, so you can focus on the work in front of you.</SectionHeading><TextLink href="/about">Get to know Hitech</TextLink></div>
      <div className="values-grid">{values.map(value => <div className="value-item" key={value.title}><span className="icon-tile"><value.icon size={20} strokeWidth={1.75} aria-hidden="true" /></span><h3>{value.title}</h3><p>{value.text}</p></div>)}</div>
    </div></section>

    <section className="section container">
      <div className="section-top"><SectionHeading eyebrow="EXPLORE THE CATALOGUE" title="Essentials for your laboratory.">A selection from our equipment, consumables and reagent range.</SectionHeading><TextLink href="/products">Browse catalogue</TextLink></div>
      <div className="featured-grid">{featured.map(product => <ProductCard product={product} key={product.id} />)}</div>
    </section>

    <section className="section section-flush container">
      <div className="section-top"><SectionHeading eyebrow="INDUSTRIES WE SERVE" title="Different disciplines. Shared standards.">Supporting procurement across healthcare, science and education.</SectionHeading><TextLink href="/industries">Explore industries</TextLink></div>
      <div className="industry-grid">{industries.map(item => <Link href={`/products?category=${item.category}`} className="industry-tile" key={item.name}>
        <span className="icon-tile"><IndustryIcon name={item.icon} /></span>
        <div><h3>{item.name}</h3><p>Explore {allCategories.find(c=>c.id===item.category)?.shortName.toLowerCase() || "products"}</p></div>
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>)}</div>
    </section>
    <QuoteCta heading={page?.procurementHeading} description={page?.procurementDescription} />
  </>;
}
