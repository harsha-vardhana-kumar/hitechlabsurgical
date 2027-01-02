import type { BillingDocument, Workspace } from "../domain/types";
import { credited, outstanding, paid, totals } from "../domain/selectors";
import { formatDate, money } from "../domain/dates";
import {
  documentLogo,
  isReturnKind,
  originalReference,
  stateLabel,
} from "../domain/display";
export function documentContent(w: Workspace, d: BillingDocument) {
  const business = d.businessSnapshot || w.settings,
    party = d.partySnapshot || w.parties.find((p) => p.id === d.partyId),
    total = totals(d);
  const summary: [string, string][] = [["Subtotal", money(total.subtotal)]];
  if (total.discount) summary.push(["Discount", `−${money(total.discount)}`]);
  summary.push(["Taxable value", money(total.taxable)]);
  if (total.cgst || total.sgst)
    summary.push(
      ["CGST", money(total.cgst)],
      [d.taxPolicy.stateTaxLabel, money(total.sgst)],
    );
  if (total.igst) summary.push(["IGST", money(total.igst)]);
  if (total.unallocatedTax)
    summary.push(["GST · state required", money(total.unallocatedTax)]);
  if (total.roundOff) summary.push(["Round off", money(total.roundOff)]);
  summary.push(["Grand total", money(total.grandTotal)]);
  if (["invoice", "purchase-bill"].includes(d.kind)) {
    if (credited(w, d.id))
      summary.push(["Credits / returns", money(credited(w, d.id))]);
    summary.push(
      ["Paid", money(paid(w, d.id))],
      ["Balance due", money(outstanding(w, d))],
    );
  }
  const bank: [string, string][] = [
    ["Bank", business.bankName],
    ["Account name", business.accountName],
    ["Account number", business.accountNumber],
    ["IFSC", business.ifsc],
    ["Branch", business.branch],
    ["UPI", business.upi],
  ];
  return {
    business,
    logo: documentLogo(business.logo),
    partyHeading: d.kind.startsWith("purchase") ? "Supplier" : "Bill to",
    dates: [
      `Date: ${formatDate(d.date)}`,
      // A credit note or return settles an existing balance, so it has no due date to print.
      d.dueDate && !isReturnKind(d.kind)
        ? `${d.kind === "quotation" ? "Valid until" : "Due date"}: ${formatDate(d.dueDate)}`
        : "",
    ].filter(Boolean),
    details: [
      originalReference(w, d),
      d.placeOfSupply ? `Place of supply: ${stateLabel(d.placeOfSupply)}` : "",
      d.reference ? `Reference: ${d.reference}` : "",
      d.paymentTerms && !isReturnKind(d.kind)
        ? `Payment terms: ${d.paymentTerms}`
        : "",
      d.salesperson ? `Salesperson: ${d.salesperson}` : "",
      d.deliveryReference ? `Delivery: ${d.deliveryReference}` : "",
    ].filter(Boolean),
    shipTo:
      d.shippingAddress && d.shippingAddress !== d.billingAddress
        ? d.shippingAddress
        : "",
    party,
    total,
    summary,
    bank: bank.filter(([, value]) => value),
    businessLines: [
      business.legalName,
      business.address,
      [business.city, business.state, business.pincode]
        .filter(Boolean)
        .join(", "),
      [business.phone, business.email].filter(Boolean).join(" · "),
      business.gstin ? `GSTIN: ${business.gstin}` : "",
    ].filter(Boolean),
  };
}
