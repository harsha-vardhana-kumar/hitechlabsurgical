import { cache } from 'react';
import type { Category, Product } from '@hitech/types';
import type { PublishedSite, Seo } from '@hitech/types/admin';
import { products as baselineProducts } from '../data/products';
import { categories as baselineCategories } from '../data/categories';
import { company } from '../config/company';
import { pageMetadata } from '../lib/metadata';
export const getPublishedSite = cache(async (): Promise<PublishedSite | null> => {
  const base = process.env.HITECH_CONTENT_API_URL;
  if (!base) return null;
  const url = new URL(base);
  // Loopback is reserved for the isolated integration server; deployed endpoints require HTTPS.
  if (url.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('Invalid content service configuration.');
  const result = await fetch(base.replace(/\/$/,'')+'/site', {cache:'no-store',signal:AbortSignal.timeout(8000)});
  if (!result.ok) throw new Error('Website content is temporarily unavailable.');
  const site = await result.json() as PublishedSite;
  if(site.schemaVersion !== 1 || site.environment !== 'production' || !Array.isArray(site.products) || !Array.isArray(site.categories)) throw new Error('Website content is temporarily unavailable.');
  return site;
});
export const getCatalogue = cache(async () => {
  const site=await getPublishedSite();
  if(!site) return {products:baselineProducts.filter(p=>p.status==='active'),categories:baselineCategories,site:null};
  const categories:Category[]=site.categories.map(c=>({id:c.id,name:c.name,shortName:c.name,description:c.description,image:site.media.find(m=>m.id===c.imageId)?.url || '/images/product-placeholder.svg'}));
  const products:Product[]=site.products.map(p=>({id:p.id,name:p.name,slug:p.slug,category:p.categoryId,categoryName:categories.find(c=>c.id===p.categoryId)?.name,categoryImage:categories.find(c=>c.id===p.categoryId)?.image,subcategory:p.subcategory,shortDescription:p.shortDescription,description:p.description,image:site.media.find(m=>m.id===p.imageId)?.url || null,imageAlt:site.media.find(m=>m.id===p.imageId)?.alt,brand:p.brand,packSize:p.packSize,specifications:p.specifications,featured:p.featured,status:'active',needsReview:false,searchTerms:p.keywords}));
  return {products,categories,site};
});
export async function getPublicCompany() {
  const site=await getPublishedSite(),b=site?.settings?.business;
  if(!b) return company;
  return {...company,phone:b.phone1,email:b.email,address:[b.addressLine1,b.addressLine2,b.city,b.district,b.pincode].filter(Boolean).join(', '),whatsapp:b.whatsapp.replace(/\D/g,'')};
}
export function seoMetadata(seo:Seo | undefined,title:string,description:string,path:string,site:PublishedSite|null) {
  const result=pageMetadata(seo?.title || title,seo?.description || description,path);
  if(!seo) return result;
  const image=site?.media.find(m=>m.id===seo.ogImageId)?.url;
  return {...result,alternates:{canonical:seo.canonical || company.url+path},robots:{index:seo.index && company.allowIndexing,follow:seo.follow},openGraph:{...result.openGraph,title:seo.ogTitle||seo.title||title,description:seo.ogDescription||seo.description||description,...(image?{images:[image]}:{})}};
}
export async function metadataForPage(id:string,title:string,description:string,path:string) {
  const site=await getPublishedSite();
  return seoMetadata(site?.pages.find(p=>p.id===id)?.seo,title,description,path,site);
}
