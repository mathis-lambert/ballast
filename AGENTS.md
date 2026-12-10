# AGENTS.md

Ballast is a self-hosted invoicing app (Next.js App Router, PostgreSQL, Drizzle, headless Chromium for PDFs). Its name, slug, tagline and mark live in `src/core/brand.ts` (art direction: docs/BRAND.md; after changing the mark, `npm run brand:icons` regenerates the favicons and logos); internal identifiers use the slug `ballast`. README.md is for humans; this file is for working in the repo. Read docs/ARCHITECTURE.md before touching persistence, numbering or documents, and docs/COMPLIANCE.md before touching legal mentions, DES or revenue.

## Commands

```sh
npm ci
docker compose -f compose.dev.yaml up -d          # PostgreSQL on 127.0.0.1:54330
npm run dev                                       # needs .env.local (see .env.example)
npm run check                                     # types + lint + unit tests
TEST_DATABASE_URL=postgres://ballast:ballast@127.0.0.1:54330/ballast npm run test:integration
npm run db:generate -- --name <change>            # after editing src/server/db/schema.ts
npm run pdf:sample -- ./out                       # look at the PDF after any template change
```

Before finishing: `npm run check`, the integration suite if you touched `src/server`, and for template changes render the samples and look at them.

## Rules

- `src/core` is pure: no I/O, no Next.js, no database. It runs in the browser (live preview) and on the server.
- Money and quantities are decimal strings and `big.js` (strict mode). Never `Number`/`parseFloat` for amounts; geometry in charts is the only exception.
- Pages, actions and API routes call services in `src/server/services/<domain>/` (invoicing, clients, compliance, workspace, overview, time); they never query tables directly. Inputs go through the Zod schemas in `src/server/validation.ts`.
- Every page, action and file route checks the session (`requireUser`/`getCurrentUser`). `proxy.ts` is only an optimistic redirect.
- Issued documents are immutable. Never add code that updates them; corrections are credit notes. Integrity rules live in `drizzle/0001_integrity.sql` and `drizzle/0004_time_integrity.sql` (sessions billed by an issued invoice are frozen too) — schema changes go through a new migration, never by editing an applied one.
- Agent capabilities live in `src/server/agent/tools.ts` only (scope + risk + zod input + handler calling services). Mark anything that creates a legal or financial record as `sensitive`. Never add a tool that fetches arbitrary URLs or sends messages.
- Statuses are derived (`core/invoice/status.ts`), never stored.
- The invoice snapshot (`InvoiceDocument`, versions 1 and 2; 2 adds the timesheet annex) is a stored contract: changing its shape needs a new version and a renderer that still reads old ones.
- Escape every interpolated value in `render-html.ts`. Don't log query parameters or personal data.
- Every word the interface shows comes from Project Fluent (`src/i18n/messages/<locale>/<namespace>.ftl`, English and French, same ids) through `t()` (`getI18n()` on the server, `useI18n()` on the client); see docs/I18N.md. Never hard-code UI text; English is sentence case with plain verbs. Dates and money are formatted with the request locale. Model-facing text (assistant prompt, tools, MCP) and invoice documents (`src/core/document/labels.ts`, per document language) are not interface text. `tests/unit/i18n.test.ts` keeps languages in sync.
- UI is layered; build from the lowest layer that fits and never style raw HTML controls:
  - `src/components/ui/` — shadcn/ui primitives (Button, Input, Select, Checkbox, Dialog, DropdownMenu, Command, Table, InputGroup, Field…). Owned code: adapt them to the design here rather than wrapping. Add new ones with `npx shadcn@latest add <name>`, then check their imports use `@/lib/utils` and that no stray package was added.
  - `src/components/app/` — our generic composites built on them, by role: `layout/` (PageHeader, Section/FormSection, `styles.ts` with boxClass, panelClass, frameClass, textTone, meterTone), `navigation/` (TabNav/SegmentedNav/PillNav/SideNav, TextLink), `data/` (StatGrid, MonthGroups, Expandable, ListEmpty, EmptyState, StatusBadge, DescriptionList), `actions/` (ActionBar, IconButton, CopyValue, ConfirmProvider), `identity/` (IconTile, Mark, ClientAvatar).
  - `src/components/form/` — `ActionForm` (server action + field errors + toast) and labelled fields (TextField, TextAreaField, SelectField, CheckboxField, FormField, SelectInput).
  - `src/components/layout/` and domain folders (`invoices/`, `revenue/`, `overview/`, `assistant/`) for app-specific pieces.
- The shell is one bento (`layout/app-shell.tsx`): sidebar | page card (`MainFrame`) | Tally panel, sized by the tokens in `globals.css` (`--shell-gap`, `--sidebar-w`, `--assistant-w`, `--shell-header-h`, `dock:` breakpoint, `ease-shell`) and sharing `frameClass`. From lg only the page card scrolls. Pages never restate the shell's padding: lay out with container queries (`@xl:`, `@3xl:`…), and make every layout column a container (`*:@container` on a column grid, `@container` on a column) so what is inside measures its column, not the page, put a page's save/submit buttons in `ActionBar` (rendered in the page card's footer, always at its bottom; `SubmitButton` names its form so it works from there), `sticky-top` for side panels that follow the scroll and `bleed` to reach the card's edges.
- Colours, radii and shadows come from the tokens in `globals.css` (shadcn names: background, foreground, card, muted, accent, border, ring…, plus ours: soft-foreground, faint, brand, ok/warn/bad/info, stage-*). No hex values or `rounded-[Npx]` in components (exception: previews of the printed invoice and invoice accent presets, which are document colours, not UI). Toasts: `toast.success` / `toast.error` from `sonner`.
- Never commit `.env*`, `seed/*.local.json`, `data/` or `backups/`.

## Commits

Conventional Commits (`feat(invoices): …`), imperative, lowercase, ≤ 72 characters, no AI co-author lines.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
