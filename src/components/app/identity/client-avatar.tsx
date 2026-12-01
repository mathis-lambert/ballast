import { initials } from "@/core/format";
import { cn } from "@/lib/utils";

export function ClientAvatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-muted font-semibold text-soft-foreground shadow-control",
        size === "lg" ? "size-11 text-lead" : "size-8 text-meta",
      )}
    >
      {initials(name) || "?"}
    </span>
  );
}
