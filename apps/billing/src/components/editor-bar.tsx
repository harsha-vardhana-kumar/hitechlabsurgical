"use client";
import type { ReactNode } from "react";
/**
 * Keeps the running total and the save action in reach on long documents. It is
 * the last thing in the form, so at the end of the page it covers nothing, and
 * globals.css reserves its height when a focused field scrolls into view.
 */
export function EditorBar({
  items,
  total,
  state,
  children,
}: {
  items: number;
  /** Already formatted. "—" while a line is incomplete. */
  total: string;
  state: string;
  children: ReactNode;
}) {
  return (
    <div className="editor-bar">
      <div className="editor-bar-total">
        <span>
          Grand total, {items} {items === 1 ? "item" : "items"}
        </span>
        <strong>{total}</strong>
      </div>
      <span className="editor-bar-state">{state}</span>
      <div className="actions">{children}</div>
    </div>
  );
}
