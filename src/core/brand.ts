/**
 * The product's identity, in one place. Renaming the product means changing this file (and the
 * repository's README); everything the user sees reads it from here. Art direction: docs/BRAND.md.
 */
export const BRAND = {
  name: "Ballast",
  /** Lowercase identifier: package, MCP server, cookies, storage keys, token prefixes (so changing it revokes issued tokens). */
  slug: "ballast",
  tagline: "Invoices, payments and declarations for independents, held steady on your own server.",
} as const;

/**
 * The mark: a B whose lower bowl is solid and wider than the open upper one, so its weight sits
 * at the bottom. Drawn on a 32-unit grid, optically centred. The interface draws it with
 * `<Mark>`; `npm run brand:icons` derives the favicon, app icons and README logo from it.
 */
export const MARK = {
  viewBox: "0 0 32 32",
  /** Upper bowl with its counter (even-odd), then the solid lower bowl. */
  paths: ["M7.25 3h8.25a5.25 5.25 0 0 1 0 10.5H7.25z M10.5 6v4.5h5a2.25 2.25 0 0 0 0-4.5z", "M7.25 15h10.5a7 7 0 0 1 0 14H7.25z"],
} as const;

/** Ink and paper, the two colours of the mark (the interface's foreground and background). */
export const MARK_COLORS = {
  light: { ink: "#17181c", paper: "#f6f6f7" },
  dark: { ink: "#ececef", paper: "#0e0f11" },
} as const;

/**
 * The mark as a standalone SVG. `tile` sets it in a rounded square (favicons, app icons; `radius`
 * 0 for a full square that iOS masks itself); `scheme` picks its colours, `adaptive` swaps them under
 * prefers-color-scheme: dark (favicons, README).
 */
export function markSvg({
  tile = false,
  radius = 7.5,
  scheme = "light",
  adaptive = false,
  size,
}: { tile?: boolean; radius?: number; scheme?: keyof typeof MARK_COLORS; adaptive?: boolean; size?: number } = {}): string {
  const base = MARK_COLORS[scheme];
  const { dark } = MARK_COLORS;
  const dims = size ? ` width="${size}" height="${size}"` : "";
  const style = `<style>.i{fill:${base.ink}}.p{fill:${base.paper}}${adaptive ? `@media (prefers-color-scheme:dark){.i{fill:${dark.ink}}.p{fill:${dark.paper}}}` : ""}</style>`;
  const glyph = (cls: string) => MARK.paths.map((d) => `<path class="${cls}" fill-rule="evenodd" d="${d}"/>`).join("");
  const body = tile ? `<rect class="i" width="32" height="32" rx="${radius}"/><g transform="translate(4.5 4.5) scale(.71875)">${glyph("p")}</g>` : glyph("i");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK.viewBox}"${dims}>${style}${body}</svg>`;
}
