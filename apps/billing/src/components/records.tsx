"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Party, Product } from "../domain/types";
import { documentLabels, documentPaths } from "../domain/types";
import { money, formatDate } from "../domain/dates";
import { categoryLabel, stateLabel } from "../domain/display";
import {
  stock,
  availableStock,
  partyBalance,
  outstanding,
  status,
  totals,
} from "../domain/selectors";
import {
  blankParty,
  blankProduct,
  saveParty,
  saveProduct,
} from "../services/commands";
import { useWorkspace } from "./provider";
import {
  RecordForm,
  statusOptions,
  type FormField,
  type FormGroup,
} from "./forms";
import {
  PageHeader,
  Panel,
  NewLink,
  DataTable,
  Badge,
  MovementBadge,
  DetailGrid,
  Missing,
} from "./ui";
const partyFields: FormField<Party>[] = [
  { key: "name", label: "Display name", required: true },
  { key: "organization", label: "Organization" },
  { key: "contactPerson", label: "Contact person" },
  {
    key: "type",
    label: "Contact type",
    hint: "Laboratory, hospital, college, distributor…",
  },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email", type: "email" },
  { key: "gstin", label: "GSTIN" },
  {
    key: "stateCode",
    label: "State / UT code",
    hint: "Two-digit GST state code; leave blank until confirmed.",
  },
  { key: "billingAddress", label: "Billing address", type: "textarea" },
  { key: "shippingAddress", label: "Shipping address", type: "textarea" },
  { key: "city", label: "City" },
  { key: "state", label: "State / UT" },
  { key: "pincode", label: "Pincode" },
  { key: "country", label: "Country" },
  {
    key: "creditLimitPaise",
    label: "Credit limit (₹)",
    type: "money",
    hint: "0 means no limit in the demo.",
  },
  { key: "paymentTerms", label: "Payment terms (days)", type: "integer" },
  { key: "notes", label: "Internal notes", type: "textarea" },
];
const partyGroups: FormGroup[] = [
  {
    title: "Identity",
    detail: "Who they are and how to reach them.",
    keys: [
      "name",
      "organization",
      "contactPerson",
      "type",
      "phone",
      "email",
    ],
  },
  {
    title: "Tax",
    detail: "Used for GST on their documents.",
    keys: ["gstin", "stateCode"],
  },
  {
    title: "Address",
    detail: "Copied to new documents.",
    keys: [
      "billingAddress",
      "shippingAddress",
      "city",
      "state",
      "pincode",
      "country",
    ],
  },
  {
    title: "Terms",
    detail: "Credit, payment period and internal notes.",
    keys: ["creditLimitPaise", "paymentTerms", "notes"],
  },
];
export function Parties({
  kind,
  id,
  edit,
}: {
  kind: Party["kind"];
  id?: string;
  edit?: boolean;
}) {
  const { w, run, confirm } = useWorkspace(),
    router = useRouter(),
    [filter, setFilter] = useState("active"),
    [tab, setTab] = useState("Summary");
  const base = kind === "customer" ? "/customers" : "/suppliers",
    title = kind === "customer" ? "Customers" : "Suppliers",
    p = w.parties.find((p) => p.id === id && p.kind === kind);
  if (id === "new" || (edit && p))
    return (
      <>
        <PageHeader
          title={`${id === "new" ? "New" : "Edit"} ${kind}`}
          description="Keep contact and billing details together."
          actions={
            <Link
              className="button secondary"
              href={p ? `${base}/${p.id}` : base}
            >
              Cancel
            </Link>
          }
        />
        <Panel>
          <RecordForm
            initial={p || blankParty(kind)}
            fields={partyFields}
            groups={partyGroups}
            onSave={async (values) => {
              const key = await run((w, s) => saveParty(w, s, values));
              router.push(`${base}/${key}`);
            }}
          />
        </Panel>
      </>
    );
  if (id && !p)
    return (
      <Missing
        title="Contact not found"
        href={base}
        back={`Back to ${title.toLowerCase()}`}
      />
    );
  if (p) {
    const docs = w.documents.filter((d) => d.partyId === p.id),
      payments = w.payments.filter((x) => x.partyId === p.id);
    return (
      <>
        <PageHeader
          title={p.name}
          eyebrow={kind}
          description={p.organization}
          actions={
            <>
              <Link className="button secondary" href={`${base}/${p.id}/edit`}>
                Edit contact
              </Link>
              <button
                className="secondary"
                onClick={() =>
                  confirm(
                    p.active
                      ? "Archive this contact?"
                      : "Restore this contact?",
                    "Existing documents and payment history will remain available.",
                    () =>
                      run((w, s) =>
                        saveParty(w, s, { ...p, active: !p.active }),
                      ),
                    { label: p.active ? "Archive contact" : "Restore contact" },
                  )
                }
              >
                {p.active ? "Archive" : "Restore"}
              </button>
            </>
          }
        />
        <div className="summary-cards">
          <Panel>
            <small>Outstanding balance</small>
            <strong>{money(partyBalance(w, p.id))}</strong>
          </Panel>
          <Panel>
            <small>Documents</small>
            <strong>{docs.length}</strong>
          </Panel>
          <Panel>
            <small>Contact status</small>
            <Badge>{p.active ? "active" : "archived"}</Badge>
          </Panel>
        </div>
        <div className="tabs" role="group" aria-label="Contact sections">
          {["Summary", "Documents", "Payments", "Activity"].map((t) => (
            <button
              aria-pressed={tab === t}
              className={tab === t ? "selected" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <Panel>
          {tab === "Summary" ? (
            partyGroups.map((g) => (
              <section className="detail-section" key={g.title}>
                <h2>{g.title}</h2>
                <DetailGrid
                  entries={partyFields
                    .filter((f) => g.keys.includes(f.key))
                    .map((f) => [
                      f.label,
                      f.key === "creditLimitPaise"
                        ? money(p.creditLimitPaise)
                        : f.key === "stateCode"
                          ? stateLabel(p.stateCode)
                          : String(p[f.key]),
                    ])}
                />
              </section>
            ))
          ) : tab === "Documents" ? (
            <DataTable
              rows={docs}
              search={(d) => d.number}
              empty={{
                title: "No documents yet",
                detail: `Documents for this ${kind} are listed here.`,
              }}
              columns={[
                {
                  key: "number",
                  title: "Document",
                  primary: true,
                  value: (d) => d.number,
                  render: (d) => (
                    <Link href={`${documentPaths[d.kind]}/${d.id}`}>
                      {d.number}
                      <small>{documentLabels[d.kind]}</small>
                    </Link>
                  ),
                },
                {
                  key: "date",
                  title: "Date",
                  value: (d) => d.date,
                  render: (d) => formatDate(d.date),
                },
                {
                  key: "total",
                  title: "Total",
                  align: "right",
                  value: (d) => totals(d).grandTotal,
                  render: (d) => money(totals(d).grandTotal),
                },
                {
                  key: "balance",
                  title: "Balance",
                  align: "right",
                  value: (d) =>
                    ["invoice", "purchase-bill"].includes(d.kind)
                      ? outstanding(w, d)
                      : 0,
                  render: (d) =>
                    ["invoice", "purchase-bill"].includes(d.kind)
                      ? money(outstanding(w, d))
                      : "—",
                },
                {
                  key: "status",
                  title: "Status",
                  value: (d) => status(w, d),
                  render: (d) => <Badge>{status(w, d)}</Badge>,
                },
              ]}
            />
          ) : tab === "Payments" ? (
            <DataTable
              rows={payments}
              search={(p) => `${p.reference} ${p.method}`}
              empty={{
                title: "No payments yet",
                detail: `Payments linked to this ${kind} are listed here.`,
              }}
              columns={[
                {
                  key: "date",
                  title: "Date",
                  value: (p) => p.date,
                  render: (p) => formatDate(p.date),
                },
                {
                  key: "amount",
                  title: "Amount",
                  align: "right",
                  value: (p) => p.amountPaise,
                  render: (p) => money(p.amountPaise),
                },
                {
                  key: "method",
                  title: "Method",
                  value: (p) => p.method,
                  render: (p) => p.method,
                },
                {
                  key: "status",
                  title: "Status",
                  value: (p) => Number(p.voided),
                  render: (p) => (
                    <Badge>{p.voided ? "voided" : "recorded"}</Badge>
                  ),
                },
              ]}
            />
          ) : (
            <div className="activity">
              {w.audit
                .filter(
                  (a) =>
                    a.entityId === p.id ||
                    docs.some((d) => d.id === a.entityId),
                )
                .map((a) => (
                  <p key={a.id}>
                    <strong>{a.action}</strong>
                    <span>
                      {a.detail} · {a.actor} · {formatDate(a.at)}
                    </span>
                  </p>
                ))}
            </div>
          )}
        </Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title={title}
        eyebrow="Relationships"
        description={`Your ${title.toLowerCase()}, billing details and transaction history.`}
        actions={<NewLink href={`${base}/new`}>New {kind}</NewLink>}
      />
      <Panel>
        <DataTable
          rows={w.parties.filter(
            (p) =>
              p.kind === kind &&
              (filter === "all" || p.active === (filter === "active")),
          )}
          search={(p) =>
            `${p.name} ${p.organization} ${p.phone} ${p.email} ${p.gstin}`
          }
          filtered={w.parties.some((p) => p.kind === kind)}
          empty={{
            title: `No ${title.toLowerCase()} yet`,
            detail: `Add a ${kind} to use them on documents.`,
          }}
          toolbar={
            <select
              aria-label="Contact status filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {statusOptions(["active", "archived"]).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
              <option value="all">All contacts</option>
            </select>
          }
          columns={[
            {
              key: "name",
              title: kind === "customer" ? "Customer" : "Supplier",
              primary: true,
              value: (p) => p.name,
              render: (p) => (
                <Link href={`${base}/${p.id}`}>
                  {p.name}
                  <small>{p.organization || p.type}</small>
                </Link>
              ),
            },
            {
              key: "phone",
              title: "Contact",
              value: (p) => p.phone,
              render: (p) => (
                <>
                  {p.phone || "—"}
                  <small>{p.email}</small>
                </>
              ),
            },
            {
              key: "city",
              title: "Location",
              value: (p) => p.city,
              render: (p) =>
                [p.city, p.state].filter(Boolean).join(", ") || "—",
            },
            {
              key: "balance",
              title: "Outstanding",
              align: "right",
              value: (p) => partyBalance(w, p.id),
              render: (p) => money(partyBalance(w, p.id)),
            },
            {
              key: "status",
              title: "Status",
              value: (p) => Number(p.active),
              render: (p) => <Badge>{p.active ? "active" : "archived"}</Badge>,
            },
          ]}
        />
      </Panel>
    </>
  );
}
const productFields: FormField<Product & { openingMilli: number }>[] = [
  { key: "name", label: "Product name", required: true },
  { key: "sku", label: "Item code / SKU", required: true },
  { key: "category", label: "Category" },
  { key: "subcategory", label: "Subcategory" },
  { key: "brand", label: "Brand" },
  { key: "manufacturer", label: "Manufacturer" },
  { key: "model", label: "Model" },
  { key: "catalogueNumber", label: "Catalogue number" },
  { key: "packSize", label: "Pack size" },
  { key: "barcode", label: "Barcode" },
  { key: "hsn", label: "HSN / SAC" },
  {
    key: "unit",
    label: "Stock unit",
    required: true,
    hint: "Use the same unit for purchases and sales. Unit conversion is not configured.",
  },
  { key: "purchasePaise", label: "Purchase rate (₹)", type: "money" },
  { key: "salePaise", label: "Selling rate (₹)", type: "money" },
  { key: "taxBps", label: "GST rate (%)", type: "percent" },
  { key: "reorderMilli", label: "Reorder level", type: "quantity" },
  { key: "batchTracking", label: "Track batches", type: "checkbox" },
  { key: "expiryTracking", label: "Track expiry dates", type: "checkbox" },
  {
    key: "openingMilli",
    label: "Opening stock",
    type: "quantity",
    hint: "For batch-tracked items, leave 0 and create a batch after saving.",
  },
  { key: "notes", label: "Notes", type: "textarea" },
];
const productGroups: FormGroup[] = [
  {
    title: "Details",
    detail: "How the product is named and identified.",
    keys: [
      "name",
      "sku",
      "category",
      "subcategory",
      "brand",
      "manufacturer",
      "model",
      "catalogueNumber",
      "packSize",
      "barcode",
      "notes",
    ],
  },
  {
    title: "Pricing & tax",
    detail: "Defaults for new document lines.",
    keys: ["hsn", "purchasePaise", "salePaise", "taxBps"],
  },
  {
    title: "Stock",
    detail: "Unit, reorder level and batch tracking.",
    keys: [
      "unit",
      "reorderMilli",
      "batchTracking",
      "expiryTracking",
      "openingMilli",
    ],
  },
];
export function Products({ id, edit }: { id?: string; edit?: boolean }) {
  const { w, run, confirm } = useWorkspace(),
    router = useRouter(),
    [filter, setFilter] = useState("active"),
    p = w.products.find((p) => p.id === id);
  if (id === "new" || (edit && p))
    return (
      <>
        <PageHeader
          title={`${p ? "Edit" : "New"} product`}
          description="Maintain catalogue, pricing and stock preferences."
          actions={
            <Link
              className="button secondary"
              href={p ? `/products/${p.id}` : "/products"}
            >
              Cancel
            </Link>
          }
        />
        <Panel>
          <RecordForm
            initial={{
              ...(p || { ...blankProduct(), taxBps: w.settings.defaultTaxBps }),
              openingMilli: 0,
            }}
            fields={productFields
              .filter((f) => !p || f.key !== "openingMilli")
              .map((f) =>
                f.key === "category" &&
                p &&
                categoryLabel(p.category) !== p.category
                  ? { ...f, hint: `Shown as "${categoryLabel(p.category)}".` }
                  : f,
              )
              .map((f) =>
                p &&
                w.movements.some((m) => m.productId === p.id) &&
                ["unit", "batchTracking"].includes(f.key)
                  ? {
                      ...f,
                      disabled: true,
                      hint: "Fixed once the product has stock history.",
                    }
                  : f,
              )}
            groups={productGroups}
            onSave={async (values) => {
              const { openingMilli, ...product } = values;
              const key = await run((w, s) =>
                saveProduct(w, s, product, openingMilli),
              );
              router.push(`/products/${key}`);
            }}
          />
        </Panel>
      </>
    );
  if (id && !p)
    return (
      <Missing
        title="Product not found"
        href="/products"
        back="Back to products"
      />
    );
  if (p)
    return (
      <>
        <PageHeader
          title={p.name}
          eyebrow={p.sku}
          description={[p.brand, categoryLabel(p.category)]
            .filter(Boolean)
            .join(" · ")}
          actions={
            <>
              <Link
                className="button secondary"
                href={`/products/${p.id}/edit`}
              >
                Edit product
              </Link>
              <button
                className="secondary"
                onClick={() =>
                  confirm(
                    p.active
                      ? "Archive this product?"
                      : "Restore this product?",
                    "Stock and document history remain available. Archived products cannot be added to new documents.",
                    () =>
                      run((w, s) =>
                        saveProduct(w, s, { ...p, active: !p.active }),
                      ),
                    { label: p.active ? "Archive product" : "Restore product" },
                  )
                }
              >
                {p.active ? "Archive" : "Restore"}
              </button>
            </>
          }
        />
        <div className="summary-cards">
          <Panel>
            <small>Available / on hand</small>
            <strong>
              {availableStock(w, p.id) / 1000} / {stock(w, p.id) / 1000}{" "}
              <small>{p.unit}</small>
            </strong>
          </Panel>
          <Panel>
            <small>Selling rate</small>
            <strong>{money(p.salePaise)}</strong>
          </Panel>
          <Panel>
            <small>Reorder level</small>
            <strong>
              {p.reorderMilli / 1000} <small>{p.unit}</small>
            </strong>
          </Panel>
        </div>
        <Panel
          title="Product details"
          action={
            <Link href={`/inventory/adjustments/new?product=${p.id}`}>
              Adjust stock
            </Link>
          }
        >
          {productGroups.map((g) => (
            <section className="detail-section" key={g.title}>
              <h3>{g.title}</h3>
              <DetailGrid
                entries={productFields
                  .filter(
                    (f) => f.key !== "openingMilli" && g.keys.includes(f.key),
                  )
                  .map((f) => [
                    f.label,
                    f.key === "category"
                      ? categoryLabel(p.category)
                      : ["purchasePaise", "salePaise"].includes(f.key)
                        ? money(p[f.key as "salePaise"])
                        : f.key === "taxBps"
                          ? `${p.taxBps / 100}%`
                          : f.key === "reorderMilli"
                            ? `${p.reorderMilli / 1000} ${p.unit}`
                            : typeof p[f.key as keyof Product] === "boolean"
                              ? p[f.key as keyof Product]
                                ? "Yes"
                                : "No"
                              : String(p[f.key as keyof Product]),
                  ])}
              />
            </section>
          ))}
        </Panel>
        <Panel title="Stock history">
          <MovementTable productId={p.id} />
        </Panel>
      </>
    );
  return (
    <>
      <PageHeader
        title="Products"
        eyebrow="Catalogue"
        description="Products, commercial details and stock preferences."
        actions={<NewLink href="/products/new">New product</NewLink>}
      />
      <Panel>
        <DataTable
          rows={w.products.filter(
            (p) => filter === "all" || p.active === (filter === "active"),
          )}
          search={(p) =>
            `${p.name} ${p.sku} ${p.category} ${categoryLabel(p.category)} ${p.brand}`
          }
          filtered={!!w.products.length}
          empty={{
            title: "No products yet",
            detail: "Add a product to use it on documents and track its stock.",
          }}
          toolbar={
            <select
              aria-label="Product status filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {statusOptions(["active", "archived"]).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
              <option value="all">All products</option>
            </select>
          }
          columns={[
            {
              key: "name",
              title: "Product",
              primary: true,
              value: (p) => p.name,
              render: (p) => (
                <Link href={`/products/${p.id}`}>
                  {p.name}
                  <small>{p.sku}</small>
                </Link>
              ),
            },
            {
              key: "category",
              title: "Category",
              value: (p) => categoryLabel(p.category),
              render: (p) => categoryLabel(p.category) || "—",
            },
            {
              key: "rate",
              title: "Selling rate",
              align: "right",
              value: (p) => p.salePaise,
              render: (p) => money(p.salePaise),
            },
            {
              key: "stock",
              title: "Available stock",
              align: "right",
              value: (p) => availableStock(w, p.id),
              render: (p) => `${availableStock(w, p.id) / 1000} ${p.unit}`,
            },
            {
              key: "tracking",
              title: "Tracking",
              value: (p) => Number(p.batchTracking),
              render: (p) =>
                p.expiryTracking
                  ? "Batch & expiry"
                  : p.batchTracking
                    ? "Batch"
                    : "Quantity",
            },
            {
              key: "status",
              title: "Status",
              value: (p) => Number(p.active),
              render: (p) => <Badge>{p.active ? "active" : "archived"}</Badge>,
            },
          ]}
        />
      </Panel>
    </>
  );
}
export function MovementTable({
  productId,
  type,
}: {
  productId?: string;
  type?: string;
}) {
  const { w } = useWorkspace();
  return (
    <DataTable
      rows={w.movements
        .filter(
          (m) =>
            (!productId || m.productId === productId) &&
            (!type || m.type === type),
        )
        .toReversed()}
      search={(m) =>
        `${w.products.find((p) => p.id === m.productId)?.name} ${m.reason} ${m.type}`
      }
      empty={
        type
          ? {
              title: "No adjustments yet",
              detail:
                "Use Adjust stock to correct a count. Each adjustment keeps its reason.",
            }
          : {
              title: "No stock movements yet",
              detail:
                "Opening stock, sales, receipts and adjustments are listed here.",
            }
      }
      columns={[
        {
          key: "date",
          title: "Date",
          value: (m) => m.date,
          render: (m) => formatDate(m.date),
        },
        {
          key: "product",
          title: "Product / lot",
          primary: true,
          value: (m) => m.productId,
          render: (m) => (
            <Link href={`/products/${m.productId}`}>
              {w.products.find((p) => p.id === m.productId)?.name}
              <small>{w.batches.find((b) => b.id === m.batchId)?.lot}</small>
            </Link>
          ),
        },
        {
          key: "type",
          title: "Movement",
          value: (m) => m.type,
          render: (m) => <MovementBadge type={m.type} />,
        },
        {
          key: "qty",
          title: "Quantity",
          align: "right",
          value: (m) => m.quantityMilli,
          render: (m) => (
            <span className={m.quantityMilli < 0 ? "negative" : "positive"}>
              {m.quantityMilli > 0 ? "+" : "−"}
              {Math.abs(m.quantityMilli) / 1000}{" "}
              {w.products.find((p) => p.id === m.productId)?.unit}
            </span>
          ),
        },
        {
          key: "reason",
          title: "Reason / reference",
          value: (m) => m.reason,
          render: (m) => m.reason,
        },
        {
          key: "actor",
          title: "By",
          value: (m) => m.actor,
          render: (m) => m.actor,
        },
      ]}
    />
  );
}
