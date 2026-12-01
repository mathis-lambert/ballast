"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { PageFooter, usePageFooterInset } from "@/components/app/actions/action-bar";
import { frameClass } from "@/components/app/layout/styles";
import { cn } from "@/lib/utils";

/**
 * The page card: the page's content, then a footer for its ActionBar. From lg the card fills the
 * shell's column and only its content scrolls, so it keeps its gap and rounded edges and the
 * footer stays at its bottom edge. Below lg the document scrolls and the footer sticks to the
 * bottom of the window.
 */
export function MainFrame({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const remember = useScrollRestoration(scroller);
  usePageFooterInset(footer);

  return (
    <main className="min-w-0 lg:py-(--shell-gap) lg:pr-(--shell-gap)">
      <div className={cn(frameClass, "group/frame @container/frame flex flex-col max-lg:rounded-none max-lg:bg-transparent max-lg:shadow-none lg:h-full lg:overflow-hidden")}>
        <div ref={scroller} onScroll={remember} className="min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain">
          <div className="page-gutter py-6 lg:py-9">
            {/* Pages lay out against their own width (container queries), which changes with the docked assistant. */}
            <div className="@container">
              <PageFooter.Provider value={footer}>{children}</PageFooter.Provider>
            </div>
          </div>
        </div>
        {/* Shown when the page has an ActionBar (from the server render on), one row of buttons high at least. */}
        <div
          ref={setFooter}
          className="page-gutter sticky bottom-0 z-20 hidden min-h-[calc(--spacing(14)+1px)] border-t bg-card py-3 group-has-[[data-action-bar]]/frame:block"
        />
      </div>
    </main>
  );
}

/** Scroll positions of views left (path and query: tabs live in the URL), for Back and Forward. */
const positions = new Map<string, number>();

/**
 * The router only restores window scroll; from lg the card is the scroller. A new view starts at
 * the top, a view returned to (Back/Forward) where it was left, an anchor where the router puts it.
 */
function useScrollRestoration(scroller: RefObject<HTMLElement | null>) {
  const view = `${usePathname()}?${useSearchParams()}`;
  const popped = useRef(false);

  useEffect(() => {
    const onPop = () => (popped.current = true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!window.location.hash) scroller.current?.scrollTo({ top: popped.current ? (positions.get(view) ?? 0) : 0 });
    popped.current = false;
  }, [view, scroller]);

  return () => {
    if (scroller.current) positions.set(view, scroller.current.scrollTop);
  };
}
