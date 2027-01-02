"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Package,
  CheckCircle2,
  FileEdit,
  Star,
  Layers,
  Images,
  Inbox,
  CloudUpload,
  ImageIcon,
  FileSearch,
  History,
  ArrowRight,
  Plus,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { useWorkspace } from "./provider";
import { PageHeader, Panel, Status, Empty } from "./ui";
import { routePermission } from "../lib/navigation";
import {
  catalogueReadiness,
  describeActivity,
  groupPending,
  initials,
  plural,
} from "../lib/display";
import { humanDate } from "@hitech/utils";
/** Links only where the current role may open the destination; otherwise shows the same content as plain text. */
function MaybeLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const { allowed } = useWorkspace();
  return allowed(routePermission(href)) ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}
export default function Dashboard() {
  const { workspace: w, allowed } = useWorkspace();
  const groups = groupPending(w);
  const pending = groups.reduce((sum, g) => sum + g.rows.length, 0);
  const ready = catalogueReadiness(w);
  const fresh = w.enquiries.filter((e) => e.status === "New");
  const quotes = fresh.filter((e) => e.kind === "quote").length;
  const contacts = fresh.length - quotes;
  const unverified = ready.total - ready.verified;
  const actions: {
    label: string;
    value: number;
    detail: string;
    clear: string;
    cta: string;
    icon: LucideIcon;
    href: string;
  }[] = [
    {
      label: "New enquiries",
      value: fresh.length,
      detail: [
        quotes && plural(quotes, "quote request"),
        contacts && plural(contacts, "contact enquiry", "contact enquiries"),
      ]
        .filter(Boolean)
        .join(", "),
      clear: "Every enquiry has been picked up.",
      cta: "Follow up",
      icon: Inbox,
      href: quotes || !contacts ? "/enquiries/quotes" : "/enquiries/contacts",
    },
    {
      label: "Products to verify",
      value: unverified,
      detail: "Spelling or specifications need confirming first.",
      clear: "No product is waiting for verification.",
      cta: "Verify products",
      icon: FileEdit,
      href: "/products?filter=review",
    },
    {
      label: "Unpublished changes",
      value: pending,
      detail: groups
        .filter((g) => g.rows.length)
        .map((g) =>
          g.type === "Settings"
            ? "settings"
            : `${g.rows.length} ${g.title.toLowerCase()}`,
        )
        .join(", "),
      clear: "Drafts and the published snapshot match.",
      cta: "Review and publish",
      icon: CloudUpload,
      href: "/publishing",
    },
  ];
  const metrics: {
    label: string;
    value: number;
    icon: LucideIcon;
    href: string;
  }[] = [
    {
      label: "Published products",
      value: w.products.filter((p) => p.published).length,
      icon: Package,
      href: "/products?filter=Published",
    },
    {
      label: "Visible products",
      value: w.products.filter((p) => p.visible && p.status !== "Archived")
        .length,
      icon: CheckCircle2,
      href: "/products",
    },
    {
      label: "Draft products",
      value: w.products.filter((p) => p.status === "Draft").length,
      icon: FileEdit,
      href: "/products?filter=Draft",
    },
    {
      label: "Featured products",
      value: w.products.filter((p) => p.featured).length,
      icon: Star,
      href: "/featured",
    },
    {
      label: "Categories",
      value: w.categories.length,
      icon: Layers,
      href: "/categories",
    },
    {
      label: "Media files",
      value: w.media.length,
      icon: Images,
      href: "/media",
    },
  ];
  const readiness = [
    {
      icon: ImageIcon,
      label: "Product images",
      done: ready.images,
      href: "/products?filter=images",
      todo: "need an approved photograph",
    },
    {
      icon: FileSearch,
      label: "Search descriptions",
      done: ready.seo,
      href: "/products?filter=seo",
      todo: "need a search description",
    },
    {
      icon: ShieldCheck,
      label: "Verified specifications",
      done: ready.verified,
      href: "/products?filter=review",
      todo: "still to verify",
    },
  ];
  return (
    <>
      <PageHeader
        title="Your website, in focus."
        description="Manage your catalogue, follow up on enquiries, and keep your website current."
        actions={
          allowed("products.manage") && (
            <Link className="button" href="/products/new">
              <Plus size={16} />
              Add product
            </Link>
          )
        }
      />
      <section className="needs-action" aria-labelledby="needs-action">
        <h2 id="needs-action">Needs action</h2>
        <div className="action-grid">
          {actions.map((a) => {
            const open = allowed(routePermission(a.href));
            return (
              <MaybeLink
                key={a.label}
                href={a.href}
                className={`action-card ${a.value ? "" : "is-clear"}`}
              >
                <div className="action-card-top">
                  <span className="soft-icon">
                    <a.icon size={20} />
                  </span>
                  <strong>{a.value}</strong>
                </div>
                <h3>{a.label}</h3>
                <p className="sentence">{a.value ? a.detail : a.clear}</p>
                {open && (
                  <span className="text-link">
                    {a.cta} <ArrowRight size={16} />
                  </span>
                )}
              </MaybeLink>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="at-a-glance">
        <h2 className="sr-only" id="at-a-glance">
          Workspace at a glance
        </h2>
        <div className="metrics-grid">
          {metrics.map((m) => (
            <MaybeLink key={m.label} href={m.href} className="metric">
              <span className="metric-top">{m.label}</span>
              <span className="metric-value">
                <strong>{m.value}</strong>
                <m.icon size={18} />
              </span>
            </MaybeLink>
          ))}
        </div>
      </section>
      <div className="dashboard-grid">
        <Panel
          title="Catalogue readiness"
          description={`Progress across ${plural(ready.total, "product")}, not counting archived ones.`}
          action={
            allowed("products.manage") && (
              <Link className="text-link" href="/products">
                Review catalogue <ArrowRight size={16} />
              </Link>
            )
          }
        >
          <div className="readiness-list">
            {readiness.map((r) => {
              const left = ready.total - r.done;
              const percent = ready.total
                ? Math.floor((r.done / ready.total) * 100)
                : 0;
              return (
                <MaybeLink href={r.href} key={r.label}>
                  <span className="soft-icon">
                    <r.icon size={20} />
                  </span>
                  <div>
                    <div className="readiness-row">
                      <strong>{r.label}</strong>
                      <span>
                        {r.done} of {ready.total}
                      </span>
                    </div>
                    <div
                      className="progress"
                      role="progressbar"
                      aria-label={r.label}
                      aria-valuemin={0}
                      aria-valuemax={ready.total}
                      aria-valuenow={r.done}
                      aria-valuetext={`${r.done} of ${ready.total} products`}
                    >
                      <span style={{ width: `${percent}%` }} />
                    </div>
                    <p>
                      {left
                        ? `${plural(left, "product")} ${r.todo}`
                        : "All products complete"}
                    </p>
                  </div>
                </MaybeLink>
              );
            })}
          </div>
        </Panel>
        <Panel
          className="publish-card"
          title="Ready to publish?"
          description="Publishing updates the website snapshot, one record at a time."
        >
          <dl className="publish-breakdown">
            {groups.map((g) => (
              <div key={g.type}>
                <dt>{g.title}</dt>
                <dd>
                  {g.rows.length ? `${g.rows.length} unpublished` : "Up to date"}
                </dd>
              </div>
            ))}
            <div>
              <dt>Last release</dt>
              <dd>
                {w.publishing[0]
                  ? humanDate(w.publishing[0].timestamp)
                  : "None yet"}
              </dd>
            </div>
          </dl>
          {allowed("activity.view") && (
            <Link className="button light" href="/publishing">
              Review publishing status <ArrowRight size={16} />
            </Link>
          )}
        </Panel>
      </div>
      <div className="dashboard-grid equal">
        <Panel
          title="Latest enquiries"
          action={
            allowed("enquiries.manage") && (
              <Link className="text-link" href="/enquiries/quotes">
                View all <ArrowRight size={16} />
              </Link>
            )
          }
        >
          {!allowed("enquiries.manage") ? (
            <Empty
              title={plural(
                w.enquiries.length,
                "sample enquiry",
                "sample enquiries",
              )}
              description="Your role cannot open enquiries. Sales, Admin and Owner can."
            />
          ) : w.enquiries.length ? (
            <div className="record-list">
              {w.enquiries.slice(0, 4).map((e) => (
                <Link
                  href={`/enquiries/${e.kind === "quote" ? "quotes" : "contacts"}/${e.id}`}
                  key={e.id}
                >
                  <span className="avatar soft">
                    {initials((e.organisation || e.name).replace(/^Demo /, ""))}
                  </span>
                  <div>
                    <strong>{e.organisation || e.name}</strong>
                    <p>
                      {e.productName || "Contact enquiry"} ·{" "}
                      {humanDate(e.submittedAt)}
                    </p>
                  </div>
                  <Status value={e.status} />
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title="No enquiries yet"
              description="Sample quote requests and contact enquiries will appear here."
            />
          )}
        </Panel>
        <Panel
          title="Recently updated products"
          action={
            allowed("products.manage") && (
              <Link className="text-link" href="/products">
                Open catalogue <ArrowRight size={16} />
              </Link>
            )
          }
        >
          {w.products.length ? (
            <div className="record-list">
              {[...w.products]
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 4)
                .map((p) => (
                  <MaybeLink href={`/products/${p.id}`} key={p.id}>
                    <span className="soft-icon">
                      <Package size={18} />
                    </span>
                    <div>
                      <strong>{p.name}</strong>
                      <p>
                        {w.categories.find((c) => c.id === p.categoryId)
                          ?.name || "Uncategorized"}
                      </p>
                    </div>
                    <Status value={p.status} />
                  </MaybeLink>
                ))}
            </div>
          ) : (
            <Empty
              title="No products yet"
              description="Products you add will appear here."
            />
          )}
        </Panel>
      </div>
      <div className="dashboard-grid equal">
        <Panel
          title="Recent activity"
          action={
            allowed("activity.view") && (
              <Link className="text-link" href="/activity">
                Activity log <ArrowRight size={16} />
              </Link>
            )
          }
        >
          {w.activity.length ? (
            <div className="timeline">
              {w.activity.slice(0, 5).map((a) => (
                <div key={a.id}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>{describeActivity(w, a)}</strong>
                    <p>
                      {a.actor} · {humanDate(a.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              icon={<History size={20} />}
              title="Nothing recorded yet"
              description="Edits and publishing actions will be listed here as they happen."
            />
          )}
        </Panel>
        <Panel title="Recent publishing">
          {w.publishing.length ? (
            <div className="record-list">
              {w.publishing.slice(0, 4).map((p) => (
                <div key={p.id}>
                  <span className="soft-icon">
                    <CloudUpload size={18} />
                  </span>
                  <div>
                    <strong>{p.name}</strong>
                    <p>
                      {p.actor} · {humanDate(p.timestamp)}
                    </p>
                  </div>
                  <Status value={p.action} />
                </div>
              ))}
            </div>
          ) : (
            <Empty
              icon={<CloudUpload size={20} />}
              title="No releases yet"
              description="Publish a validated draft to create the first catalogue snapshot."
            />
          )}
        </Panel>
      </div>
      <p className="callout workspace-note">
        <ShieldCheck size={18} />
        <span>
          {w.environment === "demo" ? "This is a demo workspace, saved in this browser only. Sample enquiries are fictional, and publishing here does not change the live website." : "This secure shared workspace stores changes in the private database. Explicitly published records are available to the public website."}
        </span>
      </p>
    </>
  );
}
