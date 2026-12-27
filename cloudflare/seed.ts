import { demoWorkspace as adminBaseline } from "../apps/admin/src/data/demo";
import { emptyWorkspace } from "../apps/billing/src/data/demo";
import type { AdminWorkspace } from "../packages/types/src/admin";
import { productFields } from "../apps/admin/src/domain/projections";
/** Preserve verified catalogue, bundled artwork and drafts; no fictional users or enquiries. */
export function cleanAdmin(): AdminWorkspace {
  const w=adminBaseline();
  w.environment="production";
  w.enquiries=[];
  w.users=[];
  w.activity=[];
  w.publishing=[];
  w.settings.published={business:structuredClone(w.settings.business),site:structuredClone(w.settings.site)};
  w.settings.publishedRevision=w.settings.revision;
  // Preserve only what the existing approved website already exposes. Review
  // flags still block later publishing; this does not invent specifications.
  w.products.forEach(p=>{
    p.internalNotes="Imported from the existing public catalogue. Verify details before the next publication.";
    p.status="Published";
    p.published={id:p.id,...productFields(p),publishedAt:"2026-12-26T00:00:00.000Z"};
    p.publishedRevision=p.revision;
  });
  return w;
}
export function cleanBilling() {
  const w=emptyWorkspace();
  w.settings.gstEnabled=true;
  return w;
}
