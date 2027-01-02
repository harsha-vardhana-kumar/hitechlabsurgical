"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  LayoutDashboard,
  FileText,
  Package,
  Layers,
  Users,
  Truck,
  ShoppingCart,
  Wallet,
  BarChart3,
  Settings,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  X,
  ArrowUpRight,
} from "lucide-react";
import { Brand, BrandMark } from "./brand";
import { useDismiss } from "./use-dismiss";
import { useWorkspace } from "./provider";
import { availableStock, batchStatus, status } from "../domain/selectors";
import { appName } from "../domain/display";
import { sentence } from "../domain/status-tone";
import { documentLabels, documentPaths } from "../domain/types";
const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/sales/invoices", label: "Sales", icon: FileText },
  { href: "/products", label: "Products", icon: Package },
  { href: "/inventory", label: "Inventory", icon: Layers },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/suppliers", label: "Suppliers", icon: Truck },
  { href: "/purchases/orders", label: "Purchases", icon: ShoppingCart },
  { href: "/expenses", label: "Expenses", icon: Wallet },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];
const children: Record<string, [string, string][]> = {
  Sales: [
    ["Quotations", "/sales/quotations"],
    ["Invoices", "/sales/invoices"],
    ["Payments received", "/sales/payments"],
    ["Credit notes", "/sales/credit-notes"],
  ],
  Purchases: [
    ["Purchase orders", "/purchases/orders"],
    ["Purchase bills", "/purchases/bills"],
    ["Payments made", "/purchases/payments"],
    ["Purchase returns", "/purchases/returns"],
  ],
  Inventory: [
    ["Stock overview", "/inventory"],
    ["Movements", "/inventory/movements"],
    ["Low stock", "/inventory/low-stock"],
    ["Batches & expiry", "/inventory/batches"],
    ["Adjustments", "/inventory/adjustments"],
  ],
};
const noChange = () => () => {};
/** The server and first render say "Ctrl K"; Apple devices switch after hydration. */
const useShortcut = () =>
  useSyncExternalStore(
    noChange,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘ K" : "Ctrl K"),
    () => "Ctrl K",
  );
/** The stock overview matches only its own address; other entries also match their records. */
const isCurrent = (path: string, href: string) =>
  path === href || (href !== "/inventory" && path.startsWith(href + "/"));
