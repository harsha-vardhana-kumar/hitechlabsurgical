import type {
  Activity,
  AdminWorkspace,
  ContentPage,
} from "@hitech/types/admin";
import { humanDate } from "@hitech/utils";
import { unpublished } from "../domain/projections";

/* Display only. Nothing here writes to, or changes the shape of, the workspace. */

const verbs: Record<string, [subject: string, verb: string]> = {
  "product.created": ["Product", "created"],
  "product.updated": ["Product", "updated"],
  "product.action.publish": ["Product", "published"],
  "product.action.unpublish": ["Product", "unpublished"],
  "product.action.archive": ["Product", "archived"],
  "product.action.review": ["Product", "sent for review"],
  "product.action.duplicate": ["Product", "created as a copy"],
  "category.save": ["Category", "saved"],
  "category.move": ["Category", "reordered"],
  "category.publish": ["Category", "published"],
  "category.unpublish": ["Category", "unpublished"],
  "category.delete": ["Category", "deleted"],
  "media.upload": ["Image", "uploaded"],
  "media.save": ["Image", "details updated"],
  "media.delete": ["Image", "deleted"],
  "enquiry.createDemo": ["Sample enquiry", "created"],
  "enquiry.update": ["Enquiry", "updated"],
  "page.save": ["Page", "updated"],
  "page.publish": ["Page", "published"],
  "settings.save": ["Business & website settings", "updated"],
  "settings.publish": ["Business & website settings", "published"],
  "user.save": ["Demo user", "saved"],
  "seo.save": ["Search metadata for", "updated"],
};
function recordName(w: AdminWorkspace, a: Activity): string {
  const id = a.entityId;
  const product = () => w.products.find((p) => p.id === id)?.name;
  const page = () => w.pages.find((p) => p.id === id)?.title;
  const enquiry = w.enquiries.find((e) => e.id === id);
  switch (a.entity) {
    case "Product":
      return product() ?? "";
    case "Category":
      return w.categories.find((c) => c.id === id)?.name ?? "";
    case "Media":
      return w.media.find((m) => m.id === id)?.fileName ?? "";
    case "Enquiry":
      return enquiry ? `from ${enquiry.organisation || enquiry.name}` : "";
    case "Content":
      return page() ?? "";
    case "SEO":
      return product() ?? page() ?? "";
    case "User":
      return w.users.find((u) => u.id === id)?.name ?? "";
    default:
      return "";
  }
}
/** "product.updated" on HL-005 becomes "Product Pipettes updated". */
export function describeActivity(w: AdminWorkspace, a: Activity): string {
  const known = verbs[a.action];
  if (!known) {
    const words = a.action.replace(/[._]+/g, " ").trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  const [subject, verb] = known;
  const name =
    recordName(w, a) ||
    (a.entity === "SEO" ? "a record" : a.entity === "Settings" ? "" : a.entityId);
  return [subject, name, verb].filter(Boolean).join(" ");
}
const mimeNames: Record<string, string> = {
  "image/webp": "WebP",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
};
/** Turns stored activity metadata into a short readable phrase. */
export function describeDetails(metadata: Activity["metadata"]): string {
  const { previousStatus, status, revision, mime, bytes, ...rest } = metadata;
  const parts: string[] = [];
  if (status !== undefined)
    parts.push(
      previousStatus !== undefined && previousStatus !== status
        ? `Status changed from ${previousStatus} to ${status}`
        : `Status ${status}`,
    );
  if (revision !== undefined) parts.push(`Version ${revision}`);
  if (mime !== undefined) parts.push(mimeNames[String(mime)] ?? String(mime));
  if (typeof bytes === "number")
    parts.push(`${Math.max(1, Math.round(bytes / 1024))} KB`);
  for (const [key, value] of Object.entries(rest))
    parts.push(`${key.replace(/([A-Z])/g, " $1").toLowerCase()}: ${value}`);
  return parts.join(" · ");
}
export type PendingRecord = ReturnType<typeof unpublished>[number] & {
  flagged: boolean;
};
export interface PendingGroup {
  type: string;
  title: string;
  hint: string;
  rows: PendingRecord[];
}
/** Ordered so that records others depend on come first. */
const pendingTypes: [type: string, title: string, hint: string][] = [
  ["Settings", "Settings", "Trade name, contact details and site configuration."],
  ["Category", "Categories", "Publish a category before the products inside it."],
  ["Content", "Pages", "Homepage, information pages and the footer."],
  ["Product", "Products", "Each product needs an image, descriptions and a published category."],
];
export function groupPending(w: AdminWorkspace): PendingGroup[] {
  const pending = unpublished(w);
  return pendingTypes.map(([type, title, hint]) => ({
    type,
    title,
    hint,
    rows: pending
      .filter((r) => r.type === type)
      .map((r) => ({
        ...r,
        href: type === "Category" ? `/categories/${r.id}` : r.href,
        flagged:
          type === "Product" &&
          !!w.products.find((p) => p.id === r.id)?.needsReview,
      })),
  }));
}
/** Pages are stamped on import, so only a saved change counts as an edit. */
export const lastEdited = (p: Pick<ContentPage, "revision" | "updatedAt">) =>
  p.revision > 1 ? `Edited ${humanDate(p.updatedAt)}` : "Not edited yet";
/** Counts shown on the dashboard. Archived products never count as open work. */
export function catalogueReadiness(w: AdminWorkspace) {
  const active = w.products.filter((p) => p.status !== "Archived");
  return {
    total: active.length,
    images: active.filter((p) => p.imageId).length,
    seo: active.filter((p) => p.seo.description).length,
    verified: active.filter((p) => !p.needsReview).length,
  };
}
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
