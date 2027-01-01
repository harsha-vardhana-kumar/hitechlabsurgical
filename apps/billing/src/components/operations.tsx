"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Expense, ProductBatch } from "../domain/types";
import { documentPaths } from "../domain/types";
import { dateRange, money, today, formatDate } from "../domain/dates";
import { categoryLabel, expiryLabel } from "../domain/display";
import { statusLabel } from "../domain/status-tone";
import {
  availableStock,
  stock,
  batchStatus,
  outstanding,
  status,
} from "../domain/selectors";
import {
  recordPayment,
  voidPayment,
  adjustStock,
  saveBatch,
  saveExpense,
} from "../services/commands";
import { RecordForm, options, statusOptions } from "./forms";
import { useWorkspace } from "./provider";
import { MovementTable } from "./records";
import {
  PageHeader,
  NewLink,
  Panel,
  DataTable,
  Badge,
  Empty,
  Missing,
  RowMenu,
  DetailGrid,
} from "./ui";
export function Payments({
  direction,
  create,
}: {
  direction: "received" | "made";
  create?: boolean;
}) {
  const { w, run, confirm } = useWorkspace(),
    router = useRouter(),
    params = useSearchParams(),
    [selected, setSelected] = useState(params.get("document") || ""),
    base = `/${direction === "received" ? "sales" : "purchases"}/payments`;
  const docs = w.documents.filter(
      (d) =>
        d.kind === (direction === "received" ? "invoice" : "purchase-bill") &&
        d.postedAt &&
        d.status !== "cancelled" &&
        outstanding(w, d) > 0,
    ),
    d = docs.find((d) => d.id === selected);
  if (create)
    return (
      <>
        <PageHeader
          title={`Record payment ${direction}`}
          description="Record an existing payment. This does not transfer funds."
          actions={
            <Link className="button secondary" href={base}>
              Cancel
            </Link>
          }
        />
        <Panel
          title={
            d
              ? "Payment details"
              : direction === "received"
                ? "Choose the invoice that was paid"
                : "Choose the bill you paid"
          }
          action={
            d &&
            docs.length > 1 && (
              <button className="text-button" onClick={() => setSelected("")}>
                Choose another
              </button>
            )
          }
        >
          {!docs.length && (
            <Empty
              title="Nothing is outstanding"
              detail={`Every finalized ${direction === "received" ? "invoice" : "purchase bill"} is settled. Payments are recorded against a balance.`}
              action={
                <Link
                  className="button secondary"
                  href={
                    documentPaths[
                      direction === "received" ? "invoice" : "purchase-bill"
                    ]
                  }
                >
                  {direction === "received"
                    ? "View invoices"
                    : "View purchase bills"}
                </Link>
              }
            />
          )}
          {!!docs.length && (
            <ul className="pick-list" aria-label="Outstanding documents">
              {(d ? [d] : docs).map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    aria-pressed={x.id === d?.id}
                    onClick={() => setSelected(x.id)}
                  >
                    <span className="pick-main">
                      <strong>{x.number}</strong>
                      <small>
                        {x.partySnapshot?.name ||
                          w.parties.find((p) => p.id === x.partyId)?.name}
                      </small>
                    </span>
                    <span className="pick-due">
                      <Badge>{status(w, x)}</Badge>
                      {x.dueDate && <small>Due {formatDate(x.dueDate)}</small>}
                    </span>
                    <span className="pick-amount">
                      <strong>{money(outstanding(w, x))}</strong>
                      <small>outstanding</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {d && (
            <RecordForm
              key={d.id}
              initial={{
                direction,
                documentId: d.id,
                partyId: d.partyId,
                date: today(),
                amountPaise: outstanding(w, d),
                method: w.settings.paymentMethods[0],
                reference: "",
                notes: "",
              }}
              fields={[
                {
                  key: "date",
                  label: "Payment date",
                  type: "date",
                  required: true,
                },
                {
                  key: "amountPaise",
                  label: "Amount (₹)",
                  type: "money",
                  hint: `Outstanding: ${money(outstanding(w, d))}`,
                  required: true,
                },
                {
                  key: "method",
                  label: "Payment method",
                  type: "select",
                  options: options(w.settings.paymentMethods),
                  required: true,
                },
                { key: "reference", label: "Transaction / cheque reference" },
                { key: "notes", label: "Notes", type: "textarea" },
              ]}
              submitLabel="Record payment"
              onSave={async (values) => {
                await run(
                  (w, s) => recordPayment(w, s, values),
                  "Payment recorded",
                );
                router.push(`${documentPaths[d.kind]}/${d.id}`);
              }}
            />
          )}
        </Panel>
      </>
    );
  return (
    <>
      <PageHeader
        title={`Payments ${direction}`}
        eyebrow={direction === "received" ? "Sales" : "Purchases"}
        description="Payment records and their linked documents."
        actions={<NewLink href={`${base}/new`}>Record payment</NewLink>}
      />
      <Panel>
        <DataTable
          rows={w.payments
            .filter((p) => p.direction === direction)
            .toReversed()}
          search={(p) =>
            `${w.documents.find((d) => d.id === p.documentId)?.number} ${p.reference} ${p.method} ${w.parties.find((c) => c.id === p.partyId)?.name}`
          }
          empty={{
            title: `No payments ${direction} yet`,
            detail: `Record one against an outstanding ${direction === "received" ? "invoice" : "purchase bill"}.`,
          }}
          columns={[
            {
              key: "date",
              title: "Date",
              value: (p) => p.date,
              render: (p) => formatDate(p.date),
            },
            {
              key: "document",
              title: "Document / contact",
              primary: true,
              value: (p) => p.documentId,
              render: (p) => {
                const d = w.documents.find((d) => d.id === p.documentId)!;
                return (
                  <Link href={`${documentPaths[d.kind]}/${d.id}`}>
                    {d.number}
                    <small>
                      {w.parties.find((c) => c.id === p.partyId)?.name}
                    </small>
                  </Link>
                );
              },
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
              render: (p) => (
                <>
                  {p.method}
                  <small>{p.reference}</small>
                </>
              ),
            },
            {
              key: "status",
              title: "Status",
              value: (p) => Number(p.voided),
              render: (p) => <Badge>{p.voided ? "voided" : "recorded"}</Badge>,
            },
            {
              key: "action",
              title: "Actions",
              sortable: false,
              align: "right",
              value: () => "",
              render: (p) =>
                !p.voided && (
                  <RowMenu
                    label={`More actions for ${p.reference || "payment"} on ${formatDate(p.date)}`}
                  >
                    <button
                      className="text-button danger-text"
                      onClick={() =>
                        confirm(
                          "Void this payment?",
                          "This restores the document balance and retains the payment in the audit history. It does not reverse any bank transfer.",
                          () =>
                            run(
                              (w, s) => voidPayment(w, s, p.id),
                              "Payment voided",
                            ),
                          {
                            label: "Void payment",
                            cancelLabel: "Keep payment",
                            danger: true,
                          },
                        )
                      }
                    >
                      Void payment
                    </button>
                  </RowMenu>
                ),
            },
          ]}
        />
      </Panel>
    </>
  );
}
export function Inventory({
  section = "stock",
  id,
  edit,
}: {
  section?: string;
  id?: string;
  edit?: boolean;
}) {
  const { w, run } = useWorkspace(),
    router = useRouter(),
    [filter, setFilter] = useState("all");
  const b = w.batches.find((b) => b.id === id);
  if (section === "adjustments" && id === "new")
    return (
      <>
        <PageHeader
          title="Adjust stock"
          description="Every adjustment records a reason and an audit entry."
          actions={
            <Link className="button secondary" href="/inventory/adjustments">
              Cancel
            </Link>
          }
        />
        <StockAdjustment onDone={() => router.push("/inventory/adjustments")} />
      </>
    );
  if (section === "batches" && (id === "new" || (b && edit)))
    return (
      <>
        <PageHeader
          title={b ? "Edit batch" : "New batch"}
          description="Track lot identity, expiry and available stock."
          actions={
            <Link className="button secondary" href="/inventory/batches">
              Cancel
            </Link>
          }
        />
        <Panel>
          <RecordForm
            initial={{
              ...(b || {
                id: "",
                productId: "",
                lot: "",
                manufactured: "",
                expires: "",
                costPaise: 0,
                salePaise: 0,
                status: "active" as const,
              }),
              openingMilli: 0,
            }}
            fields={[
              {
                key: "productId",
                label: "Tracked product",
                type: "select",
                disabled: !!b,
                required: true,
                options: w.products
                  .filter((p) => p.batchTracking && p.active)
                  .map((p) => ({ value: p.id, label: p.name })),
              },
              { key: "lot", label: "Batch / lot number", required: true },
              {
                key: "manufactured",
                label: "Manufacturing date",
                type: "date",
              },
              { key: "expires", label: "Expiry date", type: "date" },
              {
                key: "costPaise",
                label: "Batch purchase rate (₹)",
                type: "money",
              },
              {
                key: "salePaise",
                label: "Batch selling rate (₹)",
                type: "money",
              },
              {
                key: "status",
                label: "Status",
                type: "select",
                options: statusOptions(["active", "quarantined"]),
                required: true,
              },
              ...(!b
                ? [
                    {
                      key: "openingMilli" as const,
                      label: "Opening quantity",
                      type: "quantity" as const,
                      hint: "Use 0 when receiving this batch through a purchase bill.",
                    },
                  ]
                : []),
            ]}
            onSave={async (values) => {
              const { openingMilli, ...batch } = values;
              await run((w, s) =>
                saveBatch(w, s, batch as ProductBatch, openingMilli),
              );
              router.push("/inventory/batches");
            }}
          />
        </Panel>
      </>
    );
  if (id && section === "batches")
    return b ? (
      <>
        <PageHeader
          title={b.lot}
          eyebrow="Batch"
          description={w.products.find((p) => p.id === b.productId)?.name}
          actions={
            <>
              <Link
                className="button secondary"
                href={`/inventory/adjustments/new?product=${b.productId}&batch=${b.id}`}
              >
                Adjust stock
              </Link>
              <Link className="button" href={`/inventory/batches/${b.id}/edit`}>
                Edit batch
              </Link>
            </>
          }
        />
        <Panel>
          <DetailGrid
            entries={[
              [
                "Product",
                <Link key="product" href={`/products/${b.productId}`}>
                  {w.products.find((p) => p.id === b.productId)?.name}
                </Link>,
              ],
              [
                "On hand",
                `${stock(w, b.productId, b.id) / 1000} ${w.products.find((p) => p.id === b.productId)?.unit || ""}`,
              ],
              ["Manufactured", formatDate(b.manufactured)],
              ["Expires", formatDate(b.expires)],
              ["Days remaining", expiryLabel(b.expires, today())],
              ["Batch purchase rate", money(b.costPaise)],
              ["Batch selling rate", money(b.salePaise)],
              ["Status", <Badge key="status">{batchStatus(w, b)}</Badge>],
            ]}
          />
        </Panel>
      </>
    ) : (
      <Missing
        title="Batch not found"
        href="/inventory/batches"
        back="Back to batches"
      />
    );
  const title =
    section === "stock"
      ? "Stock overview"
      : section === "low-stock"
        ? "Low stock"
        : section === "batches"
          ? "Batches & expiry"
          : section === "adjustments"
            ? "Stock adjustments"
            : "Stock movements";
  return (
    <>
      <PageHeader
        title={title}
        eyebrow="Inventory"
        description={
          section === "batches"
            ? `Near-expiry window: ${w.settings.nearExpiryDays} days. Expired and quarantined stock is excluded from availability.`
            : section === "adjustments"
              ? "Manual corrections, each with its reason and who made it."
              : section === "movements"
                ? "Every change to stock, with its source and reason."
                : section === "low-stock"
                  ? "Products at or below their reorder level."
                  : "Live quantities from the stock movement ledger."
        }
        actions={
          <>
            {section === "batches" && (
              <NewLink href="/inventory/batches/new">New batch</NewLink>
            )}
            <Link
              className="button secondary"
              href="/inventory/adjustments/new"
            >
              Adjust stock
            </Link>
          </>
        }
      />
      <Panel>
        {["movements", "adjustments"].includes(section) ? (
          <MovementTable
            type={section === "adjustments" ? "adjustment" : undefined}
          />
        ) : section === "batches" ? (
          <DataTable
            rows={w.batches.filter(
              (b) => filter === "all" || batchStatus(w, b) === filter,
            )}
            search={(b) =>
              `${b.lot} ${w.products.find((p) => p.id === b.productId)?.name}`
            }
            filtered={filter !== "all"}
            empty={{
              title: "No batches yet",
              detail:
                "Turn on batch tracking for a product, then add its first batch here.",
            }}
            toolbar={
              <select
                value={filter}
                aria-label="Batch status filter"
                onChange={(e) => setFilter(e.target.value)}
              >
                {[
                  "all",
                  "active",
                  "near-expiry",
                  "expired",
                  "quarantined",
                  "empty",
                ].map((v) => (
                  <option key={v} value={v}>
                    {v === "all" ? "All statuses" : statusLabel(v)}
                  </option>
                ))}
              </select>
            }
            columns={[
              {
                key: "lot",
                title: "Lot / product",
                primary: true,
                value: (b) => b.lot,
                render: (b) => (
                  <Link href={`/inventory/batches/${b.id}`}>
                    {b.lot}
                    <small>
                      {w.products.find((p) => p.id === b.productId)?.name}
                    </small>
                  </Link>
                ),
              },
              {
                key: "manufactured",
                title: "Manufactured",
                value: (b) => b.manufactured,
                render: (b) => formatDate(b.manufactured),
              },
              {
                key: "expiry",
                title: "Expires",
                value: (b) => b.expires,
                render: (b) => formatDate(b.expires),
              },
              {
                key: "remaining",
                title: "Days remaining",
                value: (b) => b.expires,
                render: (b) => expiryLabel(b.expires, today()) || "—",
              },
              {
                key: "qty",
                title: "On hand",
                align: "right",
                value: (b) => stock(w, b.productId, b.id),
                render: (b) => stock(w, b.productId, b.id) / 1000,
              },
              {
                key: "status",
                title: "Status",
                value: (b) => batchStatus(w, b),
                render: (b) => <Badge>{batchStatus(w, b)}</Badge>,
              },
            ]}
          />
        ) : (
          <DataTable
            rows={w.products.filter(
              (p) =>
                p.active &&
                (section !== "low-stock" ||
                  availableStock(w, p.id) <= p.reorderMilli),
            )}
            search={(p) =>
              `${p.name} ${p.sku} ${p.category} ${categoryLabel(p.category)}`
            }
            empty={
              section === "low-stock"
                ? {
                    title: "Nothing is low on stock",
                    detail: "Every active product is above its reorder level.",
                  }
                : {
                    title: "No active products yet",
                    detail: "Add a product to start tracking its stock.",
                  }
            }
            columns={[
              {
                key: "product",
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
                key: "stock",
                title: "On hand",
                align: "right",
                value: (p) => stock(w, p.id),
                render: (p) => `${stock(w, p.id) / 1000} ${p.unit}`,
              },
              {
                key: "available",
                title: "Available",
                align: "right",
                value: (p) => availableStock(w, p.id),
                render: (p) => `${availableStock(w, p.id) / 1000} ${p.unit}`,
              },
              {
                key: "reorder",
                title: "Reorder level",
                align: "right",
                value: (p) => p.reorderMilli,
                render: (p) => p.reorderMilli / 1000,
              },
              {
                key: "status",
                title: "Status",
                value: (p) => availableStock(w, p.id) - p.reorderMilli,
                render: (p) => (
                  <Badge>
                    {availableStock(w, p.id) <= p.reorderMilli
                      ? "low-stock"
                      : "active"}
                  </Badge>
                ),
              },
              {
                key: "action",
                title: "Actions",
                sortable: false,
                align: "right",
                value: () => "",
                render: (p) => (
                  <Link
                    href={`/inventory/adjustments/new?product=${p.id}`}
                    className="text-button"
                    aria-label={`Adjust ${p.name}`}
                  >
                    Adjust
                  </Link>
                ),
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
function StockAdjustment({ onDone }: { onDone(): void }) {
  const { w, run, confirm } = useWorkspace(),
    params = useSearchParams(),
    [productId, setProductId] = useState(() =>
      w.products.some((p) => p.active && p.id === params.get("product"))
        ? params.get("product")!
        : "",
    );
  const product = w.products.find((p) => p.id === productId),
    batches = w.batches.filter((b) => b.productId === productId);
  return (
    <Panel>
      <div className="padded">
        <label className="field narrow-field">
          <span>Product</span>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="">Select product…</option>
            {w.products
              .filter((p) => p.active)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.sku}
                </option>
              ))}
          </select>
        </label>
        {product && (
          <p className="stock-now">
            <strong>
              {stock(w, productId) / 1000} {product.unit}
            </strong>{" "}
            on hand, {availableStock(w, productId) / 1000} available
          </p>
        )}
      </div>
      {!product && (
        <Empty
          title="Choose a product to adjust"
          detail="Its current stock appears here, then you enter the quantity to add or remove and the reason."
        />
      )}
      {product?.batchTracking && !batches.length && (
        <Empty
          title="This product has no batches yet"
          detail="Its stock is held by batch. Create a batch with an opening quantity instead."
          action={
            <Link className="button" href="/inventory/batches/new">
              Create batch
            </Link>
          }
        />
      )}
      {product && (!product.batchTracking || !!batches.length) && (
        <RecordForm
          key={productId}
          initial={{
            batchId: batches.some((b) => b.id === params.get("batch"))
              ? params.get("batch")!
              : "",
            quantityMilli: 0,
            direction: "add",
            reason: "",
          }}
          fields={[
            ...(product.batchTracking
              ? [
                  {
                    key: "batchId" as const,
                    label: "Batch",
                    type: "select" as const,
                    required: true,
                    options: batches.map((b) => ({
                        value: b.id,
                        label: `${b.lot} · ${stock(w, productId, b.id) / 1000} on hand`,
                      })),
                  },
                ]
              : []),
            {
              key: "direction",
              label: "Adjustment",
              type: "select",
              required: true,
              options: [
                { value: "add", label: "Add stock" },
                { value: "remove", label: "Remove stock" },
              ],
            },
            {
              key: "quantityMilli",
              label: "Quantity",
              type: "quantity",
              required: true,
            },
            {
              key: "reason",
              label: "Reason",
              type: "textarea",
              required: true,
            },
          ]}
          submitLabel="Review adjustment"
          onSave={async (values) => {
            if (!values.quantityMilli)
              throw new Error("Enter a positive adjustment quantity.");
            confirm(
              "Apply stock adjustment?",
              `${values.direction === "add" ? "Add" : "Remove"} ${values.quantityMilli / 1000} ${product.unit} of ${product.name}. Reason: ${values.reason}`,
              async () => {
                await run(
                  (w, s) =>
                    adjustStock(
                      w,
                      s,
                      productId,
                      values.batchId,
                      values.quantityMilli *
                        (values.direction === "remove" ? -1 : 1),
                      values.reason,
                    ),
                  "Stock adjusted",
                );
                onDone();
              },
              { label: "Apply adjustment" },
            );
          }}
        />
      )}
    </Panel>
  );
}
export function Expenses({ id, edit }: { id?: string; edit?: boolean }) {
  const { w, run, confirm } = useWorkspace(),
    router = useRouter(),
    [category, setCategory] = useState("all"),
    e = w.expenses.find((e) => e.id === id);
  if (id === "new" || (e && edit)) {
    const initial: Expense = e || {
      id: "",
      date: today(),
      category: w.settings.expenseCategories[0],
      vendor: "",
      amountPaise: 0,
      taxPaise: 0,
      method: w.settings.paymentMethods[0],
      reference: "",
      notes: "",
      attachmentName: "",
      archived: false,
    };
    return (
      <>
        <PageHeader
          title={`${e ? "Edit" : "New"} expense`}
          description="Record an expense, tax and payment reference."
          actions={
            <Link className="button secondary" href="/expenses">
              Cancel
            </Link>
          }
        />
        <Panel>
          <RecordForm
            initial={initial}
            fields={[
              { key: "date", label: "Date", type: "date", required: true },
              {
                key: "category",
                label: "Category",
                type: "select",
                options: options(w.settings.expenseCategories),
                required: true,
              },
              { key: "vendor", label: "Vendor / payee", required: true },
              { key: "reference", label: "Reference" },
              {
                key: "amountPaise",
                label: "Expense before tax (₹)",
                type: "money",
                required: true,
              },
              { key: "taxPaise", label: "Tax amount (₹)", type: "money" },
              {
                key: "method",
                label: "Payment method",
                type: "select",
                options: options(w.settings.paymentMethods),
                required: true,
              },
              {
                key: "attachmentName",
                label: "Receipt filename / reference",
                hint: "Reference only. File storage is not connected in this demo.",
              },
              { key: "notes", label: "Notes", type: "textarea" },
            ]}
            onSave={async (values) => {
              const id = await run((w, s) => saveExpense(w, s, values));
              router.push(`/expenses/${id}`);
            }}
          />
        </Panel>
      </>
    );
  }
  if (id)
    return e ? (
      <>
        <PageHeader
          title={e.vendor}
          eyebrow="Expense"
          description={formatDate(e.date)}
          actions={
            <>
              <Link className="button" href={`/expenses/${e.id}/edit`}>
                Edit expense
              </Link>
              <button
                className="secondary"
                onClick={() =>
                  confirm(
                    e.archived ? "Restore expense?" : "Archive expense?",
                    "The record remains in the audit history. Archived expenses are excluded from reports.",
                    () =>
                      run((w, s) =>
                        saveExpense(w, s, { ...e, archived: !e.archived }),
                      ),
                    { label: e.archived ? "Restore expense" : "Archive expense" },
                  )
                }
              >
                {e.archived ? "Restore" : "Archive"}
              </button>
            </>
          }
        />
        <Panel>
          <DetailGrid
            entries={[
              ["Category", e.category],
              ["Before tax", money(e.amountPaise)],
              ["Tax", money(e.taxPaise)],
              ["Total", money(e.amountPaise + e.taxPaise)],
              ["Method", e.method],
              ["Reference", e.reference],
              ["Receipt reference", e.attachmentName],
              ["Notes", e.notes],
              [
                "Status",
                <Badge key="status">{e.archived ? "archived" : "active"}</Badge>,
              ],
            ]}
          />
        </Panel>
      </>
    ) : (
      <Missing
        title="Expense not found"
        href="/expenses"
        back="Back to expenses"
      />
    );
  // Plain sums of recorded amounts, using the same periods and total as the overview.
  const date = today(),
    recorded = w.expenses.filter((e) => !e.archived),
    spent = (range: "month" | "financial-year") => {
      const [from, to] = dateRange(range, date, w.settings.financialYearStart);
      return recorded
        .filter((e) => e.date >= from && e.date <= to)
        .reduce((n, e) => n + e.amountPaise + e.taxPaise, 0);
    };
  return (
    <>
      <PageHeader
        title="Expenses"
        eyebrow="Operations"
        description="Keep track of business spending."
        actions={<NewLink href="/expenses/new">New expense</NewLink>}
      />
      <div className="summary-cards">
        <Panel>
          <small>This month</small>
          <strong>{money(spent("month"))}</strong>
        </Panel>
        <Panel>
          <small>This financial year</small>
          <strong>{money(spent("financial-year"))}</strong>
        </Panel>
        <Panel>
          <small>Active records</small>
          <strong>{recorded.length}</strong>
        </Panel>
      </div>
      <Panel>
        <DataTable
          filtered={category !== "all"}
          empty={{
            title: "No expenses yet",
            detail: "Record rent, transport, utilities and other spending here.",
          }}
          rows={w.expenses
            .filter((e) => category === "all" || e.category === category)
            .toReversed()}
          search={(e) => `${e.vendor} ${e.reference} ${e.category}`}
          toolbar={
            <select
              aria-label="Expense category filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              {w.settings.expenseCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          }
          columns={[
            {
              key: "date",
              title: "Date",
              value: (e) => e.date,
              render: (e) => formatDate(e.date),
            },
            {
              key: "vendor",
              title: "Vendor / reference",
              primary: true,
              value: (e) => e.vendor,
              render: (e) => (
                <Link href={`/expenses/${e.id}`}>
                  {e.vendor}
                  <small>{e.reference}</small>
                </Link>
              ),
            },
            {
              key: "category",
              title: "Category",
              value: (e) => e.category,
              render: (e) => e.category,
            },
            {
              key: "total",
              title: "Total",
              align: "right",
              value: (e) => e.amountPaise + e.taxPaise,
              render: (e) => money(e.amountPaise + e.taxPaise),
            },
            {
              key: "method",
              title: "Payment method",
              value: (e) => e.method,
              render: (e) => e.method,
            },
            {
              key: "status",
              title: "Status",
              value: (e) => Number(e.archived),
              render: (e) => (
                <Badge>{e.archived ? "archived" : "active"}</Badge>
              ),
            },
          ]}
        />
      </Panel>
    </>
  );
}
