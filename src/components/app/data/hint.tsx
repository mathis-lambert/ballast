import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Secondary detail on hover: what a row would otherwise spell out in a second line. Without a
 * hint, the children render as they are.
 */
export function Hint({
  hint,
  children,
  className,
  side = "top",
  focusable = true,
}: {
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
  /** Off when the same words are reachable another way (an sr-only label): one tab stop less. */
  focusable?: boolean;
}) {
  if (!hint) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={focusable ? 0 : undefined} className={cn("min-w-0 cursor-default rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side={side} sideOffset={4} className="max-w-xs">
        {hint}
      </TooltipContent>
    </Tooltip>
  );
}
