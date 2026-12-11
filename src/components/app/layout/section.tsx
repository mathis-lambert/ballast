import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HintIcon } from "@/components/form/fields";

/**
 * A titled region. Not a card: a heading (with optional icon), its description behind a help
 * icon, actions on the right, then content. With an `id` it is a link target (#id) that clears the sticky header.
 */
export function Section({
  title,
  description,
  actions,
  icon: Icon,
  id,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("scroll-top flex flex-col gap-3", className)}>
      <div className="flex min-h-8 items-end justify-between gap-4">
        <div className="flex min-w-0 gap-2.5">
          {Icon && <Icon className="mt-1 size-4 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />}
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="text-body font-semibold text-foreground">{title}</h2>
            <HintIcon hint={description} />
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/**
 * Settings-style block: title (description behind a help icon) and an optional aside on the
 * left, controls on the right. Each block
 * owns its rule (top) and spacing, so sections can be split across forms and wrappers freely.
 */
export function FormSection({ title, description, children, aside }: { title: ReactNode; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-10 gap-y-4 border-t py-8 @2xl:grid-cols-[minmax(180px,240px)_1fr]">
      <div>
        <div className="flex items-center gap-1.5">
          <h2 className="text-body font-semibold text-foreground">{title}</h2>
          <HintIcon hint={description} />
        </div>
        {aside && <div className="mt-3">{aside}</div>}
      </div>
      {/* A container: what is inside lays out against this column, not the whole page. */}
      <div className="@container flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}
