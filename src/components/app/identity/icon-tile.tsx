import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { TextTone } from "../layout/styles";

/** Status tones get their colour; anything else (neutral, ink, muted) stays quiet. */
const TINT: Partial<Record<TextTone | "neutral", string>> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

const SIZE = {
  sm: { box: "size-7 rounded-md [&_svg]:size-3.5", icon: "size-3.5" },
  md: { box: "size-8 rounded-lg [&_svg]:size-4", icon: "size-4" },
  lg: { box: "size-9 rounded-lg [&_svg]:size-[18px]", icon: "size-[18px]" },
};

/**
 * An icon on a tinted square: the leading visual of rows and cards. Pass `icon`, or `children`
 * for another mark (a vendor logo).
 */
export function IconTile({
  icon: Icon,
  children,
  size = "md",
  tone = "neutral",
  className,
}: {
  icon?: LucideIcon;
  children?: ReactNode;
  size?: keyof typeof SIZE;
  tone?: TextTone | "neutral";
  className?: string;
}) {
  return (
    <span className={cn("grid shrink-0 place-items-center", SIZE[size].box, TINT[tone] ?? "bg-muted text-soft-foreground", className)} aria-hidden>
      {Icon ? <Icon className={SIZE[size].icon} strokeWidth={1.9} /> : children}
    </span>
  );
}
