import { initials } from "@/core/format";
import { cn } from "@/lib/utils";

/** The client's logo (a stored file id) on a paper tile, else its initials. */
export function ClientAvatar({ name, logo, size = "md" }: { name: string; logo?: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-11" : "size-8";
  if (logo) {
    return (
      <span aria-hidden className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg bg-paper shadow-control", box, size === "lg" ? "p-1.5" : "p-1")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- an authenticated file route, not a static asset */}
        <img src={`/files/${logo}`} alt="" className="size-full object-contain" />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-lg bg-muted font-semibold text-soft-foreground shadow-control", box, size === "lg" ? "text-lead" : "text-meta")}>
      {initials(name) || "?"}
    </span>
  );
}
