import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Page title with an optional back link, a leading visual, badges after the title (status…), a
 * description line and actions on the right.
 */
export function PageHeader({
  title,
  badges,
  description,
  actions,
  back,
  leading,
  className,
}: {
  title: ReactNode;
  badges?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  leading?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-7 flex flex-col gap-4", className)}>
      {back && (
        <Link href={back.href} className="self-start text-small text-muted-foreground hover:text-foreground">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 @xl:flex-row @xl:items-end @xl:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          {leading}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {/* Truncation clips: the padding gives back the room an inline control (a copyable number) reaches past its text. */}
              <h1 className="-mx-1.5 -my-0.5 truncate px-1.5 py-0.5 text-title font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
              {badges}
            </div>
            {description && <div className="mt-1 text-control text-muted-foreground">{description}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
