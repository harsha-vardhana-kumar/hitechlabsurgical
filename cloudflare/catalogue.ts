import type { AdminWorkspace, PublishedSite } from "@hitech/types/admin";
import type { Workspace } from "../apps/billing/src/domain/types";
import { blankProduct, audit } from "../apps/billing/src/services/commands";
import { publishedSite } from "../apps/admin/src/domain/projections";
import { WorkspaceStore, type Database } from "./store";
import { cleanAdmin } from "./seed";
export async function readCatalogue(db: Database): Promise<PublishedSite> {
  // The public reader does not read enquiries, private settings, users or audit.
  const [result] = await db.batch([db.prepare("SELECT collection,payload FROM workspace_records WHERE collection IN ('products','categories','pages','media','settings') ORDER BY collection,position").bind()]);
  const w=cleanAdmin();
  if (result.results?.length) {
    w.products=[];w.categories=[];w.pages=[];w.media=[];
    for (const row of result.results) {
      const value=JSON.parse(String(row.payload));
      if(row.collection==="settings") w.settings=value;
      else if(row.collection==="products") w.products.push(value);
      else if(row.collection==="categories") w.categories.push(value);
      else if(row.collection==="pages") w.pages.push(value);
      else if(row.collection==="media") w.media.push(value);
    }
  }
  return publishedSite(w);
}
/** Stable website identity crosses the boundary; no price, stock or accounting
 * field ever comes from Admin. Existing billing products and history survive
 * unpublishing/archiving. New identities need commercial setup before use. */
export function syncCatalogue(w: Workspace, catalogue: PublishedSite, actor: {id:string;name:string;role:"Owner";demo:boolean}) {
  let added=0;
  for (const p of catalogue.products) {
    if(w.products.some(x=>x.catalogueProductId===p.id)) continue;
    const sameSku=p.sku && w.products.find(x=>x.sku.toLowerCase()===p.sku.toLowerCase());
    if (sameSku) continue; // Never silently merge unrelated commercial records.
    const id="catalogue:"+p.id;
    if(w.products.some(x=>x.id===id)) continue;
    let sku=p.sku || p.id, suffix=1;
    while(w.products.some(x=>x.sku.toLowerCase()===sku.toLowerCase())) sku=`${p.id}-${suffix++}`;
    w.products.push({...blankProduct(),id,catalogueProductId:p.id,name:p.name,sku,category:catalogue.categories.find(c=>c.id===p.categoryId)?.name || "",subcategory:p.subcategory,brand:p.brand,model:p.model,packSize:p.packSize,catalogueNumber:p.catalogueNumber,active:false,notes:"Imported website identity. Set unit, HSN, GST rate and prices, then activate for billing."});
    added++;
  }
  if(added) audit(w,actor,"Catalogue identities imported","catalogue",String(added));
  return added;
}
export const adminStore = (db: Database) => new WorkspaceStore<AdminWorkspace>(db,cleanAdmin);
