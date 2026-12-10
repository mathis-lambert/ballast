# Architecture

Ballast is one deployable: a Next.js (App Router) application backed by PostgreSQL, with headless Chromium for PDFs. One instance serves one business. No queues, no microservices: the problem doesn't need them, and fewer moving parts is what lets this run unattended for years.

## Layers

```text
src/core/      Pure domain. No I/O, no framework. Runs in the browser and on the server.
  money.ts             Exact decimals (big.js, strict: numbers are refused), rounding, formatting
  invoice/             Totals, numbering templates, derived status
  tax/regimes.ts       VAT regimes and the data-driven legal-mention engine
  compliance/          DES aggregation and deadlines, URSSAF estimate, CSV
  document/            The invoice document model, its HTML template, labels (en/fr), email template
  time/                Session durations and days, contract periods and volumes, tracked time to invoice lines
  integrations/        Timeit CSV import
  dates.ts countries.ts

src/server/    Side effects. Only server code imports it.
  agent/               Tool registry shared by MCP and the assistant; MCP server; assistant loop
  db/                  Drizzle schema, client, migrator
  services/            Use cases: invoices, clients, payments, revenue, DES, FX (ECB), VIES, documents, settings, time (projects, contracts, sessions, timer, sync feed, invoicing)
  auth/                Password hashing, sessions, API tokens, rate limiting
  pdf.ts storage.ts    Chromium rendering, file storage
  validation.ts        Zod schemas shared by the UI and the API
  api.ts actions.ts    Adapters: JSON API errors, server-action errors

src/app/       Delivery: pages, server actions, route handlers (UI files, PDFs, CSV, /api/v1)
src/components UI primitives
drizzle/       SQL migrations (generated + hand-written integrity rules)
tests/         unit (core) and integration (PostgreSQL)
```

Rules: `core` imports nothing from `server` or `app`. Pages and actions never touch tables directly; they call services. Every input crosses a Zod schema before reaching a service. The UI (server actions) and the API call the same services, so business rules exist once.

## Data model

| Table | Purpose |
| --- | --- |
| `business_profile`, `preferences` | Singletons (id = 1): issuer identity, bank, appearance; time zone, legal mentions, contribution rates, email template |
| `clients` | Legal identity, billing contacts, currency, rate, terms, language, VAT regime |
| `document_series`, `series_counters` | Numbering template per kind (invoice, credit note) and the next value per period |
| `invoices`, `invoice_lines` | Drafts and issued documents. `snapshot` (JSONB) is the frozen render data |
| `payments` | Money received: amount in invoice currency, gross EUR value (bank or ECB), fees apart |
| `projects`, `contracts` | What time is tracked against (per client, rate override), and agreed volumes (e.g. 40 h a month) versioned by start date |
| `time_entries` | Sessions with the rate frozen when recorded, the invoice that bills them, a version and a change sequence for offline clients; deletion is a tombstone |
| `files` | Archived PDFs (with SHA-256), receipts, logo. Bytes live in `DATA_DIR/files` |
| `fx_rates` | ECB reference rates cache (never changes once published) |
| `vat_checks` | Every VIES answer, kept as evidence |
| `des_declarations`, `urssaf_declarations` | What was filed, frozen at filing |
| `audit_log` | Append-only history of significant actions |
| `users`, `sessions`, `api_tokens` | One admin; sessions and tokens stored as SHA-256 hashes |

Money is `numeric` in the database and a decimal string everywhere else. Civil dates (issue, due, service) are `date` and travel as `YYYY-MM-DD` strings, so no time zone ever shifts a day; "today" is computed once in the business time zone.

## Invoice lifecycle

```text
draft ──issue──▶ issued ──(derived)──▶ sent · partially paid · paid · overdue · credited
  │                 │
  └─ edit/delete     └─ credit note (draft ─issue─▶ issued), payments, mark as sent
```

