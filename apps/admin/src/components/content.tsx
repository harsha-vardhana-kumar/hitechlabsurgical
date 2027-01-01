"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Eye,
  CloudUpload,
  ArrowLeft,
  ArrowRight,
  House,
  Building2,
  Microscope,
  MessageSquare,
  PanelBottom,
  FileText,
} from "lucide-react";
import type { ContentPage } from "@hitech/types/admin";
import { safeUrl } from "@hitech/validation";
import { useWorkspace, useDraft } from "./provider";
import {
  PageHeader,
  Panel,
  Field,
  Status,
  ErrorSummary,
  Modal,
  Empty,
  FoldPanel,
} from "./ui";
import { SaveBar } from "./save-bar";
import { SeoFields, SeoSummary, isSeoError } from "./seo-fields";
import { Access } from "./access";
import { lastEdited } from "../lib/display";
const pageIcons = {
  home: House,
  about: Building2,
  industries: Microscope,
  contact: MessageSquare,
  footer: PanelBottom,
};
export default function Content({ id }: { id?: string }) {
  return (
    <Access permission="content.manage">
      <ContentView id={id} />
    </Access>
  );
}
function ContentView({ id }: { id?: string }) {
  const { workspace: w } = useWorkspace();
  if (id) {
    const p = w.pages.find((p) => p.id === id);
    return p ? (
      <ContentEditor key={p.id} initial={p} />
    ) : (
      <Empty
        page
        title="Page not found"
        description="This page is not part of the website content."
      >
        <Link className="button secondary" href="/content">
          Return to pages
        </Link>
      </Empty>
    );
  }
  return (
    <>
      <PageHeader
        title="Pages & content"
        description="Focused, structured fields for the most important parts of your website."
      />
      <div className="content-grid">
        {w.pages.map((p) => {
          const Icon = pageIcons[p.id as keyof typeof pageIcons] ?? FileText;
          const current = p.revision === p.publishedRevision;
          return (
            <Link key={p.id} href={`/content/${p.id}`} className="content-card">
              <span className="soft-icon">
                <Icon size={20} />
              </span>
              <div>
                <div className="content-card-title">
                  <h2>{p.title}</h2>
                  <Status value={current ? "Published" : "Draft"} />
                </div>
                <p className="content-card-heading">{p.heading}</p>
                <p className="content-card-meta">
                  {p.path === "footer" ? "Shared on every page" : p.path} ·{" "}
                  {lastEdited(p)}
                  {!current && p.published && " · Published version retained"}
                </p>
              </div>
              <ArrowRight size={18} />
            </Link>
          );
        })}
      </div>
      <p className="page-note">
        Content editing changes text fields only. It does not rebuild the
        website layout or modify the live website.
      </p>
    </>
  );
}
function ContentEditor({ initial }: { initial: ContentPage }) {
  const { workspace: w, run, allowed, notify, busy } = useWorkspace();
  const { value: p, setValue, dirty, clean } = useDraft(initial);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const saved = w.pages.find((x) => x.id === p.id);
  const fail = (e: unknown, fallback: string) => {
    const message = e instanceof Error ? e.message : fallback;
    if (isSeoError(message)) setSeoOpen(true);
    setError(message);
  };
  const set = <K extends keyof ContentPage>(key: K, value: ContentPage[K]) =>
    setValue({ ...p, [key]: value });
  const save = async () => {
    setError("");
    try {
      await run({ type: "page.save", page: p, expectedRevision: p.revision });
      clean({ ...p, revision: p.revision + 1 });
      notify("Content draft saved. Live website unchanged.");
    } catch (e) {
      fail(e, "Save failed.");
    }
  };
  const publish = async () => {
    setError("");
    try {
      await run({
        type: "page.publish",
        id: p.id,
        expectedRevision: p.revision,
      });
      notify("Content published to the demo snapshot.");
    } catch (e) {
      fail(e, "Publish failed.");
    }
  };
  return (
    <>
      <Link className="back-link" href="/content">
        <ArrowLeft size={16} />
        All content
      </Link>
      <PageHeader
        title={p.title}
        description="Structured, plain-text content. Your website design stays intact."
        actions={
          <button
            type="button"
            className="button secondary"
            onClick={() => setPreview(true)}
          >
            <Eye size={16} />
            Preview
          </button>
        }
      />
      <ErrorSummary message={error} />
      <div className="editor-grid">
        <div>
          <Panel title="Page content">
            <div className="form-grid">
              <Field label="Page title *" wide>
                <input
                  value={p.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </Field>
              <Field label={p.id === "home" ? "Hero heading" : "Heading"} wide>
                <input
                  value={p.heading}
                  maxLength={200}
                  onChange={(e) => set("heading", e.target.value)}
                />
              </Field>
              <Field
                label={p.id === "home" ? "Hero description" : "Description"}
                wide
              >
                <textarea
                  value={p.description}
                  maxLength={1200}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
              <Field
                label="Supporting content"
                hint="Plain text. Paragraphs are preserved; HTML is not allowed."
                wide
              >
                <textarea
                  className="long-text"
                  value={p.body}
                  maxLength={15000}
                  onChange={(e) => set("body", e.target.value)}
                />
              </Field>
              <Field label="CTA label">
                <input
                  value={p.ctaLabel}
                  maxLength={80}
                  onChange={(e) => set("ctaLabel", e.target.value)}
                />
              </Field>
              <Field label="CTA link">
                <input
                  value={p.ctaLink}
                  placeholder="/products"
                  onChange={(e) => set("ctaLink", e.target.value)}
                />
              </Field>
            </div>
          </Panel>
          {p.id === "home" && (
            <Panel title="Homepage selections">
              <fieldset className="choice-list">
                <legend>
                  Featured categories
                  <small>{p.featuredCategoryIds.length} selected</small>
                </legend>
                <div>
                  {w.categories.map((c) => {
                    const checked = p.featuredCategoryIds.includes(c.id);
                    return (
                      <label className="check" key={c.id}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            set(
                              "featuredCategoryIds",
                              // Stored in category-list order, as before.
                              w.categories
                                .filter((x) =>
                                  x.id === c.id
                                    ? !checked
                                    : p.featuredCategoryIds.includes(x.id),
                                )
                                .map((x) => x.id),
                            )
                          }
                        />
                        {c.name}
                        {!c.published?.active && <small>Not published</small>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {allowed("settings.manage") && (
                <p className="panel-note">
                  Homepage products are chosen separately.{" "}
                  <Link href="/featured" className="text-link">
                    Manage featured products <ArrowRight size={16} />
                  </Link>
                </p>
              )}
              <p className="section-label">Procurement call to action</p>
              <div className="form-grid">
                <Field label="Procurement CTA heading" wide>
                  <input
                    value={p.procurementHeading}
                    onChange={(e) => set("procurementHeading", e.target.value)}
                  />
                </Field>
                <Field label="Procurement CTA description" wide>
                  <textarea
                    value={p.procurementDescription}
                    onChange={(e) =>
                      set("procurementDescription", e.target.value)
                    }
                  />
                </Field>
              </div>
            </Panel>
          )}
          <FoldPanel
            title="Search & social metadata"
            summary={<SeoSummary value={p.seo} />}
            open={seoOpen}
            onToggle={setSeoOpen}
          >
            <SeoFields
              value={p.seo}
              onChange={(s) => set("seo", s)}
              path={p.path === "footer" ? "/" : p.path}
            />
          </FoldPanel>
        </div>
        <aside aria-label="Publishing status">
          <Panel title="Publishing">
            <p className="small-text muted">
              This is an independent admin preview. Publishing updates the local
              demo snapshot, not the live site.
            </p>
            <div className="editor-status">
              <Status value={saved?.published ? "Published" : "Draft"} />
              {saved && <span>{lastEdited(saved)}</span>}
            </div>
          </Panel>
        </aside>
      </div>
      <SaveBar
        dirty={dirty}
        busy={busy}
        label="Save draft"
        onSave={() => void save()}
      >
        {allowed("products.publish") && (
          <button
            type="button"
            className={`button ${dirty ? "secondary" : ""}`}
            disabled={busy || dirty}
            onClick={() => void publish()}
          >
            <CloudUpload size={16} />
            Publish
          </button>
        )}
      </SaveBar>
      {preview && (
        <Modal
          title={`${p.title} preview`}
          onClose={() => setPreview(false)}
          wide
        >
          <p className="callout">
            Content preview only. The production website layout is unchanged.
          </p>
          <div className="page-preview">
            <span className="eyebrow">{w.settings.business.tradeName}</span>
            <h2>{p.heading}</h2>
            <p>{p.description}</p>
            {p.ctaLabel && (
              <span className="button preview-cta">
                {p.ctaLabel} <ArrowRight size={16} />
              </span>
            )}
            {p.ctaLabel && safeUrl(p.ctaLink, true) && (
              <small>Links to {p.ctaLink}</small>
            )}
            {p.body && <div className="preserve-lines">{p.body}</div>}
            {p.id === "home" && (
              <>
                <h3>Featured categories</h3>
                {!p.featuredCategoryIds.length && <p>None selected.</p>}
                <div className="preview-tags">
                  {p.featuredCategoryIds.map((id) => (
                    <span key={id}>
                      {w.categories.find((c) => c.id === id)?.name}
                    </span>
                  ))}
                </div>
                <h3>{p.procurementHeading}</h3>
                <p>{p.procurementDescription}</p>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
