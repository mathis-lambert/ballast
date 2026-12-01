"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Put inside a nav that scrolls sideways: on narrow screens it centres the current item
 * (aria-current) when the view changes, so the active tab is visible. A re-render of the same view
 * leaves the row where the reader scrolled it. Renders nothing visible.
 */
export function CurrentIntoView() {
  const ref = useRef<HTMLSpanElement>(null);
  const view = `${usePathname()}?${useSearchParams()}`;
  useEffect(() => {
    const nav = ref.current?.parentElement;
    const item = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && item && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = item.offsetLeft - (nav.clientWidth - item.offsetWidth) / 2;
  }, [view]);
  return <span ref={ref} hidden />;
}
