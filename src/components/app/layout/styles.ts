/** Class names shared by our composites, built on the theme tokens in globals.css. */

/** Text colour for a status in words ("3 days late", "Paid"…). */
export type TextTone = "ok" | "warn" | "bad" | "muted" | "ink";
export const textTone: Record<TextTone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  bad: "text-bad",
  muted: "text-muted-foreground",
  ink: "text-soft-foreground",
};
/** Fill of a meter or progress bar for a tone (thresholds, deadlines). */
export const meterTone: Record<"ink" | "warn" | "bad", string> = { ink: "bg-primary", warn: "bg-warn", bad: "bg-bad" };

/** The surface lists and panels sit in. It clips its rows to the rounded corners, so their focus ring draws inside. */
export const boxClass = "focus-inset overflow-hidden rounded-xl bg-card shadow-control";

/** A box holding a block of content (not a list): the same surface, padded. */
export const panelClass = `${boxClass} p-5`;

/** The shell's tiles (page card, Tally panel): the bento surface, one step above `boxClass`. */
export const frameClass = "rounded-xl bg-card shadow-card";
