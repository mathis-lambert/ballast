# Time tracking in Ballast

Status: agreed direction, 10 December 2026. Replaces Timeit (discontinued, single user: no migration path, no compatibility layer).

Ballast becomes where work time is recorded, not only where it is invoiced. Tracked time feeds invoices, budgets, the overview and a forecast of revenue, contributions and thresholds. A native macOS companion (new repository `ballast-macos`) keeps what only a native app does well: the menu-bar timer, a global shortcut, working offline and noticing what the user forgot.

## Decisions

| Topic | Decision |
| --- | --- |
| Source of truth | The Ballast server. Every client (web, Mac, MCP, Tally) reads and writes through its services. |
| Timeit | Hard cut. Its 48 sessions, 3 projects and 1 client are imported once by a script; then the Timeit app, API, update site and repository are retired. |
| Mac app | A companion, not a copy of the web app: the daily actions, done faster than anywhere else. Own repository, own release cycle (Sparkle). |
| Sign-in | "Sign in with Ballast": the Mac app is an OAuth 2.1 public client (PKCE, private-use redirect scheme) of the user's own Ballast. One account, no external identity provider. |
| Offline | The Mac app keeps working without the server (timer, edits) and syncs on its own when the connection returns. |
| Personalisation | Every derived output (timesheet annex, rounding, budgets, suggestions) has a default and a switch. |
| Working day | Runs from 05:00 to 05:00 in the business time zone (`DAY_START` in `core/time/zone.ts`): a session started after midnight belongs to the evening before, in the calendar, the reports, the budgets, the invoices and the timesheet annex. Clients (Mac, iPhone) use the same rule. |
| iPhone | Later. The web app becomes an installable PWA first; nothing in the API may assume a single client. |

## Phase 1 — Domain and API (server)

### Model

- **Project**: belongs to a client. Name, colour, billable by default, archived. Rate and currency default to the client's and can be overridden. A project is what becomes a work order on an invoice line.
- **Contract** (per client, optionally per project): agreed hours per period (e.g. Hybird, 40 h per month), the period (month, week, quarter), start and end dates, the rate it fixes, and what happens past the limit (billable / not billable / ask). Budgets, the overview and the forecast read it. History is kept: a new rate or volume is a new contract version from a date, never an edit of the past.
- **Time entry**: project, title, start, end (null while running), billable, and the rate and currency in force when it was recorded (a rate change never rewrites history). Client-generated UUID, a server `version`, `updatedAt`, soft deletion (tombstone) for sync.
- **Invoice link**: an issued invoice line records the entries it billed. Those entries are then frozen by a trigger, like issued invoices (`drizzle/0001_integrity.sql`); a credit note that cancels the line releases them.

Invariants enforced by the database, not only by the services: one running entry per user; end after start; no entry in the future; frozen entries reject updates and deletion.

### Services, API, agents

- Services in `src/server/services/time/`: projects, contracts, entries, timer (start stops the running entry at the same instant), unbilled time, budget usage.
- REST `/api/v1`: CRUD for projects, contracts and entries; `POST /timer/start`, `POST /timer/stop`; a change feed `GET /time/changes?since=<cursor>` (entries, projects, tombstones) for incremental sync; `PUT /entries/:id` idempotent with `If-Match: <version>`.
- OAuth: tokens can target the REST API as a resource (today they are bound to `/api/mcp`), so the Mac app uses OAuth instead of a personal token.
- MCP and Tally: `start_timer`, `stop_timer`, `log_time` ("2 h this morning on Ellie"), `list_time`, `get_unbilled_time`, `get_budget_usage`, `invoice_time` (prepares the draft).

### From time to invoice

"Invoice these hours" replaces the Timeit CSV import: pick a client and a period, get a draft with one line per project (and per rate, when a rate changed in the period), tasks from the distinct session titles, quantities in exact hours with a configurable rounding (exact, 0.01 h, quarter hour), the service period from the first and last session. Issuing links and freezes the entries.

### Timesheet annex

An optional page after the invoice listing the sessions (date, project, title, duration). Default per client, overridable per invoice. It is frozen with the invoice: the snapshot gains an optional `timesheet` (`InvoiceDocument` version 2; the renderer still reads version 1, which is what every invoice issued so far uses).

### Import from Timeit

