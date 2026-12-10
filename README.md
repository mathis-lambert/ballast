<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/mark-dark.svg">
    <img src="docs/brand/mark-light.svg" width="56" height="56" alt="">
  </picture>
</p>

# Ballast

Invoices, payments and declarations for independents, held steady on your own server.

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![CI](https://github.com/mathis-lambert/ballast/actions/workflows/ci.yml/badge.svg)](https://github.com/mathis-lambert/ballast/actions/workflows/ci.yml)
![Node.js 24](https://img.shields.io/badge/node-24-339933.svg)
![PostgreSQL 17](https://img.shields.io/badge/postgresql-17-4169E1.svg)
![Next.js 16](https://img.shields.io/badge/next.js-16-000000.svg)
![Languages: EN, FR](https://img.shields.io/badge/languages-EN%20%7C%20FR-informational.svg)
![Self-hosted](https://img.shields.io/badge/self--hosted-yes-success.svg)

Ballast is a self-hosted invoicing app for independent professionals, built around French rules: legally numbered, immutable invoices with clean PDFs, payment tracking, the receipts ledger URSSAF asks for, and the data for the monthly DES. One business per instance, no payment gateway, no telemetry, no public sign-up. Tally, the built-in assistant, can do the paperwork with you if you plug in a model.

## Why

Most invoicing tools are built for companies with an accountant, or they hold your data on someone else's servers. An entrepreneur individuel in France has a narrower, stricter set of needs:

- **Invoice numbers are a legal sequence.** Unique, gapless, chronological, and an issued invoice can't change: corrections go through a credit note.
- **URSSAF wants received revenue,** by payment date and in euros, not what was invoiced. That is the livre des recettes.
- **Services to EU businesses** need a valid VAT number checked on VIES, reverse-charge mentions and a monthly DES (déclaration européenne de services).
- **The VAT franchise has thresholds.** Crossing them changes what you must charge, sometimes from the next invoice.

Ballast enforces the first in the database itself and keeps the rest up to date as you invoice and get paid, on a server you control.

## Features

- **Invoices in under two minutes.** Pick the client and the month; hours, rate, currency, language and VAT regime are prefilled. A live A4 preview shows the exact document that will be printed.
- **Time tracking that bills itself.** Track sessions per project (timer, or logged afterwards); each keeps the rate in force when it was recorded. Contract volumes (e.g. 40 h a month) show what is left and decide what happens past them. One request turns a period's unbilled time into a draft, with an optional timesheet annex; issuing freezes the sessions so they are never billed twice. An API with a change feed lets native and offline clients sync.
- **Compliant numbering.** Numbers are assigned only at issuance, atomically in PostgreSQL (row lock on the series counter): unique, gapless and chronological under concurrent requests. Format and starting point are configurable to continue a series started elsewhere.
- **Immutable once issued.** Issuing freezes a snapshot of seller, buyer, lines, totals and legal mentions. Database triggers refuse any change to or deletion of an issued document, its lines, its archived PDF and the audit log, even from raw SQL.
- **PDFs worth sending.** Rendered by headless Chromium from the same HTML as the preview: selectable text, embedded fonts, A4, multi-page tables. The first PDF of each issued invoice is archived with its SHA-256 and served from then on. Invoices are written in English or French, per client.
- **Revenue as the law sees it.** Invoiced revenue (by issue date) and received revenue (by payment date, in euros, gross of bank fees) are kept apart. The receipts ledger, monthly or quarterly URSSAF figures and a contributions estimate come from payments only.
- **Thresholds.** VAT franchise and micro-entreprise thresholds tracked for the year, by activity.
- **DES and VIES.** Intra-EU services are aggregated per customer VAT number and month of chargeability, converted at the ECB reference rate (rate, date and source kept), with the deadline and filing tracked. VIES checks never confuse "invalid" with "service unavailable".
- **Multi-currency.** Invoice in any currency; payments record the euros actually credited.
- **Agent-ready.** A built-in MCP server with an OAuth 2.1 authorization server, so Claude, ChatGPT or Cursor connect in one click with the permissions you approve, and Tally, an in-app assistant on any OpenAI-compatible model that waits for your click before issuing or recording a payment.
- **Integrable.** A versioned REST API with scoped tokens (read, write, issue) and an OpenAPI description.
- **Fast to drive.** Command palette (Cmd/Ctrl+K) for every page, action, client and invoice; `N` for a new invoice; light, dark and system themes; interface in English and French.

## Quick start (Docker)

Requirements: Docker with Compose, and a reverse proxy for HTTPS in production.

```bash
git clone https://github.com/mathis-lambert/ballast.git && cd ballast
cp .env.example .env              # set POSTGRES_PASSWORD, SETUP_TOKEN and APP_URL
docker compose up -d --build
```

Open http://127.0.0.1:3000/setup, create the account with the `SETUP_TOKEN`, then fill in **Settings → Business**. Put the app behind your HTTPS reverse proxy: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and [docs/BACKUP.md](docs/BACKUP.md) for backups and restore.

To preload your business and clients instead of typing them in, copy [seed/example.json](seed/example.json) to `seed/<you>.local.json` (ignored by Git) and load it:

```bash
DATABASE_URL=postgres://… npm run seed -- seed/me.local.json
```

To try Ballast with a year of fictional activity (clients, invoices, payments, a credit note, DES filings), run `npm run seed:demo` against an empty database.

## Configuration

Set in `.env` (see [.env.example](.env.example)). Compose builds `DATABASE_URL` from the `POSTGRES_*` values.

| Variable | Default | Purpose |
| --- | --- | --- |
| `POSTGRES_USER` | `ballast` | Database user (compose) |
| `POSTGRES_PASSWORD` | required | Database password (compose) |
| `POSTGRES_DB` | `ballast` | Database name (compose) |
| `DATABASE_URL` | set by compose | PostgreSQL URL, when running outside compose |
| `SETUP_TOKEN` | unset | One-time token (16+ characters) to create the admin account at `/setup`. Remove it afterwards |
| `APP_URL` | required in production | Public HTTPS URL. OAuth issuer, token audience and links derive from it |
| `TRUSTED_PROXY_HOPS` | `1` | Reverse proxies appending to `X-Forwarded-For` (rate limiting) |
| `COOKIE_SECURE` | `true` in production | Set to `false` only to test over plain HTTP on a LAN |
| `SESSION_DAYS` | `14` | Session lifetime |
| `AI_API_KEY` | unset | Key for an OpenAI-compatible API. Tally is disabled without it |
| `AI_MODEL` | `anthropic/claude-sonnet-5.5` | Model used by Tally |
| `AI_BASE_URL` | `https://openrouter.ai/api/v1` | OpenAI-compatible endpoint |
| `BALLAST_IMAGE` | `ballast:local` | Image to run instead of building locally, e.g. `ghcr.io/mathis-lambert/ballast:0.1.0` |
| `BALLAST_PORT` | `3000` | Port published on `127.0.0.1` |
| `CHROMIUM_PATH` | auto-detected | Chromium or Chrome binary for PDFs |
| `BACKUP_DIR` | `./backups` | Where the backup service writes |
| `BACKUP_INTERVAL_SECONDS` | `86400` | Time between backups |
| `BACKUP_KEEP_DAYS` | `30` | Retention of daily backups |
| `NEXT_TELEMETRY_DISABLED` | `1` | Next.js telemetry stays off |

## AI assistant and MCP

Ballast exposes the same set of tools three ways: an MCP server at `/api/mcp` (OAuth 2.1 with dynamic client registration, or a personal token), the REST API, and Tally inside the app (Cmd/Ctrl+J). Tools are scoped (read, write, issue); anything that creates a legal or financial record is marked sensitive and needs your approval. Without an AI key, nothing leaves your server. Details, client setup and the prompt-injection model: [docs/AI.md](docs/AI.md).

## API

A versioned JSON API under `/api/v1`, described in OpenAPI 3.1 at `/api/v1/openapi.json`, with personal tokens created in Settings. See [docs/API.md](docs/API.md).

## Translations

The interface is available in English and French, with [Project Fluent](https://projectfluent.org). Invoices are written in the client's language, independently of the interface. To fix a translation or add a language, see [docs/I18N.md](docs/I18N.md).

## Architecture

One Next.js (App Router) application backed by PostgreSQL with Drizzle, plus headless Chromium for PDFs. A pure core (calculations, documents, tax rules) shared by the browser preview and the server, services for every read and write, and integrity rules enforced by PostgreSQL triggers. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/COMPLIANCE.md](docs/COMPLIANCE.md) for the French rules implemented, with sources.

## Development

Requirements: Node.js 24+, Docker (for PostgreSQL), Chrome or Chromium (for PDFs).

```bash
npm ci
docker compose -f compose.dev.yaml up -d      # PostgreSQL 17 on 127.0.0.1:54330
cp .env.example .env.local                    # set DATABASE_URL, SETUP_TOKEN, COOKIE_SECURE=false
npm run dev                                   # migrations run on start
```

| Command | Purpose |
| --- | --- |
| `npm run check` | Types, lint, unit tests |
| `TEST_DATABASE_URL=postgres://ballast:ballast@127.0.0.1:54330/ballast npm run test:integration` | Integration suite on throwaway databases |
| `npm run db:generate -- --name <change>` | New migration from `src/server/db/schema.ts` |
| `npm run seed -- <file.json>` | Load business profile, clients and numbering |
| `npm run seed:demo` | Fill an empty database with a year of fictional activity |
| `npm run pdf:sample -- ./out` | Render sample invoices for template work |

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions and what never to commit, and [AGENTS.md](AGENTS.md) for the rules of the codebase. This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).

## Security

Report vulnerabilities privately through GitHub security advisories, not in public issues. See [SECURITY.md](SECURITY.md).

## Disclaimer

Ballast helps you produce invoices and prepare declarations; it does not replace professional advice. Legal mentions and rates are configurable because the law changes: check them against official sources. A PDF invoice is not an electronic invoice under the French e-invoicing reform.

## License

[GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version as a network service, you must offer its source to its users.
