import { publicIdentity } from "@hitech/config/public-identity";
import { formatDate } from "./dates";
import { sentence, statusText } from "./status-tone";
import type { BillingDocument, DocumentKind, Workspace } from "./types";

/* Display helpers only. Nothing here is stored or used in a calculation. */

const stateNames: Record<string, string> = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
  "97": "Other Territory",
};
/** "37" reads "Andhra Pradesh (37)". A code that is not on the list is shown as entered. */
export const stateLabel = (code: string) =>
  stateNames[code] ? `${stateNames[code]} (${code})` : code;

/** Catalogue keys such as "clinical-chemistry" read "Clinical chemistry". */
export const categoryLabel = (category: string) =>
  category === "surgical-medical"
    ? "Surgical & medical"
    : /^[a-z0-9]+(-[a-z0-9]+)*$/.test(category)
      ? sentence(statusText(category))
      : category;

const day = 86_400_000;
export const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / day,
  );
export function expiryLabel(expires: string, date: string) {
  if (!expires) return "";
  const days = daysBetween(date, expires),
    unit = Math.abs(days) === 1 ? "day" : "days";
  if (!days) return "Expires today";
  return days > 0 ? `${days} ${unit} left` : `${-days} ${unit} ago`;
}

const returnKinds: DocumentKind[] = ["credit-note", "purchase-return"];
export const isReturnKind = (kind: DocumentKind) => returnKinds.includes(kind);

/** The statuses each kind of document can actually show, in working order. */
export const documentStatuses: Record<DocumentKind, string[]> = {
  quotation: [
    "draft",
    "sent",
    "accepted",
    "rejected",
    "converted",
    "expired",
    "cancelled",
  ],
  invoice: ["draft", "sent", "partially-paid", "overdue", "paid", "cancelled"],
  "purchase-order": [
    "draft",
    "issued",
    "partially-received",
    "received",
    "cancelled",
  ],
  "purchase-bill": [
    "draft",
    "received",
    "partially-paid",
    "overdue",
    "paid",
    "cancelled",
  ],
  "credit-note": ["draft", "issued", "cancelled"],
  "purchase-return": ["draft", "issued", "cancelled"],
};

/** Uses the existing link to the original document. */
export function originalReference(w: Workspace, d: BillingDocument) {
  if (!isReturnKind(d.kind) || !d.sourceId) return "";
  const source = w.documents.find((x) => x.id === d.sourceId);
  return source
    ? `Against ${source.kind === "invoice" ? "Invoice" : "Bill"}: ${source.number}`
    : "";
}

/** Dates inside service notes are stored as ISO text; show them the way the rest of the app does. */
export const readableDates = (text: string) =>
  text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (value) => formatDate(value));

const fullLogo = "/brand/hitech-logo.svg";
const compactLogo = "/brand/hitech-logo-compact.svg";
/**
 * The full-logo artwork has a retired company name drawn into it, and issued
 * documents keep that path in their snapshot. The snapshot stays as stored; the
 * page draws the compact artwork so the only company name shown is the one
 * recorded on the document.
 */
export const documentLogo = (path: string) =>
  !path || path === fullLogo ? compactLogo : path;

/** Name shown by the application itself. Documents use the name in their own business details. */
export const appName = publicIdentity.tradeName;
