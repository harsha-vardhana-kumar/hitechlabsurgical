import { Suspense } from 'react';
import { Breadcrumbs, PageIntro } from '@/components/common';
import { ContactDetails } from '@/components/footer';
import { QuoteForm } from '@/components/quote-form';
import { company } from '@/config/company';
import { pageMetadata } from '@/lib/metadata';

export const metadata = pageMetadata('Contact & Request a Quote', `Tell ${company.name} about your laboratory and diagnostic supply requirements. Prepare a product quotation enquiry for your organisation.`, '/contact');
const steps = [
  { title: 'Share your requirements', text: 'Tell us which products and quantities you need.' },
  { title: 'Confirm the details', text: 'Brands, pack sizes and specifications are checked during quotation.' },
  { title: 'Plan your procurement', text: 'Discuss availability and fulfilment before confirming an order.' },
];

export default function ContactPage() {
  return <>
    <div className="page-banner"><div className="container"><Breadcrumbs items={[{ label: 'Contact' }]} /><PageIntro eyebrow="LET’S TALK PROCUREMENT" title="Tell us what you’re looking for.">A single product, routine supplies or a complete requirement list. Start your enquiry with the details that matter to your facility.</PageIntro></div></div>
    <div className="container contact-layout">
      <Suspense fallback={<div className="enquiry-form" role="status">Loading enquiry form…</div>}><QuoteForm /></Suspense>
      <aside className="contact-aside">
        <h2>A clearer path from requirement to quotation.</h2>
        <p>Include your organisation, product names and quantities. Preferred brands or instrument models help us understand your requirement.</p>
        <ol className="contact-steps">{steps.map((step, index) => <li key={step.title}><span aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>
        <ContactDetails />
      </aside>
    </div>
  </>;
}
