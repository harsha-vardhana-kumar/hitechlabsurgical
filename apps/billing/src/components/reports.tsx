"use client";
import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { useWorkspace } from "./provider";
import {
  buildReport,
  reportCsv,
  reportNames,
  type ReportKind,
  type ReportRow,
} from "../services/reports";
import {
  dateRange,
  today,
  money,
  formatDate,
  validDate,
  type DateRange,
} from "../domain/dates";
import { appName, readableDates, stateLabel } from "../domain/display";
import { integer } from "../domain/money";
import { statusLabel } from "../domain/status-tone";
import {
  PageHeader,
  Panel,
  DataTable,
  Field,
  ErrorSummary,
  Badge,
} from "./ui";
const reportGroups: [string, ReportKind[]][] = [
  ["Sales", ["sales", "customers", "products", "tax", "receivables"]],
  ["Purchases and expenses", ["purchases", "suppliers", "expenses"]],
  ["Inventory", ["stock", "low-stock", "batches"]],
];
export function Reports() {
  const { w } = useWorkspace(),
    [kind, setKind] = useState<ReportKind>("sales"),
    [preset, setPreset] = useState<DateRange>("month"),
    [customFrom, setFrom] = useState(""),
    [customTo, setTo] = useState("");
  const [from, to] =
      preset === "custom"
        ? [customFrom, customTo]
        : dateRange(preset, today(), w.settings.financialYearStart),
    valid =
      (!from || validDate(from)) &&
      (!to || validDate(to)) &&
      (!from || !to || from <= to),
    report = buildReport(w, kind, from, to);
  // Display only: sorting and the CSV export keep the original values.
  const value = (r: ReportRow, i: number) => {
    const column = report.columns[i],
      cell = r.cells[i];
    if (column.type === "money") return money(Number(cell));
    if (["Date", "Due date", "Expiry"].includes(column.title))
      return formatDate(String(cell));
    if (column.title === "Place of supply") return stateLabel(String(cell));
    if (column.title === "Status") return statusLabel(String(cell));
    return String(cell) || "—";
  };
  /** Adds the figures already in the rows. Quantities mix units, so only money is totalled. */
  const totalRow = (rows: ReportRow[]) =>
    report.columns.map((c, i) =>
      c.type === "money"
        ? money(rows.reduce((n, r) => integer(n + Number(r.cells[i])), 0))
        : i === 0
          ? `Total, ${rows.length} ${rows.length === 1 ? "row" : "rows"}`
          : "",
    );
  const hasTotal =
      report.columns.some((c) => c.type === "money") && report.rows.length > 1,
    period =
      from || to
        ? `${from ? formatDate(from) : "Start"} to ${formatDate(to || today())}`
        : "All dates";
  function download() {
    const url = URL.createObjectURL(
      new Blob([reportCsv(report)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `hitech-${kind}-${from || "all"}-${to || "all"}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return (
    <>
      <PageHeader
        title="Reports"
        section={reportNames[kind]}
        eyebrow="Business insights"
        description="Explore sales, purchases, expenses and inventory."
        actions={
          <>
            <button
              className="secondary"
              disabled={!valid}
              onClick={() => window.print()}
            >
              <Printer size={16} aria-hidden />
              Print report
            </button>
            <button disabled={!valid} onClick={download}>
              <Download size={16} aria-hidden />
              Export CSV
            </button>
          </>
        }
      />
      <Panel className="no-print">
        <div className="report-controls">
          <Field label="Report">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ReportKind)}
            >
              {reportGroups.map(([group, kinds]) => (
                <optgroup key={group} label={group}>
                  {kinds.map((key) => (
                    <option key={key} value={key}>
                      {reportNames[key]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Period">
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as DateRange)}
            >
              {[
                ["today", "Today"],
                ["week", "This week"],
                ["month", "This month"],
                ["quarter", "This quarter"],
                ["financial-year", "Financial year"],
                ["all", "All dates"],
                ["custom", "Custom dates"],
              ].map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          {preset === "custom" && (
            <>
              <Field label="From">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </Field>
              <Field label="To">
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setTo(e.target.value)}
                />
              </Field>
            </>
          )}
        </div>
      </Panel>
      <ErrorSummary
        message={
          valid
            ? ""
            : "Enter a valid date range. The start date must not follow the end date."
        }
      />
      <Panel
        title={reportNames[kind]}
        className="no-print"
        action={valid && <span className="muted">{period}</span>}
      >
        <p className="report-note">{readableDates(report.note)}</p>
        {valid && (
          <DataTable<ReportRow>
            key={kind}
            rows={report.rows}
            search={(r) =>
              [...r.cells, ...r.cells.map((_, i) => value(r, i))].join(" ")
            }
            empty={{
              title: "Nothing to report for this period",
              detail: "Choose a longer period or All dates.",
            }}
            totals={hasTotal ? totalRow : undefined}
            columns={report.columns.map((c, i) => ({
              key: String(i),
              title: c.title,
              value: (r) => r.cells[i],
              render: (r) =>
                c.title === "Status" ? (
                  <Badge>{r.cells[i]}</Badge>
                ) : (
                  value(r, i)
                ),
              primary: i === (kind === "receivables" ? 1 : 0),
              align: c.type ? ("right" as const) : undefined,
            }))}
          />
        )}
      </Panel>
      <div className="print-report">
        <p>
          <strong>{appName}</strong> · Demo workspace
        </p>
        <h2>{reportNames[kind]}</h2>
        <p>{period}</p>
        <p>{readableDates(report.note)}</p>
        <table>
          <thead>
            <tr>
              {report.columns.map((c) => (
                <th key={c.title} className={c.type && "right"}>
                  {c.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r) => (
              <tr key={r.id}>
                {r.cells.map((_, i) => (
                  <td key={i} className={report.columns[i].type && "right"}>
                    {value(r, i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {hasTotal && (
            <tfoot>
              <tr>
                {totalRow(report.rows).map((cell, i) => (
                  <td key={i} className={report.columns[i].type && "right"}>
                    {cell}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
