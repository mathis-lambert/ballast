import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Hint } from "./hint";

/**
 * One line of a boxed list (`<ul className={cn(boxClass, "divide-y")}>`): a leading tile, a name
 * (with its secondary detail on hover), quiet details that give way as the column narrows, a date
 * or state, and an action at the end. `dim` for items that no longer count (revoked, signed out).
 */
export function ListRow({
  lead,
  title,
  hint,
  detail,
  meta,
  action,
  dim,
}: {
  lead?: ReactNode;
  title: ReactNode;
  hint?: ReactNode;
  /** Beside the name, from @md. */
  detail?: ReactNode;
  /** Before the action, from @lg. */
  meta?: ReactNode;
  action?: ReactNode;
  dim?: boolean;
}) {
  return (
    <li className={cn("flex h-12 items-center gap-3 px-4", dim && "opacity-60")}>
      {lead}
      <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
        <Hint hint={hint} className="truncate text-control font-medium">
          {title}
        </Hint>
        {detail && <span className="hidden min-w-0 items-baseline gap-2.5 truncate text-small text-faint @md:flex">{detail}</span>}
      </div>
      {meta && <span className="hidden shrink-0 text-small text-faint @lg:inline">{meta}</span>}
      {action}
    </li>
  );
}
