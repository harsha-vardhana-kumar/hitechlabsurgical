"use client";
import { useEffect, useRef, useState, useId, type ReactNode } from "react";
import { StatusBadge } from "@hitech/ui";
import {
  X,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Search,
  SearchX,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PackageOpen,
} from "lucide-react";
import { plural } from "../lib/display";
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
export function Panel({
  title,
  description,
  action,
  children,
  className = "",
  id,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Makes the panel a target for SectionNav. */
  id?: string;
}) {
  return (
    <section
      className={`panel ${className}`}
      id={id}
      tabIndex={id ? -1 : undefined}
    >
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
/** A panel whose fields fold away. The parent owns the open state so it can reveal errors inside. */
export function FoldPanel({
  title,
  summary,
  open,
  onToggle,
  children,
  id,
}: {
  title: string;
  summary: ReactNode;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
  id?: string;
}) {
  const body = useId();
  return (
    <section
      className={`panel fold-panel ${open ? "is-open" : ""}`}
      id={id}
      tabIndex={id ? -1 : undefined}
    >
      <div className="fold-heading">
        <h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={body}
            onClick={() => onToggle(!open)}
          >
            {title}
            <ChevronDown size={18} />
          </button>
        </h2>
        <div className="fold-summary">{summary}</div>
      </div>
      <div id={body} className="fold-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
/** Jumps within a long editor. Buttons rather than hash links, which would trip the unsaved-changes guard. */
export function SectionNav({
  label,
  items,
}: {
  label: string;
  items: { id: string; label: string; onSelect?: () => void }[];
}) {
  return (
    <nav className="section-nav" aria-label={label}>
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          onClick={() => {
            item.onSelect?.();
            const target = document.getElementById(item.id);
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ block: "start" });
          }}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <StatusBadge
      label={value}
      className={`status status-${value.toLowerCase().replaceAll(" ", "-")}`}
    />
  );
}
export function Empty({
  title = "No records found",
  description,
  icon,
  page = false,
  children,
}: {
  title?: string;
  description?: string;
  icon?: ReactNode;
  /** The message stands in for a whole screen, so it carries the page heading. */
  page?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon || <PackageOpen size={20} />}
      {page ? <h1>{title}</h1> : <h2>{title}</h2>}
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}
export function Field({
  label,
  hint,
  children,
  wide = false,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function ErrorSummary({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  return message ? (
    <div className="error-summary" role="alert" tabIndex={-1} ref={ref}>
      {message}
    </div>
  ) : null;
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => before?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "modal-wide" : ""}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export interface Column<T> {
  key: string;
  title: string;
  value: (r: T) => string | number;
  render?: (r: T) => ReactNode;
  primary?: boolean;
  /** Set to false for columns that hold buttons or links rather than data. */
  sortable?: boolean;
}
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  search,
  toolbar,
  selection,
  onSelection,
  total = rows.length,
  noun = "records",
  emptyTitle,
  emptyDescription,
  emptyAction,
  onClearFilters,
  simple = false,
  initialSort,
  initialDescending = false,
}: {
  initialSort?: string;
  initialDescending?: boolean;
  rows: T[];
  columns: Column<T>[];
  search: (row: T) => string;
  toolbar?: ReactNode;
  selection?: string[];
  onSelection?: (ids: string[]) => void;
  /** Record count before the caller's own filters, to tell "nothing yet" from "nothing matches". */
  total?: number;
  /** Plural name used in counts and empty messages. */
  noun?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onClearFilters?: () => void;
  /** Short fixed lists: no search, toolbar or paging. */
  simple?: boolean;
}) {
  const sortable = columns.filter((c) => c.sortable !== false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(initialSort || sortable[0]?.key || "");
  const [descending, setDescending] = useState(initialDescending);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const filtered = rows.filter((r) =>
    search(r).toLowerCase().includes(query.toLowerCase()),
  );
  const column = columns.find((c) => c.key === sort);
  filtered.sort((a, b) => {
    const x = column?.value(a) ?? "",
      y = column?.value(b) ?? "";
    return (
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y))) * (descending ? -1 : 1)
    );
  });
  const size = simple ? Math.max(1, filtered.length) : perPage;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * size, current * size);
  const all =
    visible.length > 0 && visible.every((r) => selection?.includes(r.id));
  const cellClass = (c: Column<T>) =>
    c.primary ? "primary-cell" : c.sortable === false ? "action-cell" : "";
  return (
    <div className="data-table">
      {!simple && total > 0 && (
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search records"
              placeholder={`Search ${noun}…`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </label>
          {toolbar}
          {/* Column headings are hidden in the card layout, so sorting moves here. */}
          <select
            className="card-sort"
            aria-label="Sort records"
            value={`${sort}:${descending ? "desc" : "asc"}`}
            onChange={(e) => {
              const [key, direction] = e.target.value.split(":");
              setSort(key);
              setDescending(direction === "desc");
            }}
          >
            {sortable.flatMap((c) => [
              <option key={`${c.key}:asc`} value={`${c.key}:asc`}>
                Sort: {c.title}, ascending
              </option>,
              <option key={`${c.key}:desc`} value={`${c.key}:desc`}>
                Sort: {c.title}, descending
              </option>,
            ])}
          </select>
          <span className="table-count" role="status">
            {filtered.length === total
              ? plural(
                  total,
                  noun.replace(/ies$/, "y").replace(/s$/, ""),
                  noun,
                )
              : `${filtered.length} of ${total} ${noun}`}
          </span>
        </div>
      )}
      {filtered.length ? (
        <div className="table-scroll">
          {/* Explicit roles keep the table semantics when rows are laid out as cards. */}
          <table role="table">
            <thead role="rowgroup">
              <tr role="row">
                {onSelection && (
                  <th role="columnheader" scope="col" className="select-cell">
                    <input
                      type="checkbox"
                      aria-label="Select current page"
                      checked={all}
                      onChange={() =>
                        onSelection(
                          all
                            ? (selection || []).filter(
                                (id) => !visible.some((r) => r.id === id),
                              )
                            : [
                                ...new Set([
                                  ...(selection || []),
                                  ...visible.map((r) => r.id),
                                ]),
                              ],
                        )
                      }
                    />
                  </th>
                )}
                {columns.map((c) =>
                  c.sortable === false ? (
                    <th
                      key={c.key}
                      role="columnheader"
                      scope="col"
                      className={cellClass(c)}
                    >
                      {c.title}
                    </th>
                  ) : (
                    <th
                      key={c.key}
                      role="columnheader"
                      scope="col"
                      aria-sort={
                        sort === c.key
                          ? descending
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (sort === c.key) setDescending(!descending);
                          else {
                            setSort(c.key);
                            setDescending(false);
                          }
                        }}
                      >
                        {c.title}
                        {sort !== c.key ? (
                          <ArrowUpDown size={16} />
                        ) : descending ? (
                          <ArrowDown size={16} />
                        ) : (
                          <ArrowUp size={16} />
                        )}
                      </button>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {visible.map((row) => (
                <tr key={row.id} role="row">
                  {onSelection && (
                    <td role="cell" className="select-cell">
                      <input
                        type="checkbox"
                        aria-label={`Select ${columns[0].value(row)}`}
                        checked={selection?.includes(row.id) || false}
                        onChange={() =>
                          onSelection(
                            selection?.includes(row.id)
                              ? selection.filter((id) => id !== row.id)
                              : [...(selection || []), row.id],
                          )
                        }
                      />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      role="cell"
                      data-label={c.title}
                      className={cellClass(c)}
                    >
                      {c.render ? c.render(row) : c.value(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title={
            total === 0 ? emptyTitle || `No ${noun} yet` : `No matching ${noun}`
          }
          description={
            total === 0
              ? emptyDescription
              : `None of the ${total} ${noun} match this search or filter.`
          }
          icon={total ? <SearchX size={20} /> : undefined}
        >
          {total === 0
            ? emptyAction
            : (query || onClearFilters) && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    setQuery("");
                    onClearFilters?.();
                  }}
                >
                  Clear search and filters
                </button>
              )}
        </Empty>
      )}
      {!simple && filtered.length > 0 && (
        <div className="pagination">
          <span>
            {(current - 1) * size + 1}–
            {Math.min(current * size, filtered.length)} of {filtered.length}
          </span>
          <label>
            Rows{" "}
            <select
              aria-label="Rows per page"
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
            >
              <option>10</option>
              <option>25</option>
              <option>50</option>
            </select>
          </label>
          <div className="actions">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {current} / {pages}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="Next page"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
