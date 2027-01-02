"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  useState,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Inbox,
  Search,
  CloudUpload,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Bell,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Command,
  ShieldCheck,
} from "lucide-react";
import { brand } from "@hitech/brand";
import { publicIdentity } from "@hitech/config/public-identity";
import { BrandLockup } from "@hitech/ui";
import { useWorkspace } from "./provider";
import { Modal, Empty } from "./ui";
import { unpublished } from "../domain/projections";
import { currentItem, isActive, visibleGroups } from "../lib/navigation";
import { initials, plural } from "../lib/display";
const noSubscription = () => () => {};
/** The server and first client render agree on "Ctrl K"; Apple devices switch after hydration. */
function useShortcutLabel() {
  return useSyncExternalStore(
    noSubscription,
    () =>
      /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
        ? "⌘ K"
        : "Ctrl K",
    () => "Ctrl K",
  );
}
function MainNavigation({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { workspace, allowed } = useWorkspace();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [pathname, collapsed]);
  const waiting = (href: string) => {
    const kind =
      href === "/enquiries/quotes"
        ? "quote"
        : href === "/enquiries/contacts"
          ? "contact"
          : "";
    return kind
      ? workspace.enquiries.filter((e) => e.kind === kind && e.status === "New")
          .length
      : 0;
  };
  return (
    <nav aria-label="Main navigation" ref={ref}>
      {visibleGroups(allowed).map((g) => (
        <div className="nav-group" key={g.title}>
          <p className="nav-label">{g.title}</p>
          {g.items.map((i) => {
            const active = isActive(i.href, pathname);
            const count = waiting(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                className={`nav-item ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? i.label : undefined}
                title={collapsed ? i.label : undefined}
                onClick={onNavigate}
              >
                <i.icon size={18} />
                <span>{i.label}</span>
                {count > 0 && (
                  <b className="nav-counter">
                    {count}
                    <span className="sr-only"> new</span>
                  </b>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  const mark = (
    <Image
      src={brand.markWhite}
      width={40}
      height={40}
      alt={collapsed ? `${publicIdentity.tradeName} administration` : ""}
    />
  );
  return (
    <Link className="sidebar-brand" href="/">
      {collapsed ? (
        mark
      ) : (
        <>
          <BrandLockup name={publicIdentity.tradeName} mark={mark} inverse />
          <span className="sidebar-area">Administration</span>
        </>
      )}
    </Link>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { workspace, session, allowed, switchUser } = useWorkspace();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const shortcut = useShortcutLabel();
  const pending = unpublished(workspace);
  const newEnquiries = workspace.enquiries.filter(
    (e) => e.status === "New",
  ).length;
  const results = query.trim()
    ? [
        ...(allowed("products.manage")
          ? workspace.products
              .filter((p) =>
                `${p.name} ${p.sku} ${p.slug}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((p) => ({
                id: p.id,
                name: p.name,
                type: "Product",
                href: `/products/${p.id}`,
              }))
          : []),
        ...(allowed("categories.manage")
          ? workspace.categories
              .filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
              .map((c) => ({
                id: c.id,
                name: c.name,
                type: "Category",
                href: `/categories/${c.id}`,
              }))
          : []),
        ...(allowed("enquiries.manage")
          ? workspace.enquiries
              .filter((e) =>
                `${e.name} ${e.organisation} ${e.id} ${e.productName} ${e.internalNotes}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((e) => ({
                id: e.id,
                name: e.organisation || e.name,
                type: "Demo enquiry",
                href: `/enquiries/${e.kind === "quote" ? "quotes" : "contacts"}/${e.id}`,
              }))
          : []),
      ].slice(0, 20)
    : [];
  const section = currentItem(pathname);
  const inRecord = section && section.href !== "/" && pathname !== section.href;
  return (
    <div className={`workspace-shell ${collapsed ? "is-collapsed" : ""}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Workspace">
        <SidebarBrand collapsed={collapsed} />
        <div className="sidebar-scroll">
          <MainNavigation collapsed={collapsed} />
        </div>
        <div className="sidebar-bottom">
          <div className="workspace-label">
            <span className="workspace-dot" />
            <div>
              <strong>{session.demo ? "Demo Workspace" : "Hitech Workspace"}</strong>
              <small>{session.demo ? "Local to this browser" : "Secure shared workspace"}</small>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-button mobile-toggle"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={20} />
          </button>
          <Link className="mobile-brand" href="/">
            <Image
              src={brand.mark}
              width={32}
              height={32}
              alt={`${publicIdentity.tradeName} administration`}
            />
          </Link>
          <button className="global-search" onClick={() => setSearch(true)}>
            <Search size={18} />
            <span>Search anything…</span>
            <kbd>{shortcut}</kbd>
            <span className="sr-only">Search workspace</span>
          </button>
          <div className="topbar-actions">
            <a
              className="view-site"
              href={
                workspace.settings.business.website ||
                workspace.settings.site.websiteUrl
              }
              target="_blank"
              rel="noreferrer"
            >
              Public website <ArrowUpRight size={16} />
            </a>
            <span className="demo-pill">{session.demo ? "Demo workspace" : "Private workspace"}</span>
            <button
              className="icon-button notification-button"
              aria-label="View notifications"
              onClick={() => setNotifications(true)}
            >
              <Bell size={20} />
              {newEnquiries > 0 && allowed("enquiries.manage") && <span />}
            </button>
            <button
              className="user-button"
              onClick={() => setUserMenu(true)}
            >
              <span className="avatar">{initials(session.name)}</span>
              <div>
                <strong>{session.name}</strong>
                <small>{session.role}</small>
              </div>
              <span className="sr-only">Open user menu</span>
              <ChevronDown size={16} />
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {pathname !== "/" && (
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <Link href="/">Dashboard</Link>
              <ChevronRight size={16} />
              {section && inRecord ? (
                <>
                  <Link href={section.href}>{section.label}</Link>
                  <ChevronRight size={16} />
                  <span aria-current="page">
                    {pathname.endsWith("/new") ? "New" : "Details"}
                  </span>
                </>
              ) : (
                <span aria-current="page">{section?.label || "Not found"}</span>
              )}
            </nav>
          )}
          {children}
          <footer className="workspace-footer">
            <span>{workspace.settings.business.tradeName}</span>
            <span>{session.demo ? "Demonstration · Changes stay in this browser" : "Changes saved to the secure database"}</span>
          </footer>
        </main>
      </div>
      {mobile && (
        <Modal title="Navigation" onClose={() => setMobile(false)}>
          <div className="mobile-navigation">
            <MainNavigation onNavigate={() => setMobile(false)} />
          </div>
        </Modal>
      )}
      {search && (
        <Modal title="Search workspace" onClose={() => setSearch(false)}>
          <label className="search-field command-search">
            <Search size={18} />
            <input
              autoFocus
              aria-label="Global search"
              placeholder="Products, categories, enquiries…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  document
                    .querySelector<HTMLAnchorElement>(".search-results a")
                    ?.focus();
                }
              }}
            />
          </label>
          <div
            className="search-results"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const links = Array.from(e.currentTarget.querySelectorAll("a"));
                const index = links.indexOf(
                  document.activeElement as HTMLAnchorElement,
                );
                links[
                  (index + (e.key === "ArrowDown" ? 1 : -1) + links.length) %
                    links.length
                ]?.focus();
              }
            }}
          >
            {results.map((r) => (
              <Link
                href={r.href}
                key={r.id}
                onClick={() => {
                  setSearch(false);
                  setQuery("");
                }}
              >
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {r.type} · {r.id}
                  </small>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))}
            {query.trim() && !results.length && (
              <Empty
                title="No matches"
                description="Try a product name, reference or organisation."
              />
            )}
            {!query && (
              <p className="search-hint">
                <Command size={16} /> Type to search. Use arrow keys and Enter
                to open a result.
              </p>
            )}
          </div>
        </Modal>
      )}
      {notifications && (
        <Modal
          title="Workspace notifications"
          onClose={() => setNotifications(false)}
        >
          <div className="notification-list">
            {allowed("activity.view") && (
              <Link href="/publishing" onClick={() => setNotifications(false)}>
                <CloudUpload size={20} />
                <div>
                  <strong>{plural(pending.length, "unpublished change")}</strong>
                  <p>Review drafts before publishing to the published snapshot.</p>
                </div>
              </Link>
            )}
            {allowed("enquiries.manage") && (
              <Link
                href="/enquiries/quotes"
                onClick={() => setNotifications(false)}
              >
                <Inbox size={20} />
                <div>
                  <strong>{newEnquiries} new enquiries</strong>
                  {session.demo && <p>These are fictional demonstration records.</p>}
                </div>
              </Link>
            )}
            <p className="callout">
              {session.demo ? "No live website connection. Demo activity is saved only in this browser." : "Published content is available through the website content service."}
            </p>
          </div>
        </Modal>
      )}
      {userMenu && !session.demo && (
        <Modal title="Signed-in account" onClose={() => setUserMenu(false)}>
          <p>{session.name} · {session.role}</p><form action="/auth/logout" method="post"><button type="submit">Sign out</button></form>
        </Modal>
      )}
      {userMenu && session.demo && (
        <Modal title="Demo session" onClose={() => setUserMenu(false)}>
          <div className="callout">
            <ShieldCheck size={20} />
            <p>
              Role switching demonstrates permissions. It is not authentication.
              Production requires verified server sessions.
            </p>
          </div>
          <FieldLabel />
          <div className="role-options">
            {workspace.users
              .filter((u) => u.active)
              .map((u) => (
                <button
                  className={session.id === u.id ? "selected" : ""}
                  key={u.id}
                  onClick={() => {
                    setUserMenu(false);
                    switchUser(u.id);
                  }}
                >
                  <span className="avatar">{initials(u.name)}</span>
                  <div>
                    <strong>{u.name}</strong>
                    <small>{u.role}</small>
                  </div>
                  {session.id === u.id && <span>Current</span>}
                </button>
              ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
function FieldLabel() {
  return <p className="section-label">Explore as</p>;
}
