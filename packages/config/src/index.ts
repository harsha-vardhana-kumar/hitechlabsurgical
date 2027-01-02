import { publicIdentity } from './public-identity';
export const company = {
  name: publicIdentity.tradeName,
  shortName: 'HITECH',
  domain: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname : publicIdentity.domain,
  url: process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || publicIdentity.website,
  description: 'Laboratory equipment, diagnostic products, consumables and scientific supplies for healthcare, research and educational institutions.',
  phone: process.env.NEXT_PUBLIC_COMPANY_PHONE?.trim() || '',
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL?.trim() || '',
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS?.trim() || '',
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, '') || '',
  // The full-logo artwork carries a retired descriptor, so the mark is paired with the live trade name.
  logo: { light: '/brand/hitech-mark.svg', dark: '/brand/hitech-mark-white.svg' },
  allowIndexing: process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true' && process.env.VERCEL_ENV !== 'preview',
} as const;
