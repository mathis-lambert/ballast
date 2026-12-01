# Brand

## Idea

Ballast is the weight low in a hull that keeps a boat upright whatever the weather. The app does the same for an independent's paperwork: numbering, VAT, URSSAF and DES stay steady so the rest can move. The voice follows: calm, exact, brief. No exclamation marks, no hype.

## Mark

A B whose lower bowl is solid and wider than the open upper one: the weight sits at the bottom. It is drawn on a 32-unit grid in `src/core/brand.ts` (`MARK`), the only place its geometry lives.

| Asset | File | Made by |
| --- | --- | --- |
| Interface mark | `<Mark>` (`src/components/app/identity/mark.tsx`) | `MARK`, in the current text colour |
| Favicon (light and dark) | `src/app/icon.svg` | `npm run brand:icons` |
| Favicon fallback (16, 32, 48 px) | `src/app/favicon.ico` | `npm run brand:icons` |
| Apple touch icon (180 px, full bleed) | `src/app/apple-icon.png` | `npm run brand:icons` |
| README logo | `docs/brand/mark-light.svg`, `mark-dark.svg` | `npm run brand:icons` |
| App icon on a tile | `docs/brand/icon.svg` | `npm run brand:icons` |

Change `MARK`, run `npm run brand:icons`, commit the files it writes.

Rules:

- One colour at a time: ink on paper, or paper on ink. Never the brand blue, never a gradient, never outlined.
- On a tile, the mark takes 72% of the side, centred; corners are 7.5/32 of the side.
- Below 16 px, use the tile, not the bare mark.
- Leave at least a quarter of the mark's height clear around it.

## Name

Written **Ballast**: capital B, the rest lowercase, in the interface's typeface (Inter, semibold, tracking −1%). Next to the mark, the gap is half the mark's width. The slug is `ballast` (package, cookies, token prefixes, database).

## Colour

| Role | Light | Dark |
| --- | --- | --- |
| Ink (the mark, text) | `#17181c` | `#ececef` |
| Paper (background) | `#f6f6f7` | `#0e0f11` |
| Brand (links, focus, Tally) | `#2c55d6` | `#6b8cff` |

Ballast speaks in ink; the brand blue belongs to actions and to Tally, the assistant. Two faces, never mixed: the product is the ink B, the assistant is the blue tile with two eyes (`AgentMark`).

## Type

Inter for everything the interface shows, JetBrains Mono for code and tokens. Invoices have their own fonts (`src/core/document/fonts.ts`): they are documents, not interface.
