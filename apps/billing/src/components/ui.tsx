"use client";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Plus,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
  MoreHorizontal,
} from "lucide-react";
import { appName } from "../domain/display";
import { movementTone, statusText, statusTone } from "../domain/status-tone";
/** Sets the browser title, and holds it: on a slow load the framework puts the
 * generic workspace title back once its own metadata has been hydrated. */
export function ScreenTitle({ name }: { name: string }) {
  useEffect(() => {
    const title = `${name} · ${appName}`.replace(/\s+/g, " ").trim();
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => watch.disconnect();
  }, [name]);
  return null;
}
export function PageHeader({
  title,
  section,
  eyebrow,
  description,
  actions,
}: {
  title: string;
  /** Names the open section in the browser title when the heading stays the same. */
  section?: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header">
      <ScreenTitle name={section ? `${section} · ${title}` : title} />
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {actions && <div className="actions no-print">{actions}</div>}
    </div>
  );
}
export function NewLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link className="button" href={href}>
      <Plus size={16} aria-hidden />
      {children}
    </Link>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const label = String(children);
  return (
    <span className={`badge ${statusTone(label)}`}>{statusText(label)}</span>
  );
}
export function MovementBadge({ type }: { type: string }) {
  const { tone, outline } = movementTone(type);
  return (
    <span className={`badge ${tone} ${outline ? "outline" : ""}`}>
      {statusText(type)}
    </span>
  );
}
export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({
  title = "No records yet",
  detail,
  action,
}: {
  title?: string;
  detail?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <PackageOpen size={20} aria-hidden />
      <p className="empty-title">{title}</p>
      {detail && <p>{detail}</p>}
      {action}
    </div>
  );
}
/** A whole screen for a record that is not in this workspace. */
export function Missing({
  title,
  href,
  back,
}: {
  title: string;
  href: string;
  back: string;
}) {
  return (
    <>
      <PageHeader title={title} />
      <Panel>
        <Empty
          title="There is no record at this address"
          detail="It may belong to another browser, or the workspace may have been reset since the link was made."
          action={
            <Link className="button" href={href}>
              {back}
            </Link>
          }
        />
      </Panel>
    </>
  );
}
/**
 * Secondary row actions. The popover sits in the top layer, so a scrolling table
 * cannot clip it, and the browser handles Escape, outside clicks and focus return.
 */
export function RowMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null),
    [place, setPlace] = useState<CSSProperties>({});
  useEffect(() => {
    const hide = () => {
      if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
    };
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("resize", hide);
    };
  }, []);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="icon-button"
        aria-label={label}
        popoverTarget={id}
      >
        <MoreHorizontal size={18} aria-hidden />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        className="row-menu"
        style={place}
        onBeforeToggle={(e) => {
          if (e.newState !== "open" || !trigger.current) return;
          const r = trigger.current.getBoundingClientRect(),
            page = document.documentElement,
            right = Math.max(8, page.clientWidth - r.right);
          setPlace(
            r.bottom + 72 > page.clientHeight
              ? { right, bottom: page.clientHeight - r.top + 4 }
              : { right, top: r.bottom + 4 },
          );
        }}
        onClick={() => menu.current?.hidePopover()}
      >
        {children}
      </div>
    </>
  );
}
export function Field({
  label,
  children,
  hint,
  error,
  inline,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  error?: string;
  /** Checkbox beside its label instead of below it. */
  inline?: boolean;
}) {
  return (
    <label className={`field ${inline ? "checkbox-field" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
      {error && <small className="error-text">{error}</small>}
    </label>
  );
}
export function ErrorSummary({
  message,
  reveal = false,
}: {
  message: string;
  /** Scrolls to the message. Use after a failed save, not while typing. */
  reveal?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message && reveal) box.current?.scrollIntoView({ block: "center" });
  }, [message, reveal]);
  return message ? (
    <div className="error-summary" role="alert" ref={box}>
      {message}
    </div>
  ) : null;
}
export interface Column<T> {
  key: string;
  title: string;
  render(row: T): ReactNode;
  value(row: T): string | number;
  align?: "right";
  primary?: boolean;
  /** Columns that hold actions have nothing to sort by. */
  sortable?: false;
}
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  search,
  toolbar,
  empty,
  filtered: preset = false,
  totals,
  pageSize = 10,
}: {
  rows: T[];
  columns: Column<T>[];
  search(row: T): string;
  toolbar?: ReactNode;
  /** Shown when the module itself has no records, rather than no matches. */
  empty?: { title: string; detail?: string; action?: ReactNode };
  /** True when a toolbar filter has already narrowed the rows. */
  filtered?: boolean;
  /** One cell per column for a totals row over every matching row, not just this page. */
  totals?(rows: T[]): ReactNode[];
  pageSize?: number;
}) {
  const [query, setQuery] = useState(""),
    [sort, setSort] = useState(""),
    [ascending, setAscending] = useState(true),
    [page, setPage] = useState(1);
  const filtered = rows.filter((r) =>
    search(r).toLowerCase().includes(query.toLowerCase()),
  );
  const column = columns.find((c) => c.key === sort);
  if (column)
    filtered.sort((a, b) => {
      const x = column.value(a),
        y = column.value(b);
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true })) *
        (ascending ? 1 : -1)
      );
    });
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize)),
    current = Math.min(page, pages),
    shown = filtered.slice((current - 1) * pageSize, current * pageSize);
  return (
    <div className="data-table">
      <div className="table-toolbar no-print">
        <label className="search-input">
          <Search size={16} aria-hidden />
          <input
            aria-label="Search table"
            placeholder="Search records…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {toolbar}
        <span className="record-count">
          {filtered.length} {filtered.length === 1 ? "record" : "records"}
        </span>
      </div>
      {shown.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    className={c.align}
                    aria-sort={
                      c.sortable === false
                        ? undefined
                        : sort === c.key
                          ? ascending
                            ? "ascending"
                            : "descending"
                          : "none"
                    }
                  >
                    {c.sortable === false ? (
                      c.title
                    ) : (
                      <button
                        className={`sort-button ${sort === c.key ? "sorted" : ""}`}
                        onClick={() => {
                          setAscending(sort === c.key ? !ascending : true);
                          setSort(c.key);
                        }}
                      >
                        {c.title}
                        {sort !== c.key ? (
                          <ArrowUpDown size={16} aria-hidden />
                        ) : ascending ? (
                          <ArrowUp size={16} aria-hidden />
                        ) : (
                          <ArrowDown size={16} aria-hidden />
                        )}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      data-label={c.title}
                      className={`${c.align || ""} ${c.primary ? "primary-cell" : ""}`}
                    >
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {totals && (
              <tfoot>
                <tr>
                  {totals(filtered).map((cell, i) => (
                    <td
                      key={columns[i].key}
                      data-label={columns[i].title}
                      className={columns[i].align}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : !rows.length && !preset && empty ? (
        <Empty {...empty} />
      ) : (
        <Empty
          title={query || preset ? "No matching records" : "No records yet"}
          detail={
            query
              ? "Check the spelling or clear the search."
              : preset
                ? "Choose another filter to see more."
                : undefined
          }
        />
      )}
      <div className="pagination no-print" hidden={pages === 1}>
        <span>
          {filtered.length
            ? `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, filtered.length)}`
            : "0"}{" "}
          of {filtered.length}
        </span>
        <div className="actions">
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <span>
            Page {current} of {pages}
          </span>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
export function DetailGrid({ entries }: { entries: [string, ReactNode][] }) {
  return (
    <dl className="detail-grid">
      {entries.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
