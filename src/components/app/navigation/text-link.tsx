import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  /** Secondary navigation next to a heading: "All invoices →", "Full log →". */
  quiet: "text-small text-muted-foreground hover:text-foreground",
  /** An inline link inside text. */
  brand: "text-brand hover:underline",
} as const;

/** A text link in one of the two link styles, with an optional trailing arrow. */
export function TextLink({ variant = "quiet", arrow, className, children, ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof VARIANTS; arrow?: boolean }) {
  return (
    <Link className={cn("inline-flex items-center gap-1", VARIANTS[variant], className)} {...props}>
      {children}
      {arrow && <ArrowRight className="size-3" aria-hidden />}
    </Link>
  );
}
