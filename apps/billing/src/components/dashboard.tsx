"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  Wallet,
  Package,
  AlertTriangle,
  Clock,
  TrendingUp,
  Plus,
} from "lucide-react";
import { useWorkspace } from "./provider";
import { PageHeader, Panel, Badge, Empty } from "./ui";
import {
  posted,
  totals,
  outstanding,
  availableStock,
  batchStatus,
  status,
} from "../domain/selectors";
import { dateRange, today, addDays, money, formatDate } from "../domain/dates";
import { buildReport } from "../services/reports";
interface Point {
  label: string;
  value: number;
}
/** Drawn at the panel's real width, so the line fills it and the text keeps its size. */
function SalesChart({ points }: { points: Point[] }) {
  const box = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(640),
    height = 250,
    top = 16,
    bottom = height - 34;
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.round(entry.contentRect.width))),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const min = Math.min(0, ...points.map((p) => p.value)),
    max = Math.max(10000, ...points.map((p) => p.value)),
    ticks = [0, 0.5, 1].map((f) => ({
      y: top + f * (bottom - top),
      text: ((max - f * (max - min)) / 100).toLocaleString("en-IN", {
        maximumFractionDigits: 0,
      }),
    })),
    left = Math.max(...ticks.map((t) => t.text.length)) * 7.5 + 14,
    right = width - 24,
    step = (right - left) / (points.length - 1),
    x = (i: number) => left + i * step,
    y = (v: number) => bottom - ((v - min) / (max - min)) * (bottom - top),
    path = points
      .map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`)
      .join(" "),
    every = step < 52 ? 2 : 1;
  return (
    <div className="sales-chart" ref={box}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={`Net invoiced sales by week. ${points.map((p) => `Week to ${p.label}: ${money(p.value)}`).join(". ")}`}
      >
        {ticks.map((t) => (
          <g key={t.y}>
            <line className="chart-rule" x1={left} x2={right} y1={t.y} y2={t.y} />
            <text x={left - 10} y={t.y + 4} textAnchor="end">
              {t.text}
            </text>
          </g>
        ))}
        <path
          className="chart-area"
          d={`${path} L${right},${bottom} L${left},${bottom} Z`}
        />
        <path className="chart-line" d={path} />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle className="chart-point" cx={x(i)} cy={y(p.value)} r="4">
              <title>
                {p.label}: {money(p.value)}
              </title>
            </circle>
            {(points.length - 1 - i) % every === 0 && (
              <text
                x={x(i)}
                y={height - 8}
                textAnchor={i === points.length - 1 ? "end" : "middle"}
                dx={i === points.length - 1 ? 20 : 0}
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
export function Dashboard() {
  const { w } = useWorkspace(),
    date = today(),
    [month] = dateRange("month", date, w.settings.financialYearStart),
    invoices = posted(w, "invoice"),
    credits = posted(w, "credit-note"),
    low = w.products.filter(
      (p) => p.active && availableStock(w, p.id) <= p.reorderMilli,
    ),
    expiry = w.batches.filter((b) =>
      ["near-expiry", "expired"].includes(batchStatus(w, b)),
    ),
    due = invoices.reduce((n, d) => n + outstanding(w, d), 0),
    bills = posted(w, "purchase-bill");
  const sales =
      invoices
        .filter((d) => d.date >= month && d.date <= date)
        .reduce((n, d) => n + totals(d).grandTotal, 0) -
      credits
        .filter((d) => d.date >= month && d.date <= date)
        .reduce((n, d) => n + totals(d).grandTotal, 0),
    payments = w.payments
      .filter(
        (p) =>
          !p.voided &&
          p.direction === "received" &&
          p.date >= month &&
          p.date <= date,
      )
      .reduce((n, p) => n + p.amountPaise, 0),
    expenses = w.expenses
      .filter((e) => !e.archived && e.date >= month && e.date <= date)
      .reduce((n, e) => n + e.amountPaise + e.taxPaise, 0);
  const stats = [
    {
      label: "Net sales this month",
      value: money(sales),
      note: "Finalized invoices less credit notes",
      icon: TrendingUp,
      href: "/reports",
    },
    {
      label: "Payments received",
      value: money(payments),
      note: "Recorded this month",
      icon: ArrowDownLeft,
      href: "/sales/payments",
    },
    {
      label: "Receivables",
      value: money(due),
      note: `${invoices.filter((d) => outstanding(w, d) > 0).length} unpaid invoices`,
      icon: Wallet,
      href: "/sales/invoices",
    },
    {
      label: "Payables",
      value: money(bills.reduce((n, d) => n + outstanding(w, d), 0)),
      note: "Outstanding purchase bills",
      icon: ArrowUpRight,
      href: "/purchases/bills",
    },
    {
      label: "Expenses this month",
      value: money(expenses),
      note: "Including recorded tax",
      icon: FileText,
      href: "/expenses",
    },
    {
      label: "Products in catalogue",
      value: String(w.products.filter((p) => p.active).length),
      note: `${low.length} at reorder level`,
      icon: Package,
      href: "/products",
    },
  ];
  const points = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(date, (i - 7) * 7 - 6),
      end = addDays(date, (i - 7) * 7);
    return {
      label: formatDate(end).slice(0, 6),
      value:
        invoices
          .filter((d) => d.date >= start && d.date <= end)
          .reduce((n, d) => n + totals(d).grandTotal, 0) -
        credits
          .filter((d) => d.date >= start && d.date <= end)
          .reduce((n, d) => n + totals(d).grandTotal, 0),
    };
  });
  const pending = w.documents.filter(
      (d) =>
        d.kind === "quotation" &&
        ["draft", "sent", "accepted"].includes(d.status),
    ),
    recent = w.documents
      .filter((d) => d.kind === "invoice")
      .toReversed()
      .slice(0, 5);
  const customers = buildReport(w, "customers")
      .rows.sort((a, b) => Number(b.cells[3]) - Number(a.cells[3]))
      .slice(0, 4),
    products = buildReport(w, "products")
      .rows.sort((a, b) => Number(b.cells[3]) - Number(a.cells[3]))
      .slice(0, 4);
  return (
    <>
      <PageHeader
        title="Overview"
        eyebrow="Your business at a glance"
        description={formatDate(date)}
        actions={
          <>
            <Link href="/sales/quotations/new" className="button secondary">
              New quotation
            </Link>
            <Link href="/sales/invoices/new" className="button">
              <Plus size={16} aria-hidden />
              New invoice
            </Link>
          </>
        }
      />
      <div className="metric-grid">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="panel metric-card">
            <span className="metric-label">
              {s.label}
              <s.icon size={18} aria-hidden />
            </span>
            <strong>{s.value}</strong>
            <small>{s.note}</small>
          </Link>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Sales trend"
          action={<span className="muted">Last 8 weeks</span>}
        >
          <div className="chart-heading">
            <strong>{money(points.reduce((n, p) => n + p.value, 0))}</strong>
            <span>Net invoiced sales</span>
          </div>
          <SalesChart points={points} />
        </Panel>
        <Panel title="Needs attention">
          <div className="attention-list">
            <Link href="/inventory/low-stock">
              <span className="attention-icon amber">
                <Package size={18} aria-hidden />
              </span>
              <span>
                <strong>{low.length} products low on stock</strong>
                <small>At or below reorder level</small>
              </span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link href="/inventory/batches">
              <span className="attention-icon rose">
                <AlertTriangle size={18} aria-hidden />
              </span>
              <span>
                <strong>{expiry.length} batches need review</strong>
                <small>Near expiry or expired</small>
              </span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link href="/sales/quotations">
              <span className="attention-icon teal">
                <FileText size={18} aria-hidden />
              </span>
              <span>
                <strong>{pending.length} open quotations</strong>
                <small>Draft, sent or accepted</small>
              </span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link href="/sales/invoices">
              <span className="attention-icon amber">
                <Clock size={18} aria-hidden />
              </span>
              <span>
                <strong>
                  {
                    invoices.filter(
                      (d) =>
                        d.dueDate && d.dueDate < date && outstanding(w, d) > 0,
                    ).length
                  }{" "}
                  invoices overdue
                </strong>
                <small>Follow up on outstanding balances</small>
              </span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
          </div>
        </Panel>
      </div>
      <Panel
        title="Recent invoices"
        action={<Link href="/sales/invoices">View all invoices</Link>}
      >
        {recent.length ? (
          <div className="table-scroll">
            <table className="plain-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="right">Total</th>
                  <th className="right">Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((d) => (
                  <tr key={d.id}>
                    <td className="primary-cell">
                      <Link href={`/sales/invoices/${d.id}`}>{d.number}</Link>
                    </td>
                    <td data-label="Customer">
                      {d.partySnapshot?.name ||
                        w.parties.find((p) => p.id === d.partyId)?.name}
                    </td>
                    <td data-label="Date">{formatDate(d.date)}</td>
                    <td data-label="Total" className="right">
                      {money(totals(d).grandTotal)}
                    </td>
                    <td data-label="Balance" className="right">
                      {money(outstanding(w, d))}
                    </td>
                    <td data-label="Status">
                      <Badge>{status(w, d)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No invoices yet"
            detail="Invoices you create appear here, newest first."
          />
        )}
      </Panel>
      <div className="dashboard-grid">
        <Panel
          title="Recent payments"
          action={<Link href="/sales/payments">View all payments</Link>}
        >
          {w.payments.length ? (
            <div className="recent-list">
              {w.payments
                .filter((p) => !p.voided)
                .toReversed()
                .slice(0, 5)
                .map((p) => (
                  <Link
                    key={p.id}
                    href={`/${p.direction === "received" ? "sales" : "purchases"}/payments`}
                  >
                    <span className="attention-icon teal">
                      <Wallet size={18} aria-hidden />
                    </span>
                    <span>
                      <strong>
                        {w.parties.find((c) => c.id === p.partyId)?.name}
                      </strong>
                      <small>
                        {p.method} · {formatDate(p.date)}
                      </small>
                    </span>
                    <strong>{money(p.amountPaise)}</strong>
                    <Badge>{p.direction}</Badge>
                  </Link>
                ))}
            </div>
          ) : (
            <Empty
              title="No payments recorded"
              detail="Record one from an invoice or purchase bill with a balance."
            />
          )}
        </Panel>
        <Panel title="Recent activity">
          {w.audit.length ? (
            <div className="activity">
              {w.audit.slice(0, 6).map((a) => (
                <p key={a.id}>
                  <strong>{a.action}</strong>
                  <span>
                    {[a.detail, a.actor, formatDate(a.at)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </p>
              ))}
            </div>
          ) : (
            <Empty
              title="No activity yet"
              detail="Saved documents, payments and stock changes are listed here."
            />
          )}
        </Panel>
      </div>
      <div className="dashboard-grid even">
        <Panel title="Top customers">
          <div className="rank-list">
            {customers.length ? (
              customers.map((r, i) => (
                <Link key={r.id} href={`/customers/${r.id}`}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <strong>{r.cells[0]}</strong>
                  <b>{money(Number(r.cells[3]))}</b>
                </Link>
              ))
            ) : (
              <Empty
                title="No sales yet"
                detail="Finalize an invoice to see customer totals."
              />
            )}
          </div>
        </Panel>
        <Panel
          title="Top products by net sales"
          action={<Link href="/reports">Open reports</Link>}
        >
          <div className="rank-list">
            {products.length ? (
              products.map((r, i) => (
                <Link key={r.id} href={`/products/${r.id}`}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <strong>
                    {r.cells[0]}
                    <small>
                      {r.cells[2]} {r.cells[1]} net sold
                    </small>
                  </strong>
                  <b>{money(Number(r.cells[3]))}</b>
                </Link>
              ))
            ) : (
              <Empty
                title="No product sales yet"
                detail="Finalize an invoice to see product totals."
              />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
