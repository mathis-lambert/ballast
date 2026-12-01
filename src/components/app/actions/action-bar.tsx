"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** The page card's footer, where a page's ActionBar is rendered (see MainFrame). */
export const PageFooter = createContext<HTMLElement | null>(null);

/**
 * The actions of a page (save, issue…), shown in the page card's footer: always at the bottom of
 * the card, however short or long the page, and at the bottom of the window on small screens.
 * Submit buttons keep working from there: SubmitButton names its form.
 */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  const footer = useContext(PageFooter);
  return (
    <>
      {/* Rendered on the server too: the footer shows (and keeps its room) before the bar moves in. */}
      <span data-action-bar hidden />
      {footer && createPortal(<div className={cn("flex flex-wrap items-center justify-end gap-3", className)}>{children}</div>, footer)}
    </>
  );
}

/**
 * Publishes how much of the window's bottom the footer covers as `--page-footer-h` on <html>, so
 * what floats there (toasts) sits above the actions. 0 when the page has none, or when the footer
 * isn't at the bottom of the window (a short page on a phone): nothing floats over it then.
 */
export function usePageFooterInset(footer: HTMLElement | null) {
  useEffect(() => {
    if (!footer) return;
    const root = document.documentElement;
    const update = () => {
      const box = footer.getBoundingClientRect();
      const atBottom = footer.offsetHeight > 0 && box.bottom >= window.innerHeight - 16;
      const covered = atBottom ? window.innerHeight - box.top : 0;
      root.style.setProperty("--page-footer-h", `${Math.round(covered)}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(footer);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--page-footer-h");
    };
  }, [footer]);
}
