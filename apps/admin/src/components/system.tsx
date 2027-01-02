"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CloudUpload,
  CheckCircle2,
  Download,
  History,
} from "lucide-react";
import type { Permission } from "@hitech/types/admin";
import { humanDate } from "@hitech/utils";
import { useWorkspace } from "./provider";
import {
  PageHeader,
  Panel,
  DataTable,
  Status,
  ErrorSummary,
  Empty,
} from "./ui";
import { publishedSite } from "../domain/projections";
import { Access } from "./access";
import { routePermission } from "../lib/navigation";
import {
  describeActivity,
  describeDetails,
  groupPending,
  type PendingRecord,
} from "../lib/display";
export default function System({
  section,
}: {
  section: "activity" | "publishing";
}) {
  return (
    <Access permission="activity.view">
      {section === "activity" ? <Activity /> : <Publishing />}
    </Access>
  );
}
function Activity() {
  const { workspace: w } = useWorkspace();
  const [filter, setFilter] = useState("");
  return (
    <>
      <PageHeader
        title="Activity log"
        description="An audit trail of changes: who changed what, and when."
      />
      <Panel>
        <DataTable
          initialSort="time"
          initialDescending
          rows={w.activity.filter((a) => !filter || a.entity === filter)}
          total={w.activity.length}
          noun="activity entries"
          emptyTitle="Nothing recorded yet"
          emptyDescription="Saving, publishing and uploading are recorded here automatically."
          onClearFilters={() => setFilter("")}
          search={(a) =>
            `${describeActivity(w, a)} ${describeDetails(a.metadata)} ${a.actor} ${a.action} ${a.entity} ${a.entityId}`
          }
          toolbar={
            <select
              aria-label="Activity entity filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All record types</option>
              {[...new Set(w.activity.map((a) => a.entity))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          }
          columns={[
            {
              key: "action",
              title: "Activity",
              primary: true,
              value: (a) => describeActivity(w, a),
              render: (a) => (
                <div className="record-name">
                  <strong>{describeActivity(w, a)}</strong>
                  {a.entityId !== "settings" && (
                    <small>Reference {a.entityId}</small>
                  )}
                </div>
              ),
            },
            { key: "actor", title: "By", value: (a) => a.actor },
            {
              key: "time",
              title: "When",
              value: (a) => a.timestamp,
              render: (a) => (
                <div className="record-name">
                  <span>{humanDate(a.timestamp)}</span>
                  <small>
                    {new Date(a.timestamp).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    IST
                  </small>
                </div>
              ),
            },
            { key: "entity", title: "Record type", value: (a) => a.entity },
            {
              key: "metadata",
              title: "Details",
              value: (a) => describeDetails(a.metadata),
              render: (a) => describeDetails(a.metadata) || "No further details",
            },
          ]}
        />
      </Panel>
      <p className="page-note">
        {w.environment === "demo" ? "Demo logs are stored locally and are not tamper-proof." : "Activity is recorded in the private database with the verified operator identity."}
      </p>
    </>
  );
}
const publicLabels: Record<string, string> = {
  tradeName: "Trade name",
  website: "Website",
  addressLine1: "Address line 1",
  addressLine2: "Address line 2",
  city: "City",
  district: "District",
  pincode: "Pincode",
  phone1: "Phone 1",
  phone2: "Phone 2",
  email: "Email",
  whatsapp: "WhatsApp",
};
function Publishing() {
  const { workspace: w, run, allowed, notify, busy } = useWorkspace();
  const [error, setError] = useState("");
  const [download, setDownload] = useState("");
  const groups = groupPending(w);
  const pending = groups.reduce((sum, g) => sum + g.rows.length, 0);
  const snapshot = publishedSite(w);
  const published: Record<string, number> = {
    Settings: snapshot.settings ? 1 : 0,
    Category: snapshot.categories.length,
    Content: snapshot.pages.length,
    Product: snapshot.products.length,
  };
  // The same permissions the publish commands check.
  const mayPublish = (type: string) =>
    allowed(
      (type === "Settings"
        ? "settings.manage"
        : "products.publish") satisfies Permission,
    );
  const publish = async (type: string, id: string) => {
    setError("");
    try {
      if (type === "Product") {
        const p = w.products.find((p) => p.id === id)!;
        await run({
          type: "product.action",
          id,
          action: "publish",
          expectedRevision: p.revision,
        });
      } else if (type === "Category") {
        const c = w.categories.find((c) => c.id === id)!;
        await run({
          type: "category.publish",
          id,
          expectedRevision: c.revision,
        });
      } else if (type === "Content") {
        const p = w.pages.find((p) => p.id === id)!;
        await run({ type: "page.publish", id, expectedRevision: p.revision });
      } else
        await run({
          type: "settings.publish",
          expectedRevision: w.settings.revision,
        });
      notify(w.environment === "demo" ? "Published to the local catalogue snapshot." : "Published to the website content service.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    }
  };
  const prepare = () => {
    if (download) URL.revokeObjectURL(download);
    setDownload(
      URL.createObjectURL(
        new Blob([JSON.stringify(snapshot, null, 2)], {
          type: "application/json",
        }),
      ),
    );
  };
  return (
    <>
      <PageHeader
        title="Publishing status"
        description="A deliberate step between editing content and making it available to your website."
        actions={
          <button className="button secondary" onClick={prepare}>
            <Download size={16} />
            Prepare public snapshot
          </button>
        }
      />
      <div className="callout">
        <CloudUpload size={18} />
        <div>
          <strong>{w.environment === "demo" ? "Demo publishing" : "Website publishing"}</strong>
          <p>
            Only validated, explicitly published content appears in this
            snapshot. Existing published versions survive draft edits.
          </p>
        </div>
        <Status value={w.environment === "demo" ? "Demo" : "Published"} />
      </div>
      <ErrorSummary message={error} />
      {download && (
        <div className="selection-bar">
          <span>
            Public-safe JSON prepared.
          </span>
          <a
            className="button small"
            href={download}
            download={w.environment === "demo" ? "hitech-demo-public-snapshot.json" : "hitech-public-snapshot.json"}
          >
            Save JSON
          </a>
        </div>
      )}
      <div className="publishing-summary">
        {groups.map((g) => (
          <div className="metric" key={g.type}>
            <span className="metric-top">{g.title}</span>
            <strong>{g.rows.length}</strong>
            <p>
              unpublished · {published[g.type]} in the snapshot
            </p>
          </div>
        ))}
      </div>
      {pending === 0 && (
        <Panel>
          <Empty
            title="Everything is published"
            description="Drafts and the published snapshot match."
            icon={<CheckCircle2 size={20} />}
          />
        </Panel>
      )}
      {groups
        .filter((g) => g.rows.length)
        .map((g) => (
          <Panel
            key={g.type}
            className="publish-group"
            title={g.title}
            description={g.hint}
            action={
              <span className="count-pill">{g.rows.length} unpublished</span>
            }
          >
            <DataTable<PendingRecord>
              rows={g.rows}
              simple={g.rows.length <= 10}
              noun={g.title.toLowerCase()}
              search={(r) => r.name}
              columns={[
                {
                  key: "name",
                  title: "Record",
                  primary: true,
                  value: (r) => r.name,
                  render: (r) =>
                    allowed(routePermission(r.href)) ? (
                      <Link className="record-name" href={r.href}>
                        <strong>{r.name}</strong>
                        <small className="text-link">
                          Review draft <ArrowRight size={16} />
                        </small>
                      </Link>
                    ) : (
                      <div className="record-name">
                        <strong>{r.name}</strong>
                      </div>
                    ),
                },
                {
                  key: "status",
                  title: "Status",
                  value: (r) => (r.flagged ? "Needs verification" : "Draft"),
                  render: (r) => (
                    <Status value={r.flagged ? "Needs verification" : "Draft"} />
                  ),
                },
                {
                  key: "publish",
                  title: "Action",
                  sortable: false,
                  value: (r) => r.id,
                  render: (r) =>
                    mayPublish(r.type) ? (
                      <button
                        type="button"
                        className="button small secondary"
                        disabled={busy}
                        onClick={() => void publish(r.type, r.id)}
                      >
                        <CloudUpload size={16} />
                        Publish<span className="sr-only"> {r.name}</span>
                      </button>
                    ) : (
                      <span className="muted small-text">
                        Publisher permission required
                      </span>
                    ),
                },
              ]}
            />
          </Panel>
        ))}
      {snapshot.settings && (
        <Panel title="Published public business configuration">
          <dl className="detail-list">
            {Object.entries(snapshot.settings.business).map(([k, v]) => (
              <div key={k}>
                <dt>{publicLabels[k] ?? k}</dt>
                <dd>{v || "Not provided"}</dd>
              </div>
            ))}
          </dl>
          <p className="panel-note">
            Legal name, GSTIN, PAN, internal notes and billing records are
            excluded by an explicit projection.
          </p>
        </Panel>
      )}
      <Panel title="Publishing history">
        {w.publishing.length ? (
          <DataTable
            initialSort="time"
            initialDescending
            rows={w.publishing}
            noun="events"
            search={(r) => `${r.name} ${r.action} ${r.actor}`}
            columns={[
              {
                key: "name",
                title: "Record",
                primary: true,
                value: (r) => r.name,
              },
              {
                key: "action",
                title: "Action",
                value: (r) => r.action,
                render: (r) => <Status value={r.action} />,
              },
              { key: "actor", title: "Actor", value: (r) => r.actor },
              {
                key: "time",
                title: "Date",
                value: (r) => r.timestamp,
                render: (r) => humanDate(r.timestamp),
              },
            ]}
          />
        ) : (
          <Empty
            title="No publishing activity yet"
            description="A publish, unpublish or archive action will be recorded here."
            icon={<History size={20} />}
          />
        )}
      </Panel>
    </>
  );
}
