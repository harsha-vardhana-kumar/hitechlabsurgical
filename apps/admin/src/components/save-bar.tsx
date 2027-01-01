"use client";
import type { ReactNode } from "react";
import { Save } from "lucide-react";
/**
 * One save control per editor, kept in view at the bottom of the screen.
 * It occupies its own space in the page, so it never hides the last field.
 */
export function SaveBar({
  dirty,
  busy,
  label,
  savedText = "All changes saved",
  onSave,
  children,
}: {
  dirty: boolean;
  busy: boolean;
  label: string;
  savedText?: string;
  /** Omit inside a form: the button then submits it. */
  onSave?: () => void;
  /** Follow-on actions such as publishing. */
  children?: ReactNode;
}) {
  return (
    <div className="save-bar">
      <span className={dirty ? "unsaved-dot" : "muted"} role="status">
        {dirty ? "Unsaved changes" : savedText}
      </span>
      <div className="actions">
        <button
          className={`button ${children && !dirty ? "secondary" : ""}`}
          type={onSave ? "button" : "submit"}
          disabled={busy}
          onClick={onSave}
        >
          <Save size={16} />
          {label}
        </button>
        {children}
      </div>
    </div>
  );
}
