import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { publicIdentity } from "@hitech/config/public-identity";
import type {
  BillingDocument,
  DocumentKind,
  Session,
  Workspace,
} from "../apps/billing/src/domain/types";
import { demoWorkspace, emptyWorkspace } from "../apps/billing/src/data/demo";
import {
  blankDocument,
  duplicateDocument,
  finalizeDocument,
  productLine,
  saveDocument,
} from "../apps/billing/src/services/commands";
import {
  batchStatus,
  status,
  totals,
} from "../apps/billing/src/domain/selectors";
import {
  movementTone,
  statusTone,
} from "../apps/billing/src/domain/status-tone";
import {
  appName,
  categoryLabel,
  documentLogo,
  documentStatuses,
  expiryLabel,
  originalReference,
  stateLabel,
} from "../apps/billing/src/domain/display";
import { documentContent } from "../apps/billing/src/services/document-content";
import {
  createDocumentPdf,
  PDF_CONTENT_WIDTH,
  PDF_ITEM_COLUMNS,
  PDF_TABLE_HEADER_SIZE,
} from "../apps/billing/src/services/pdf";

const s: Session = { id: "t", name: "Test Admin", role: "Admin", demo: true };
const find = (w: Workspace, id: string) =>
  w.documents.find((d) => d.id === id)!;
const billing = new URL("../apps/billing/", import.meta.url);

test("PDF item columns fill the printable width exactly", () => {
  const total = PDF_ITEM_COLUMNS.reduce((n, c) => n + c.width, 0);
  assert.ok(Math.abs(total - PDF_CONTENT_WIDTH) < 1e-9, String(total));
  assert.equal(PDF_ITEM_COLUMNS.length, 8);
  // Narrowest useful amount column: a crore-sized figure at the table's text size.
  assert.ok(PDF_ITEM_COLUMNS.every((c) => c.width >= 20));
  assert.ok(PDF_ITEM_COLUMNS[7].width >= 90);
  assert.ok(PDF_TABLE_HEADER_SIZE >= 7);
});

test("status tones follow the approved mapping and unknown values stay neutral", () => {
  const expected = {
    success: ["paid", "active", "received", "accepted"],
    info: ["sent", "issued", "converted", "recorded"],
    warning: [
      "partially-paid",
      "partially-received",
      "low-stock",
      "near-expiry",
    ],
    danger: ["overdue", "expired", "rejected", "cancelled", "quarantined"],
    neutral: ["draft", "archived", "opening", "voided", "empty"],
  };
  for (const [tone, values] of Object.entries(expected))
    for (const value of values) assert.equal(statusTone(value), tone, value);
  for (const value of ["", "anything-else", "toString", "constructor"])
    assert.equal(statusTone(value), "neutral", value);
});

test("every movement type looks different", () => {
  const looks = [
    "opening",
    "purchase",
    "sale",
    "sales-return",
    "purchase-return",
    "adjustment",
    "reversal",
  ].map((type) => JSON.stringify(movementTone(type)));
  assert.equal(new Set(looks).size, looks.length);
  assert.equal(movementTone("something-new").tone, "neutral");
});

test("status filters cover every status the demo documents show", () => {
  const w = demoWorkspace();
  for (const d of w.documents)
    assert.ok(
      documentStatuses[d.kind].includes(status(w, d)),
      `${d.kind} ${status(w, d)}`,
    );
  assert.ok(!documentStatuses.quotation.includes("paid"));
  assert.ok(!documentStatuses.invoice.includes("accepted"));
  for (const b of w.batches)
    assert.notEqual(statusTone(batchStatus(w, b)), undefined);
});

test("the application and new documents use one company name", async () => {
  assert.equal(appName, "Hitech Life Science & Surgicals");
  assert.equal(emptyWorkspace().settings.name, publicIdentity.tradeName);
  const old = publicIdentity.legacyDisplayName;
  for (const file of [
    "src/app/layout.tsx",
    "src/components/shell.tsx",
    "src/components/provider.tsx",
    "src/components/reports.tsx",
    "src/components/document-preview.tsx",
    "src/services/pdf.ts",
  ])
    assert.ok(
      !(await readFile(new URL(file, billing), "utf8")).includes(old),
      file,
    );
});

test("issued snapshots keep their stored logo and name while the drawn logo carries no company name", () => {
  const w = demoWorkspace(),
    d = w.documents.find((x) => x.kind === "invoice" && x.businessSnapshot)!;
  d.businessSnapshot!.name = publicIdentity.legacyDisplayName;
  const before = structuredClone(d),
    content = documentContent(w, d);
  assert.equal(content.logo, "/brand/hitech-logo-compact.svg");
  assert.equal(content.business.name, publicIdentity.legacyDisplayName);
  assert.equal(content.business.logo, "/brand/hitech-logo.svg");
  assert.deepEqual(d, before);
  assert.equal(
    documentLogo("/brand/hitech-logo-compact.svg"),
    "/brand/hitech-logo-compact.svg",
  );
});

