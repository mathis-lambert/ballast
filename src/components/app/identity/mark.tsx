import { MARK } from "@/core/brand";

/** Ballast's mark, in the current text colour: a B weighted at the bottom (see core/brand.ts). */
export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox={MARK.viewBox} className={className} fill="currentColor" aria-hidden>
      {MARK.paths.map((d) => (
        <path key={d} d={d} fillRule="evenodd" />
      ))}
    </svg>
  );
}
