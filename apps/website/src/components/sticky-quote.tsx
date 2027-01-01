'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

/**
 * Phone-only quotation bar. It appears once the page's main quotation button has
 * scrolled away, and steps aside when the footer (which has its own link) arrives.
 */
export function StickyQuote({ name, href, watch }: { name: string; href: string; watch: string }) {
  const [hiddenBy, setHiddenBy] = useState({ button: true, footer: false });
  useEffect(() => {
    const button = document.getElementById(watch);
    const footer = document.querySelector('.site-footer');
    if (!button || !footer) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const key = entry.target === button ? 'button' : 'footer';
        setHiddenBy(previous => ({ ...previous, [key]: entry.isIntersecting }));
      }
    });
    observer.observe(button);
    observer.observe(footer);
    return () => observer.disconnect();
  }, [watch]);
  const visible = !hiddenBy.button && !hiddenBy.footer;
  return <div className="sticky-quote" data-visible={visible} hidden={!visible}>
    <p>{name}</p>
    <Link className="button button-primary" href={href}>Request a Quote<span className="sr-only"> for {name}</span> <ArrowUpRight size={18} aria-hidden="true" /></Link>
  </div>;
}