test("place of supply, category and expiry read as words", () => {
  assert.equal(stateLabel("37"), "Andhra Pradesh (37)");
  assert.equal(stateLabel("36"), "Telangana (36)");
  assert.equal(stateLabel("00"), "00");
  assert.equal(stateLabel(""), "");
  assert.equal(categoryLabel("clinical-chemistry"), "Clinical chemistry");
  assert.equal(categoryLabel("Erba H360"), "Erba H360");
  assert.equal(expiryLabel("2027-01-21", "2027-01-01"), "20 days left");
  assert.equal(expiryLabel("2026-12-31", "2027-01-01"), "1 day ago");
  assert.equal(expiryLabel("2027-01-01", "2027-01-01"), "Expires today");
  assert.equal(expiryLabel("", "2027-01-01"), "");
});

test("credit notes and purchase returns name the original document", () => {
  const w = demoWorkspace();
  const check = (source: BillingDocument, kind: DocumentKind, text: string) => {
    const d = find(w, duplicateDocument(w, s, source.id, kind));
    assert.equal(originalReference(w, d), text);
    const content = documentContent(w, d);
    assert.equal(content.details[0], text);
    assert.ok(!content.dates.some((v) => v.startsWith("Due date")));
  };
  const invoice = w.documents.find(
      (d) => d.kind === "invoice" && status(w, d) !== "paid",
    )!,
    bill = w.documents.find((d) => d.kind === "purchase-bill")!;
  check(invoice, "credit-note", `Against Invoice: ${invoice.number}`);
  check(bill, "purchase-return", `Against Bill: ${bill.number}`);
  assert.equal(originalReference(w, invoice), "");
});

test("PDFs build for long, large, multi-page and return documents without changing totals", async () => {
  const assets = {
    regular: new Uint8Array(
      await readFile(new URL("public/fonts/manrope-regular.ttf", billing)),
    ),
    semibold: new Uint8Array(
      await readFile(new URL("public/fonts/manrope-semibold.ttf", billing)),
    ),
    logo: await readFile(
      new URL("public/brand/hitech-logo-compact.svg", billing),
      "utf8",
    ),
  };
  const w = demoWorkspace();
  w.settings.stateCode = "37";
  for (const p of w.products) p.taxBps = 1800;
  const d = blankDocument(w, "quotation");
  d.partyId = w.parties[0].id;
  d.placeOfSupply = "37";
  d.taxPolicy = { ...d.taxPolicy, enabled: true, businessState: "37" };
  d.items = w.products.slice(0, 40).map((p) => productLine(p));
  d.items[0].name = "An unusually long reagent name ".repeat(6).trim();
  d.items[1].ratePaise = 999_999_999_00;
  d.billingAddress = "Long address line with many words ".repeat(12).trim();
  const id = saveDocument(w, s, d),
    saved = find(w, id),
    before = totals(saved);
  const pdf = await PDFDocument.load(await createDocumentPdf(w, saved, assets));
  assert.ok(pdf.getPageCount() >= 2);
  assert.deepEqual(totals(saved), before);
  finalizeDocument(w, s, id);
  assert.deepEqual(totals(find(w, id)), before);
  const invoice = w.documents.find(
    (x) => x.kind === "invoice" && status(w, x) !== "paid",
  )!;
  const note = find(w, duplicateDocument(w, s, invoice.id, "credit-note"));
  const notePdf = await PDFDocument.load(
    await createDocumentPdf(w, note, assets),
  );
  assert.equal(notePdf.getPageCount(), 1);
  assert.equal(notePdf.getTitle(), `Credit note ${note.number}`);
});

test("24 items with 18% GST keep the approved totals", () => {
  const w = demoWorkspace();
  w.settings.stateCode = "37";
  const d = blankDocument(w, "quotation");
  d.partyId = w.parties[0].id;
  d.placeOfSupply = "37";
  d.taxPolicy = { ...d.taxPolicy, enabled: true, businessState: "37" };
  d.items = w.products
    .slice(0, 24)
    .map((p) => ({ ...productLine(p), taxBps: 1800 }));
  const t = totals(find(w, saveDocument(w, s, d)));
  assert.deepEqual(
    [t.taxable, t.cgst, t.sgst, t.grandTotal],
    [1_326_000, 119_340, 119_340, 1_564_680],
  );
});
