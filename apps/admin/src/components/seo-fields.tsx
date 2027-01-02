"use client";
import type { Seo } from "@hitech/types/admin";
import { Field } from "./ui";
import { useWorkspace } from "./provider";
import { MediaPicker } from "./media-picker";
/** True when a validation message concerns a field inside SeoFields. */
export const isSeoError = (message: string) =>
  /SEO|meta title|meta description|canonical|open graph|robots|keyword/i.test(
    message,
  );
export function SeoSummary({ value }: { value: Seo }) {
  const missing = [
    !value.title && "title",
    !value.description && "description",
  ].filter(Boolean);
  return missing.length ? (
    <span className="status status-warning">Missing {missing.join(" and ")}</span>
  ) : (
    <span className="status status-active">Title and description set</span>
  );
}
export function SeoFields({
  value,
  onChange,
  path = "/…",
}: {
  value: Seo;
  onChange: (s: Seo) => void;
  /** Public address shown in the preview when no canonical URL is set. */
  path?: string;
}) {
  const { workspace } = useWorkspace();
  const site = workspace.settings.site.websiteUrl;
  const set = (k: keyof Seo, v: string | boolean) =>
    onChange({ ...value, [k]: v });
  return (
    <>
      <div className="form-grid">
        <Field
          label="Meta title"
          hint={`${value.title.length} characters · Aim for 30–60.`}
          wide
        >
          <input
            value={value.title}
            maxLength={120}
            onChange={(e) => set("title", e.target.value)}
          />
        </Field>
        <Field
          label="Meta description"
          hint={`${value.description.length} characters · Aim for 120–160.`}
          wide
        >
          <textarea
            value={value.description}
            maxLength={320}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
      </div>
      <div className="seo-preview">
        <p className="section-label">Search preview · illustrative</p>
        <small>{value.canonical || `${site}${path}`}</small>
        <strong>{value.title || "Add a page title"}</strong>
        <p>{value.description || "Add a clear description of this page."}</p>
      </div>
      <p className="section-label">Social sharing</p>
      <div className="form-grid">
        <Field label="Open Graph title" wide>
          <input
            value={value.ogTitle}
            maxLength={120}
            onChange={(e) => set("ogTitle", e.target.value)}
          />
        </Field>
        <Field label="Open Graph description" wide>
          <textarea
            value={value.ogDescription}
            maxLength={320}
            onChange={(e) => set("ogDescription", e.target.value)}
          />
        </Field>
        <div className="wide">
          <MediaPicker
            label="Open Graph image"
            types={["image", "logo"]}
            value={value.ogImageId}
            onChange={(id) => set("ogImageId", id)}
            emptyText="Using the default image"
          />
        </div>
      </div>
      <p className="section-label">Search engine rules</p>
      <div className="form-grid">
        <Field
          label="Canonical URL"
          hint="Absolute HTTPS URL. Leave blank to use the page URL."
          wide
        >
          <input
            type="url"
            value={value.canonical}
            placeholder={`${site}${path}`}
            onChange={(e) => set("canonical", e.target.value)}
          />
        </Field>
        <label className="check">
          <input
            type="checkbox"
            checked={value.index}
            onChange={(e) => set("index", e.target.checked)}
          />
          Allow search indexing
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={value.follow}
            onChange={(e) => set("follow", e.target.checked)}
          />
          Allow following links
        </label>
      </div>
    </>
  );
}
