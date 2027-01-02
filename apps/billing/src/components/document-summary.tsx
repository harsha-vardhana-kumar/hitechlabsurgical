"use client";
import { useId, useState } from "react";
import type { BillingDocument, Workspace } from "../domain/types";
import { documentLabels } from "../domain/types";
import { formatDate, money } from "../domain/dates";
import { status } from "../domain/selectors";
import { documentContent } from "../services/document-content";
import { DocumentPreview } from "./document-preview";
import { Badge } from "./ui";
/**
 * Phones show this summary first; the A4 document stays one tap away. Wider
 * screens and print always show the full document. globals.css makes the switch.
 */
export function DocumentView({ w, d }: { w: Workspace; d: BillingDocument }) {
  const [full, setFull] = useState(false),
    id = useId();
  return (
    <>
      <DocumentSummary w={w} d={d} />
      <button
        className="secondary full-document-toggle no-print"
        aria-expanded={full}
        aria-controls={id}
        onClick={() => setFull((v) => !v)}
      >
        {full ? "Hide full document" : "View full document"}
      </button>
      <div id={id} className={`full-document ${full ? "is-open" : ""}`}>
        <DocumentPreview w={w} d={d} />
      </div>
    </>
  );
}
function DocumentSummary({ w, d }: { w: Workspace; d: BillingDocument }) {
  const c = documentContent(w, d),
    shown = d.items.slice(0, 3);
  return (
    <section className="document-summary no-print" aria-label="Summary">
      <div className="document-summary-head">
        <div>
          <small>{documentLabels[d.kind]}</small>
          <h2>{d.number || "Number assigned on save"}</h2>
        </div>
        <Badge>{status(w, d)}</Badge>
      </div>
      <dl>
        <div>
          <dt>{d.kind.startsWith("purchase") ? "Supplier" : "Customer"}</dt>
          <dd>{c.party?.name || "Not selected"}</dd>
        </div>
        {[...c.dates, ...c.details].map((text) => {
          const at = text.indexOf(": ");
          return (
            <div key={text}>
              <dt>{text.slice(0, at)}</dt>
              <dd>{text.slice(at + 2)}</dd>
            </div>
          );
        })}
      </dl>
      <h3>
        {d.items.length} {d.items.length === 1 ? "item" : "items"}
      </h3>
      <ul>
        {shown.map((item, i) => (
          <li key={item.id}>
            <span>
              {item.name}
              <small>
                {item.quantityMilli / 1000} {item.unit} at{" "}
                {money(item.ratePaise)}
              </small>
            </span>
            <strong>{money(c.total.lines[i]?.total || 0)}</strong>
          </li>
        ))}
        {d.items.length > shown.length && (
          <li className="muted">
            {d.items.length - shown.length} more in the full document
          </li>
        )}
      </ul>
      <dl className="document-summary-totals">
        {c.summary.map(([label, value]) => (
          <div
            key={label}
            className={label === "Grand total" ? "grand-total" : ""}
          >
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {w.payments
        .filter((p) => d.id && p.documentId === d.id && !p.voided)
        .map((p) => (
          <p className="document-summary-payment" key={p.id}>
            <span>
              {p.method}, {formatDate(p.date)}
              {p.reference && <small>{p.reference}</small>}
            </span>
            <strong>{money(p.amountPaise)}</strong>
          </p>
        ))}
    </section>
  );
}
