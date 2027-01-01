"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useId, useState, type ReactNode } from "react";
import { Check, ImagePlus, Images, Search, Trash2 } from "lucide-react";
import type { MediaAsset } from "@hitech/types/admin";
import { useWorkspace } from "./provider";
import { Empty, Modal } from "./ui";
import { MediaImage } from "./media-image";

/* Both pickers hand back the same media ids the previous select boxes stored. */

interface Shared {
  /** Field name, also used to name the buttons and the dialog. */
  label: string;
  hint?: ReactNode;
  /** Which library entries can be chosen. */
  types?: MediaAsset["type"][];
}
export function MediaPicker({
  label,
  hint,
  types = ["image"],
  value,
  onChange,
  emptyText = "No image selected",
  clearable = true,
}: Shared & {
  value: string;
  onChange: (id: string) => void;
  emptyText?: string;
  clearable?: boolean;
}) {
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const name = useId();
  const asset = workspace.media.find((m) => m.id === value);
  return (
    <div className="media-field" role="group" aria-labelledby={name}>
      <span className="field-label" id={name}>
        {label}
      </span>
      <div className="media-field-body">
        <div className={`media-field-preview ${asset?.type === "logo" ? "brand-image" : ""}`}>
          <MediaImage id={value} />
        </div>
        <div className="media-field-text">
          <strong>{asset?.fileName || emptyText}</strong>
          {asset && (
            <p>{asset.alt || "No alt text. Add it in the media library."}</p>
          )}
          <div className="actions">
            <button
              type="button"
              className="button secondary"
              onClick={() => setOpen(true)}
            >
              <ImagePlus size={16} />
              {value ? "Change image" : "Choose image"}
              <span className="sr-only"> for {label}</span>
            </button>
            {clearable && value && (
              <button
                type="button"
                className="button quiet"
                onClick={() => onChange("")}
              >
                <Trash2 size={16} />
                Remove<span className="sr-only"> {label}</span>
              </button>
            )}
          </div>
        </div>
      </div>
      {hint && <small>{hint}</small>}
      {open && (
        <PickerDialog
          label={label}
          types={types}
          selected={value ? [value] : []}
          onClose={() => setOpen(false)}
          onApply={([id = ""]) => {
            onChange(id);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
export function MultiMediaPicker({
  label,
  hint,
  types = ["image"],
  value,
  onChange,
  max,
  exclude,
}: Shared & {
  value: string[];
  onChange: (ids: string[]) => void;
  max: number;
  /** An id already used elsewhere in the same record. */
  exclude?: string;
}) {
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const name = useId();
  return (
    <div className="media-field" role="group" aria-labelledby={name}>
      <span className="field-label" id={name}>
        {label}
      </span>
      {value.length > 0 && (
        <ul className="media-strip">
          {value.map((id) => {
            const fileName =
              workspace.media.find((m) => m.id === id)?.fileName || id;
            return (
              <li key={id}>
                <MediaImage id={id} />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${fileName}`}
                  onClick={() => onChange(value.filter((x) => x !== id))}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="actions">
        <button
          type="button"
          className="button secondary"
          onClick={() => setOpen(true)}
        >
          <Images size={16} />
          {value.length ? "Change selection" : "Choose images"}
          <span className="sr-only"> for {label}</span>
        </button>
        <span className="muted small-text">
          {value.length} of {max} selected
        </span>
      </div>
      {hint && <small>{hint}</small>}
      {open && (
        <PickerDialog
          label={label}
          types={types}
          selected={value}
          max={max}
          exclude={exclude}
          onClose={() => setOpen(false)}
          onApply={(ids) => {
            onChange(ids);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
function PickerDialog({
  label,
  types,
  selected,
  max,
  exclude,
  onApply,
  onClose,
}: {
  label: string;
  types: MediaAsset["type"][];
  selected: string[];
  /** Present when several images can be chosen. */
  max?: number;
  exclude?: string;
  onApply: (ids: string[]) => void;
  onClose: () => void;
}) {
  const { workspace } = useWorkspace();
  const multiple = max !== undefined;
  const choices = workspace.media.filter(
    (m) => types.includes(m.type) && m.id !== exclude,
  );
  const [ids, setIds] = useState(selected);
  const [viewing, setViewing] = useState(selected[0] ?? "");
  const [query, setQuery] = useState("");
  const group = useId();
  const rows = choices.filter((m) =>
    `${m.fileName} ${m.alt} ${m.caption}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const shown = choices.find((m) => m.id === viewing);
  const full = multiple && ids.length >= max;
  // Rendered outside the editor's form, so Enter in the search box cannot submit it.
  return createPortal(
    <Modal title={`Choose: ${label}`} onClose={onClose} wide>
      {choices.length ? (
        <>
          <div className="picker-toolbar">
            <label className="search-field">
              <Search size={18} />
              <input
                type="search"
                aria-label="Search the media library"
                placeholder="Search by file name or alt text…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <span className="muted small-text" role="status">
              {multiple
                ? `${ids.length} of ${max} selected`
                : `${rows.length} available`}
            </span>
          </div>
          <div className="picker-layout">
            <fieldset className="picker-grid">
              <legend className="sr-only">
                {multiple ? `Select up to ${max} images` : "Select one image"}
              </legend>
              {rows.map((m) => {
                const checked = ids.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`picker-card ${checked ? "is-selected" : ""}`}
                  >
                    <input
                      type={multiple ? "checkbox" : "radio"}
                      name={group}
                      aria-label={m.fileName}
                      checked={checked}
                      disabled={full && !checked}
                      onFocus={() => setViewing(m.id)}
                      onChange={() => {
                        setViewing(m.id);
                        setIds(
                          !multiple
                            ? [m.id]
                            : checked
                              ? ids.filter((id) => id !== m.id)
                              : [...ids, m.id],
                        );
                      }}
                    />
                    <span
                      className={`picker-thumb ${m.type === "logo" ? "brand-image" : ""}`}
                    >
                      <MediaImage id={m.id} />
                      {checked && (
                        <span className="picker-check">
                          <Check size={16} />
                        </span>
                      )}
                    </span>
                    <span className="picker-name">{m.fileName}</span>
                  </label>
                );
              })}
              {!rows.length && (
                <Empty
                  title="No matching images"
                  description="Try part of the file name or alt text."
                />
              )}
            </fieldset>
            <div className="picker-preview" aria-live="polite">
              {shown ? (
                <>
                  <div className="media-detail-image">
                    <MediaImage id={shown.id} />
                  </div>
                  <strong>{shown.fileName}</strong>
                  <p>{shown.alt || "No alt text yet."}</p>
                  <p>
                    {shown.width} × {shown.height} px
                  </p>
                </>
              ) : (
                <p>Select an image to see it larger here.</p>
              )}
            </div>
          </div>
        </>
      ) : (
        <Empty
          title="No images in the library"
          description="Upload an approved image in the media library first."
        >
          <Link className="button secondary" href="/media" onClick={onClose}>
            Open media library
          </Link>
        </Empty>
      )}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="button"
          disabled={!multiple && !ids.length}
          onClick={() =>
            // Library order, as the previous multi-select stored it.
            onApply(
              multiple
                ? workspace.media.filter((m) => ids.includes(m.id)).map((m) => m.id)
                : ids,
            )
          }
        >
          {multiple ? `Use ${ids.length} selected` : "Use this image"}
        </button>
      </div>
    </Modal>,
    document.body,
  );
}
