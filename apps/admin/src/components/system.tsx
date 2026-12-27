"use client";
import Link from "next/link";
import { useState } from "react";
import { CloudUpload, CheckCircle2, Download, History } from "lucide-react";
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
import { unpublished, publishedSite } from "../domain/projections";
import { Access } from "./access";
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
          search={(a) =>
            `${a.actor} ${a.action} ${a.entity} ${a.entityId} ${JSON.stringify(a.metadata)}`
          }
          toolbar={
            <select
              aria-label="Activity entity filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All entities</option>
              {[...new Set(w.activity.map((a) => a.entity))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          }
          columns={[
            {
              key: "time",
              title: "Timestamp",
              primary: true,
              value: (a) => a.timestamp,
              render: (a) => (
                <div className="record-name">
                  <strong>{humanDate(a.timestamp)}</strong>
                  <small>
                    {new Date(a.timestamp).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    IST
                  </small>
                </div>
              ),
            },
            { key: "actor", title: "Actor", value: (a) => a.actor },
            { key: "action", title: "Action", value: (a) => a.action },
            {
              key: "entity",
              title: "Entity",
              value: (a) => a.entity,
              render: (a) => (
                <div className="record-name">
                  <strong>{a.entity}</strong>
                  <small>{a.entityId}</small>
                </div>
              ),
            },
            {
              key: "metadata",
              title: "Metadata",
              value: (a) => JSON.stringify(a.metadata),
              render: (a) => (
                <span className="small-text">
                  {Object.entries(a.metadata)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(" · ") || "—"}
                </span>
              ),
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
function Publishing() {
  const { workspace: w, run, allowed, notify, busy } = useWorkspace();
  const [error, setError] = useState("");
  const [download, setDownload] = useState("");
  const pending = unpublished(w);
  const snapshot = publishedSite(w);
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
      <div className="workspace-banner">
        <div className="banner-icon">
          <CloudUpload size={24} />
        </div>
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
            className="button small secondary"
            href={download}
            download={w.environment === "demo" ? "hitech-demo-public-snapshot.json" : "hitech-public-snapshot.json"}
          >
            Save JSON
          </a>
        </div>
      )}
      <div className="publishing-summary">
        <Panel>
          <CheckCircle2 size={22} />
          <strong>{snapshot.products.length}</strong>
          <span>Published products</span>
        </Panel>
        <Panel>
          <CloudUpload size={22} />
          <strong>{pending.length}</strong>
          <span>Pending records</span>
        </Panel>
        <Panel>
          <History size={22} />
          <strong>{w.publishing.length}</strong>
          <span>Publishing events</span>
        </Panel>
      </div>
      <Panel title="Unpublished changes">
        <DataTable
          rows={pending}
          search={(r) => `${r.name} ${r.type}`}
          columns={[
            {
              key: "name",
              title: "Record",
              primary: true,
              value: (r) => r.name,
              render: (r) => (
                <Link className="record-name" href={r.href}>
                  <strong>{r.name}</strong>
                  <small>Review draft →</small>
                </Link>
              ),
            },
            { key: "type", title: "Type", value: (r) => r.type },
            {
              key: "status",
              title: "Status",
              value: () => "Draft",
              render: () => <Status value="Draft" />,
            },
            {
              key: "publish",
              title: "Action",
              value: (r) => r.id,
              render: (r) =>
                (
                  r.type === "Settings"
                    ? allowed("settings.manage")
                    : allowed("products.publish")
                ) ? (
                  <button
                    className="button small secondary"
                    disabled={busy}
                    onClick={() => void publish(r.type, r.id)}
                  >
                    <CloudUpload size={14} />
                    Publish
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
      {snapshot.settings && (
        <Panel title="Published public business configuration">
          <dl className="detail-list">
            {Object.entries(snapshot.settings.business).map(([k, v]) => (
              <div key={k}>
                <dt>{k.replace(/([A-Z])/g, " $1")}</dt>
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
                title: "Published at",
                value: (r) => r.timestamp,
                render: (r) => humanDate(r.timestamp),
              },
            ]}
          />
        ) : (
          <Empty
            title="No publishing activity yet"
            description="A publish, unpublish or archive action will be recorded here."
          />
        )}
      </Panel>
    </>
  );
}
