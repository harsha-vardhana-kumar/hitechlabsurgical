import type { MetadataRoute } from 'next';
import { company } from '@/config/company';
import { getCatalogue } from '@/services/published';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> { const {products}=await getCatalogue(); return [...['','/products','/about','/industries','/contact'].map(path => ({url:`${company.url}${path}`,changeFrequency:'monthly' as const,priority:path === '' ? 1 : .8})),...products.map(product => ({url:`${company.url}/products/${product.slug}`,changeFrequency:'monthly' as const,priority:.6}))]; }
