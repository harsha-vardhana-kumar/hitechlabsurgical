import type { Metadata } from 'next';
import { company } from '@/config/company';

const shareImage = { url: '/brand/hitech-share.png', width: 1200, height: 630, alt: `${company.name}: laboratory and diagnostic supplies` };

export function pageMetadata(title: string, description: string, path: string): Metadata {
  const url = `${company.url}${path}`;
  return { title, description, alternates: { canonical: url },
    openGraph: { title: `${title} | ${company.name}`, description, url, siteName: company.name, locale: 'en_IN', type: 'website', images: [shareImage] },
    twitter: { card: 'summary_large_image', title: `${title} | ${company.name}`, description, images: [shareImage] },
  };
}
