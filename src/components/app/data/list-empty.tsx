import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A message in place of an empty list, in the same box the list would use. */
export function ListEmpty({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("rounded-xl bg-card px-5 py-10 text-center text-control text-muted-foreground shadow-control", className)}>{children}</p>;
}
