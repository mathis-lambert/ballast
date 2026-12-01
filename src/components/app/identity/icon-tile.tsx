import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TextTone } from "../layout/styles";

/** Status tones get their colour; anything else (neutral, ink, muted) stays quiet. */
const TINT: Partial<Record<TextTone | "neutral", string>> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

/** An icon on a tinted square: the leading visual of rows and cards. */
export function IconTile({ icon: Icon, size = "md", tone = "neutral", className }: { icon: LucideIcon; size?: "md" | "lg"; tone?: TextTone | "neutral"; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg", size === "lg" ? "size-9" : "size-8", TINT[tone] ?? "bg-muted text-soft-foreground", className)} aria-hidden>
      <Icon className={size === "lg" ? "size-[18px]" : "size-4"} strokeWidth={1.9} />
    </span>
  );
}
