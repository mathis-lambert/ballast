import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Key figures in a row of cells. */
export function StatGrid({ children, columns = 4 }: { children: ReactNode; columns?: 3 | 4 }) {
  return <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-control", columns === 4 ? "@2xl:grid-cols-4" : "@2xl:grid-cols-3")}>{children}</dl>;
}

export function Stat({ label, value, note, tone }: { label: ReactNode; value: ReactNode; note?: ReactNode; tone?: "bad" | "muted" }) {
  return (
    <div className="min-w-0 bg-card px-4 py-3.5">
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className={cn("num mt-1 truncate text-[17px] font-semibold tracking-[-0.015em]", tone === "muted" && "font-medium text-muted-foreground")}>{value}</dd>
      {note && <dd className={cn("text-meta leading-snug", tone === "bad" ? "text-bad" : "text-faint")}>{note}</dd>}
    </div>
  );
}
