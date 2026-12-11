import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Hint } from "./hint";

/** Key figures in a row of cells. */
export function StatGrid({ children, columns = 4 }: { children: ReactNode; columns?: 3 | 4 }) {
  return <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-control", columns === 4 ? "@2xl:grid-cols-4" : "@2xl:grid-cols-3")}>{children}</dl>;
}

/**
 * A figure with its label. `note` is data that qualifies it (a split, a converted amount); `hint`
 * explains how it is counted, on hover of the label.
 */
export function Stat({ label, value, note, hint, tone }: { label: ReactNode; value: ReactNode; note?: ReactNode; hint?: ReactNode; tone?: "bad" | "muted" }) {
  return (
    <div className="min-w-0 bg-card px-4 py-3">
      <dt className="text-meta text-muted-foreground">
        <Hint hint={hint} className={cn(hint && "underline decoration-dotted decoration-faint underline-offset-3")}>
          {label}
        </Hint>
      </dt>
      <dd className={cn("num mt-0.5 truncate text-[17px] font-semibold tracking-[-0.015em]", tone === "muted" && "font-medium text-muted-foreground")}>{value}</dd>
      {note && <dd className={cn("truncate text-meta", tone === "bad" ? "text-bad" : "text-faint")}>{note}</dd>}
    </div>
  );
}
