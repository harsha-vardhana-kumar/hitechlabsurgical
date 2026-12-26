import { demoWorkspace as adminBaseline } from "../apps/admin/src/data/demo";
import { emptyWorkspace } from "../apps/billing/src/data/demo";
import type { AdminWorkspace } from "../packages/types/src/admin";
/** Preserve verified catalogue, bundled artwork and drafts; no fictional users or enquiries. */
export function cleanAdmin(): AdminWorkspace {
  const w=adminBaseline();
  w.environment="production";
  w.enquiries=[];
  w.users=[];
  w.activity=[];
  w.publishing=[];
  w.products.forEach(p=>{p.internalNotes="Imported catalogue draft; verify product details before publishing.";});
  return w;
}
export const cleanBilling=emptyWorkspace;
