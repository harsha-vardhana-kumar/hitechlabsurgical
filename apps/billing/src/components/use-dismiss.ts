"use client";
import { useEffect, useRef } from "react";
/**
 * Closes an open <details> menu on Escape (focus returns to its summary), on a
 * press outside it, and when one of its links is followed.
 */
export function useDismiss() {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    const key = (e: KeyboardEvent) => {
      const menu = ref.current;
      if (e.key !== "Escape" || !menu?.open) return;
      const returnFocus =
        menu.contains(document.activeElement) ||
        document.activeElement === document.body;
      close();
      if (returnFocus) menu.querySelector("summary")?.focus();
    };
    const press = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const focus = (e: FocusEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const follow = (e: MouseEvent) => {
      if (
        ref.current?.contains(e.target as Node) &&
        (e.target as Element).closest("a")
      )
        close();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", press);
    document.addEventListener("focusin", focus);
    document.addEventListener("click", follow);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("click", follow);
    };
  }, []);
  return ref;
}