export function Shell({ children: content }: { children: ReactNode }) {
  const { w, session } = useWorkspace(),
    path = usePathname(),
    [collapsed, setCollapsed] = useState(false),
    [query, setQuery] = useState("");
  const drawer = useRef<HTMLDialogElement>(null),
    search = useRef<HTMLDialogElement>(null),
    notifications = useDismiss(),
    userMenu = useDismiss(),
    shortcut = useShortcut();
  const active = navigation.find(
    (n) => path.split("/")[1] === n.href.split("/")[1],
  );
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.showModal();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const low = w.products.filter(
      (p) => p.active && availableStock(w, p.id) <= p.reorderMilli,
    ).length,
    expiring = w.batches.filter((b) =>
      ["expired", "near-expiry"].includes(batchStatus(w, b)),
    ).length,
    overdue = w.documents.filter(
      (d) => d.kind === "invoice" && status(w, d) === "overdue",
    ).length;
  const results = [
    ...w.products
      .filter((p) => p.active)
      .map((p) => ({
        id: p.id,
        label: p.name,
        sub: `Product · ${p.sku}`,
        href: `/products/${p.id}`,
      })),
    ...w.parties
      .filter((p) => p.active)
      .map((p) => ({
        id: p.id,
        label: p.name,
        sub: sentence(p.kind),
        href: `/${p.kind === "customer" ? "customers" : "suppliers"}/${p.id}`,
      })),
    ...w.documents.map((d) => ({
      id: d.id,
      label: d.number,
      sub: `${documentLabels[d.kind]} · ${w.parties.find((p) => p.id === d.partyId)?.name || ""}`,
      href: `${documentPaths[d.kind]}/${d.id}`,
    })),
  ]
    .filter(
      (r) =>
        query.trim() &&
        `${r.label} ${r.sub}`.toLowerCase().includes(query.toLowerCase()),
    )
    .slice(0, 20);
  function sidebar(mobile = false) {
    return (
      <>
        <Link
          href="/dashboard"
          className="brand"
          onClick={() => drawer.current?.close()}
        >
          {collapsed && !mobile ? (
            <>
              <BrandMark />
              <span className="sr-only">{appName}</span>
            </>
          ) : (
            <Brand />
          )}
        </Link>
        {(!collapsed || mobile) && (
          <div className="workspace-label">
            <span className="status-dot" />
            {session.demo ? "Demo Workspace" : "Hitech Workspace"}<small>Business operations</small>
          </div>
        )}
        <nav aria-label={mobile ? "Mobile navigation" : "Main navigation"}>
          {navigation.map((n) => (
            <div key={n.href}>
              <Link
                title={n.label}
                href={n.href}
                className={`nav-link ${active?.label === n.label ? "active" : ""}`}
                aria-current={
                  path === n.href && !children[n.label] ? "page" : undefined
                }
                onClick={() => drawer.current?.close()}
              >
                <n.icon size={18} aria-hidden />
                <span className={collapsed && !mobile ? "sr-only" : ""}>
                  {n.label}
                </span>
              </Link>
              {active?.label === n.label &&
                (!collapsed || mobile) &&
                children[n.label]?.map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => drawer.current?.close()}
                    className={`subnav ${isCurrent(path, href) ? "active" : ""}`}
                    aria-current={path === href ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link
            href="/settings/profile"
            title="Settings"
            className={`nav-link ${path.startsWith("/settings") ? "active" : ""}`}
            onClick={() => drawer.current?.close()}
          >
            <Settings size={18} aria-hidden />
            <span className={collapsed && !mobile ? "sr-only" : ""}>
              Settings
            </span>
          </Link>
          {!mobile && (
            <button
              className="collapse-button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((v) => !v)}
            >
              {collapsed ? (
                <PanelLeftOpen size={18} />
              ) : (
                <>
                  <PanelLeftClose size={18} />
                  Collapse sidebar
                </>
              )}
            </button>
          )}
        </div>
      </>
    );
  }
  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="sidebar no-print">{sidebar()}</aside>
      <div className="app-main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => drawer.current?.showModal()}
            >
              <Menu size={20} />
            </button>
            <span className="breadcrumb">
              <span className="breadcrumb-root">Workspace</span>
              <strong>
                {active?.label ||
                  (path.startsWith("/settings") ? "Settings" : "Page not found")}
              </strong>
            </span>
          </div>
          <div className="actions">
            <button
              className="global-search"
              onClick={() => search.current?.showModal()}
            >
              <Search size={18} aria-hidden />
              <span>Search anything…</span>
              <kbd>{shortcut}</kbd>
              <span className="sr-only">Search workspace</span>
            </button>
            <details className="notification" ref={notifications}>
              <summary aria-label="Notifications">
                <Bell size={18} aria-hidden />
                {!!(low + expiring + overdue) && <i />}
              </summary>
              <div className="popover">
                <strong>Needs attention</strong>
                <Link href="/inventory/low-stock">
                  <b>{low}</b> products at reorder level
                </Link>
                <Link href="/inventory/batches">
                  <b>{expiring}</b> batches near or past expiry
                </Link>
                <Link href="/sales/invoices">
                  <b>{overdue}</b> overdue invoices
                </Link>
              </div>
            </details>
            <details className="user-menu" ref={userMenu}>
              <summary aria-label={`Account: ${session.name} ${session.role}`}>
                <span className="avatar" aria-hidden>
                  {session.name
                    .split(/\s+/)
                    .map((part) => part.charAt(0))
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="user-label">
                  {session.name}
                  <small>{session.role}</small>
                </span>
              </summary>
              <div className="popover">
                <strong>{session.demo ? "Demo access" : "Secure account"}</strong>
                <p>
                  {session.demo ? "Local demonstration session. Production sign-in is not connected." : "Authenticated private workspace."}
                </p>
                {!session.demo && <form action="/auth/logout" method="post"><button type="submit">Sign out</button></form>}
                <Link href="/settings/workspace">
                  Workspace settings <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
            </details>
          </div>
        </header>
        {session.demo && <section className="demo-strip no-print" aria-label="Demo workspace">
          <span>
            <span className="status-dot" />
            Demo workspace
          </span>
          <span>Sample values, saved in this browser only</span>
          <Link href="/settings/workspace">Manage demo</Link>
        </section>}
        <main className="main-content">{content}</main>
        <footer className="app-footer no-print">
          Hitech Life Science &amp; Surgicals <span>{session.demo ? "Business workspace · Demo" : "Business workspace"}</span>
        </footer>
      </div>
      <dialog className="nav-drawer" ref={drawer} aria-label="Navigation">
        <button
          className="icon-button drawer-close"
          aria-label="Close navigation"
          onClick={() => drawer.current?.close()}
        >
          <X size={18} />
        </button>
        {sidebar(true)}
      </dialog>
      <dialog
        className="search-dialog"
        ref={search}
        aria-label="Search anything…"
      >
        <div className="search-dialog-head">
          <Search size={18} aria-hidden />
          <input
            aria-label="Global search"
            placeholder="Search products, contacts and documents"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="icon-button"
            aria-label="Close search"
            onClick={() => search.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div className="search-results">
          {results.map((r) => (
            <Link
              key={r.id}
              href={r.href}
              onClick={() => search.current?.close()}
            >
              {r.label}
              <small>{r.sub}</small>
            </Link>
          ))}
          {!results.length && (
            <p>
              {query
                ? "No records match that search. Try a shorter name or the document number."
                : "Start typing a name, item code or document number."}
            </p>
          )}
        </div>
        <div className="search-hint">
          Tab to navigate · Enter to open · Esc to close
        </div>
      </dialog>
    </div>
  );
}
