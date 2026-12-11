import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Hint } from "./hint";

/**
 * A titled group of properties, the way a side panel lists facts: no box, a quiet title, an
 * optional action on the right.
 */
export function Properties({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-1", className)}>
      {(title || action) && (
        <div className="mb-1 flex min-h-7 items-center justify-between gap-2">
          {title && <h2 className="text-small font-medium text-muted-foreground">{title}</h2>}
          {action}
        </div>
      )}
      <dl className="flex flex-col">{children}</dl>
    </section>
  );
}

/**
 * One fact on one line: an icon says what it is (its label shows on hover and to screen readers),
 * the value says the rest, and any detail waits in `hint`.
 */
export function Property({ icon: Icon, label, hint, tone, children }: { icon: LucideIcon; label: string; hint?: ReactNode; tone?: "bad" | "warn" | "ok" | "muted"; children: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-2.5 text-control">
      <dt className="shrink-0">
        <Hint hint={label} side="left" focusable={false} className="flex">
          <Icon className="size-4 text-faint" aria-hidden />
        </Hint>
        <span className="sr-only">{label}</span>
      </dt>
      <dd className={cn("min-w-0 truncate", tone === "bad" ? "text-bad" : tone === "warn" ? "text-warn" : tone === "ok" ? "text-ok" : tone === "muted" ? "text-muted-foreground" : "text-foreground")}>
        <Hint hint={hint} className="block truncate">
          {children}
        </Hint>
      </dd>
    </div>
  );
}
