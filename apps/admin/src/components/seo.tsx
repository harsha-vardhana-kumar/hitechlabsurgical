"use client";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Seo as SeoType } from "@hitech/types/admin";
import { useWorkspace } from "./provider";
import {
  PageHeader,
  Panel,
  DataTable,
  Status,
  Modal,
  ErrorSummary,
} from "./ui";
import { SeoFields } from "./seo-fields";
import { Access } from "./access";
type Row = {
  id: string;
  name: string;
  path: string;
  seo: SeoType;
  revision: number;
};
export default function Seo({ kind }: { kind: "product" | "page" }) {
  return (
    <Access permission="seo.manage">
      <SeoManager kind={kind} key={kind} />
    </Access>
  );
}
function SeoManager({ kind }: { kind: "product" | "page" }) {
  const { workspace: w } = useWorkspace();
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<Row>();
  const rows: Row[] =
    kind === "product"
      ? w.products.map((p) => ({
          id: p.id,
          name: p.name,
          path: `/products/${p.slug}`,
          seo: p.seo,
          revision: p.revision,
        }))
      : w.pages.map((p) => ({
          id: p.id,
          name: p.title,
          path: p.path,
          seo: p.seo,
          revision: p.revision,
        }));
  const views = [
    { id: "all", label: "All metadata", rows },
    {
      id: "description",
      label: "Missing description",
      rows: rows.filter((r) => !r.seo.description),
    },
    {
      id: "title",
      label: "Missing title",
      rows: rows.filter((r) => !r.seo.title),
    },
  ];
  const noun = kind === "product" ? "products" : "pages";
  return (
    <>
      <PageHeader
        title={kind === "product" ? "Product SEO" : "Page metadata"}
        description="Make each page easy to understand in search results and social previews."
      />
      <div className="tabs" role="group" aria-label="Filter by completeness">
        {views.map((v) => (
          <button
            type="button"
            key={v.id}
            aria-pressed={filter === v.id}
            className={filter === v.id ? "active" : ""}
            onClick={() => setFilter(v.id)}
          >
            {v.label}
            <span
              className={v.id !== "all" && v.rows.length ? "needs-work" : ""}
            >
              {v.rows.length}
            </span>
          </button>
        ))}
      </div>
      <Panel>
        <DataTable
          rows={views.find((v) => v.id === filter)!.rows}
          total={rows.length}
          noun={noun}
          onClearFilters={() => setFilter("all")}
          search={(r) =>
            `${r.name} ${r.path} ${r.seo.title} ${r.seo.description}`
          }
          columns={[
            {
              key: "name",
              title: kind === "product" ? "Product" : "Page",
              primary: true,
              value: (r) => r.name,
              render: (r) => (
                <div className="record-name">
                  <strong>{r.name}</strong>
                  <small>{r.path}</small>
                </div>
              ),
            },
            {
              key: "title",
              title: "Meta title",
              value: (r) => r.seo.title,
              render: (r) =>
                r.seo.title || <Status value="Missing title" />,
            },
            {
              key: "description",
              title: "Description",
              value: (r) => r.seo.description.length,
              render: (r) =>
                r.seo.description ? (
                  `${r.seo.description.length} characters`
                ) : (
                  <Status value="Missing description" />
                ),
            },
            {
              key: "robots",
              title: "Indexing",
              value: (r) => (r.seo.index ? "Index" : "No index"),
              render: (r) => (
                <Status value={r.seo.index ? "Index" : "No index"} />
              ),
            },
            {
              key: "edit",
              title: "Actions",
              sortable: false,
              value: (r) => r.id,
              render: (r) => (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setEditing(r)}
                >
                  Edit metadata
                  <span className="sr-only"> for {r.name}</span>
                  <ArrowRight size={16} />
                </button>
              ),
            },
          ]}
        />
      </Panel>
      <p className="page-note">
        Title guidance: 30–60 characters. Description guidance: 120–160
        characters. These are editorial suggestions, not a reason to stuff
        keywords.
      </p>
      {editing && (
        <SeoEditor
          kind={kind}
          initial={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
function SeoEditor({
  initial,
  kind,
  onClose,
}: {
  initial: Row;
  kind: "product" | "page";
  onClose: () => void;
}) {
  const { run, notify, confirm, busy } = useWorkspace();
  const [seo, setSeo] = useState(initial.seo);
  const [error, setError] = useState("");
  const close = async () => {
    if (
      JSON.stringify(seo) !== JSON.stringify(initial.seo) &&
      !(await confirm({
        title: "Discard metadata edits?",
        message: "Your unsaved SEO changes will be discarded.",
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing",
        tone: "danger",
      }))
    )
      return;
    onClose();
  };
  const save = async () => {
    try {
      await run({
        type: "seo.save",
        entity: kind,
        id: initial.id,
        seo,
        expectedRevision: initial.revision,
      });
      notify(
        "SEO draft saved. Publish the page or product to update published metadata.",
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    }
  };
  return (
    <Modal title={`SEO · ${initial.name}`} onClose={() => void close()} wide>
      <ErrorSummary message={error} />
      <SeoFields
        value={seo}
        onChange={setSeo}
        path={initial.path === "footer" ? "/" : initial.path}
      />
      <div className="dialog-actions">
        <button className="button secondary" onClick={() => void close()}>
          Cancel
        </button>
        <button className="button" disabled={busy} onClick={() => void save()}>
          Save SEO draft
        </button>
      </div>
    </Modal>
  );
}
