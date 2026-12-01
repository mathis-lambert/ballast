import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CurrentIntoView } from "./current-into-view";
import { cn } from "@/lib/utils";

interface TabNavItem {
  href: string;
  label: ReactNode;
  active: boolean;
  count?: number;
  countTone?: "neutral" | "warn" | "bad";
}

/**
 * Underlined tabs that are links: the current view lives in the URL, so it can be shared and reloaded.
 * `bare` drops the tabs' own line, for a row that draws it under more than the tabs.
 */
export function TabNav({ label, items, className, trailing, bare }: { label: string; items: TabNavItem[]; className?: string; trailing?: ReactNode; bare?: boolean }) {
  return (
    <Scroller label={label} className={className}>
      <div className={cn("flex w-max min-w-full gap-1", !bare && "border-b")}>
        {items.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 pb-2.5 text-control transition-colors",
              t.active ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <Badge size="count" variant={t.countTone === "bad" ? "bad" : t.countTone === "warn" ? "warn" : t.active ? "primary" : "secondary"}>
                {t.count}
              </Badge>
            )}
          </Link>
        ))}
        {trailing && <div className="ml-auto flex shrink-0 items-center pb-2.5">{trailing}</div>}
      </div>
    </Scroller>
  );
}

/**
 * A nav row that scrolls sideways on narrow screens, keeping the current item in view; it clips,
 * so focus rings draw inside.
 */
function Scroller({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <nav className={cn("focus-inset overflow-x-auto [scrollbar-width:none]", className)} aria-label={label}>
      <CurrentIntoView />
      {children}
    </nav>
  );
}

/**
 * Section navigation beside a page's content (e.g. Settings): a sideways-scrolling row across the
 * page on narrow screens, a grouped column that follows the scroll from `@3xl`.
 */
export function SideNav({ label, groups }: { label: string; groups: { label: string; items: { href: string; label: string; icon: LucideIcon; active: boolean }[] }[] }) {
  return (
    <nav
      aria-label={label}
      className="bleed focus-inset flex gap-1 overflow-x-auto [scrollbar-width:none] @3xl:sticky-top @3xl:mx-0 @3xl:w-[200px] @3xl:shrink-0 @3xl:flex-col @3xl:gap-5 @3xl:overflow-visible @3xl:px-0"
    >
      <CurrentIntoView />
      {groups.map((g) => (
        <div key={g.label} className="flex shrink-0 gap-1 @3xl:flex-col @3xl:gap-0.5">
          <p className="hidden px-2.5 pb-1 text-caption font-medium text-faint @3xl:block">{g.label}</p>
          {g.items.map(({ href, label: text, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-control transition-colors",
                active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <Icon className={cn("size-4", active ? "text-foreground" : "text-faint")} strokeWidth={1.9} />
              {text}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** Rounded segmented control made of links (years, periods…). */
export function SegmentedNav({ label, items, className }: { label: string; items: { href: string; label: ReactNode; active: boolean }[]; className?: string }) {
  return (
    <nav className={cn("flex gap-1 rounded-lg bg-muted p-0.5", className)} aria-label={label}>
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn("h-7 rounded-md px-3 text-small leading-7", t.active ? "bg-card font-medium text-foreground shadow-control" : "text-muted-foreground hover:text-foreground")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Pill filters made of links. */
export function PillNav({ label, items, className }: { label: string; items: { href: string; label: ReactNode; active: boolean }[]; className?: string }) {
  return (
    <Scroller label={label} className={className}>
      <div className="flex w-max gap-1">
        {items.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn("h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-small leading-7", t.active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </Scroller>
  );
}