- **Draft**: no number, freely editable or deletable.
- **Issue** (`services/invoicing/invoices.ts › issueDocument`), one transaction:
  1. lock the draft row;
  2. lock the series counter row (`SELECT … FOR UPDATE`) — concurrent issuances queue here;
  3. format the number, build the document from current profiles, validate it;
  4. persist rounded line amounts, then set `state = issued`, number, snapshot, totals.
  If anything fails, the transaction rolls back and the number is not consumed: no gaps.
- **Status** is derived from state, payments, credit notes and the due date. It is never stored, so it can't drift.
- The first PDF of an issued document is rendered from the snapshot, stored with its SHA-256 and linked once; downloads serve that file.

## Integrity enforced by PostgreSQL (`drizzle/0001_integrity.sql`)

Application bugs or manual SQL can't break these:

- issued invoices: no update except `sent_at` and setting the archived PDF once; no delete;
- lines of an issued invoice: no insert, update or delete;
- an invoice can't be issued with a date earlier than one already issued in its series;
- payments only on issued invoices;
- archived PDFs and originals: no update or delete;
- a filed DES keeps its figures;
- the audit log is append-only (no update, delete or truncate);
- check constraints tie state to number and snapshot, and credit notes to their invoice; unique indexes on number and (series, sequence);
- time (`drizzle/0004_time_integrity.sql`): one running session; no session in the future; a session is billed only by an invoice of its own client; a session billed by an issued invoice is frozen, and released only once credit notes cancel that invoice entirely; every change gets a new version and place in the change feed.

Tests in `tests/integration` exercise each rule with raw SQL, and run 25 concurrent issuances across five connection pools to check numbers are unique and gapless.

## Extension points

- **Legal mentions**: data with conditions (regimes, B2B), editable in Settings; new defaults are appended on upgrade without overwriting edits.
- **Document languages**: `core/document/labels.ts`.
- **Templates**: `InvoiceDocument.theme.template` selects the renderer; the snapshot keeps the template used.
- **Structured e-invoices** (Factur-X, UBL, CII): to add as exporters taking an `InvoiceDocument` snapshot. Factur-X embeds XML in a PDF/A-3: render with the same HTML, then attach. Not implemented yet; see COMPLIANCE.md for the calendar.
- **Storage**: `BlobStore` interface; the local disk implementation can be swapped for S3-compatible storage.
- **FX sources**: `services/invoicing/fx.ts` isolates the ECB client; rates carry their source and date.
- **Email**: the app prepares the message (mailto + copy). An SMTP or transactional sender would plug in after `setSent`, always behind an explicit click.
- **API**: `/api/v1` with scoped tokens; add routes with `api(scope, handler)`.
- **Agent tools**: add a capability once in `src/server/agent/tools.ts` (scope, risk, zod input); it appears in MCP and in the assistant. See AI.md.

## Security

- Single admin created once with `SETUP_TOKEN`; no public sign-up. Passwords: scrypt (N=2^15).
- Sessions: random 256-bit token in an HttpOnly, SameSite=Lax, Secure, `__Host-` cookie; only its SHA-256 is stored. Login attempts are rate limited.
- Server actions are protected against CSRF by Next.js (Origin check); the assistant route checks Origin itself; the JSON API and MCP use bearer tokens only.
- OAuth 2.1 for MCP clients: PKCE S256, exact redirect URIs, single-use codes, audience-bound hashed tokens, refresh rotation with reuse detection, consent screen that can't be framed. Details in AI.md.
- Sessions can be listed and revoked (Settings → Security); every action carries its origin in the audit log.
- Every page, action, file and PDF route checks the session server-side; `proxy.ts` only redirects early.
- Strict headers (CSP without third-party origins, no framing by others, no referrer). Fonts are self-hosted; there is no telemetry.
- The invoice template escapes every value; the preview iframe is sandboxed without scripts; Chromium renders with JavaScript disabled and all network blocked.
- Uploads are checked by magic bytes; SVG logos with scripts are refused and files are served with a sandboxing CSP.
- Logs carry error types and codes, never query parameters (names, IBANs).