One script reads `~/Library/Application Support/Timeit/timeit.sqlite` (workspace JSON), maps Hybird to the existing Ballast client, creates the 3 projects and imports the 48 entries with their own rates. Entries already invoiced (October and November) are linked to INV-6 and INV-2026-001. Run once against production through the API, then discarded.

## Phase 2 — Web

- A timer in the shell, always visible (like Tally's tile): current project, elapsed time, start/stop, switch project.
- Week calendar: draw a session by dragging, move and resize, quarter-hour snapping, every drag with a form alternative; a list view for editing many sessions.
- Unbilled time everywhere it helps: overview to-do ("37.5 h not invoiced at Hybird, 22,500 DKK"), client page, the invoice editor.
- Budgets: progress per contract period (Hybird 32 / 40 h, 9 days left), a warning at a configurable share, the over-limit rule applied when invoicing.
- Reports: hours and value by client, project, period; export CSV and PDF.
- Command palette and keyboard: start/stop, switch project, new entry.

## Phase 3 — Forecast

The thresholds page today reads what has happened. The forecast reads what is about to:

- **Inputs**, each with its confidence: received payments (certain), issued unpaid invoices at their expected payment date, learnt from each client's payment history (likely), unbilled time (likely), contract volumes for the rest of the period (projected), and scenarios the user adds (a new client, a rate change, time off).
- **Outputs**, month by month: received revenue (cash, as URSSAF counts it), URSSAF contributions and income-tax withholding with their due dates, what is left after them, and every threshold reading projected: the VAT franchise base and higher thresholds with the date each would be crossed and what changes then (VAT from which invoice), the micro-entreprise ceiling, CFE, retirement quarters.
- **Scenarios**: sliders and named scenarios compared side by side ("take 10 more hours a month at Hybird", "raise the rate to 650 DKK in January").
- **Where it shows**: a Forecast tab in Revenue, warnings on the overview before a threshold is close, and Tally ("if I sign a second client at 500 €/day, when do I cross the VAT franchise?").

Projections are labelled as such and never mixed with declared or received figures.

## Phase 4 — `ballast-macos`

Swift (SwiftUI/AppKit), macOS 26+, reusing Timeit's design system, calendar and release pipeline (Developer ID, notarisation, Sparkle). Not reused: the whole-document sync, Keycloak, the exchange-rate service.

- **Daily actions**: menu-bar timer with the running project and elapsed time; global shortcut; a quick-entry panel (natural language through the server, e.g. "1h30 review Ellie"); today and this week; budget of the running contract; unbilled total.
- **Sign in with Ballast**: enter the server URL once (or pick it up from a ballast:// link), consent in the browser, tokens in the Keychain.
- **Offline**: a local SQLite mirror and an outbox of operations, each with the entry's UUID and the version it was based on. Replayed in order when the server answers again; the change feed brings the other clients' edits. Conflicts per entry, never per workspace: frozen entries always win, otherwise the latest edit wins and the overwritten version is kept for one-click restore. Two timers started on different devices while offline resolve like a switch: the earlier stops when the later started.
- **Suggestions from activity** (opt-in, each source separately, processed on the Mac only; only accepted suggestions reach the server):
  - idle while the timer runs (no input for N minutes, screen locked, Mac asleep): keep, trim or split;
  - a timer that has run unusually long or across the night;
  - work without a timer: calendar events (EventKit) and commits in repositories mapped to projects, proposed as sessions;
  - never screenshots, keystrokes, window titles or browsing history; the list of what is observed is visible in Settings and can be cleared.

## Phase 5 — PWA, then iPhone

Manifest and service worker so Ballast installs on a phone with the timer working; a native iPhone app only if the PWA falls short, on the same API and sync contract as the Mac app.

## Retiring Timeit

After the import and once `ballast-macos` replaces the menu-bar timer: stop the Timeit containers on the server (API, update site), remove `timeit.mathislambert.fr` and `api.timeit.mathislambert.fr` from Traefik, archive the `timeit` repository with a pointer to Ballast.

## Order of work

1. Phase 1 complete, with the import, before any UI: the web and the Mac app build on a finished contract.
2. Phase 2.
3. Phase 4 and phase 3 can run in parallel (different repositories, the API is the boundary).
4. Phase 5.

Each phase ends with a release; production follows through `ballast-deploy`.
