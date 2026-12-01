# Contributing to Ballast

Thanks for helping. Ballast handles legal documents (numbered, immutable invoices) and tax figures, so changes are reviewed with correctness first: small, well-tested pull requests land fastest.

Before starting on anything larger than a fix, open an issue to agree on the approach. For anything touching invoice mentions, numbering, VAT, DES or URSSAF figures, link the official source.

## Set up

Requirements: Node.js 24+, Docker (for PostgreSQL), Chrome or Chromium (for PDFs).

```sh
npm ci
docker compose -f compose.dev.yaml up -d          # PostgreSQL 17 on 127.0.0.1:54330
cp .env.example .env.local                        # set DATABASE_URL, SETUP_TOKEN, COOKIE_SECURE=false
DATABASE_URL=postgres://ballast:ballast@127.0.0.1:54330/ballast npm run seed:demo   # optional: a year of fictional data
npm run dev                                       # migrations run on start
```

Open http://localhost:3000/setup and create the account with your `SETUP_TOKEN`. The demo seed only runs on an empty database; to start over, drop the dev volume (`docker compose -f compose.dev.yaml down -v`).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run check` | Types, lint, unit tests |
| `TEST_DATABASE_URL=postgres://ballast:ballast@127.0.0.1:54330/ballast npm run test:integration` | Numbering concurrency, immutability, credit notes, payments, agents (throwaway databases) |
| `npm run db:generate -- --name <change>` | New migration after editing `src/server/db/schema.ts` |
| `npm run db:migrate` | Apply migrations outside the server |
| `npm run seed -- <file.json>` | Load a business profile, clients and numbering (see `seed/example.json`) |
| `npm run seed:demo` | Fill an empty database with a year of fictional activity |
| `npm run pdf:sample -- ./out` | Render sample invoices after any template change, and look at them |
| `npm run brand:icons` | Regenerate favicons and logos after changing the mark (see [docs/BRAND.md](docs/BRAND.md)) |
| `npm run build` | Production build |

Before opening a pull request: `npm run check`, the integration suite if you touched `src/server`, and for template changes render the samples and look at them. CI runs the same steps against PostgreSQL 17.

## Ground rules

Read [AGENTS.md](AGENTS.md): it is the working guide for this repository, for people and coding agents alike. In short:

- `src/core` is pure (no I/O); money is decimal strings and `big.js`, never `Number`.
- Pages, actions and API routes go through `src/server/services`, with inputs validated by the Zod schemas in `src/server/validation.ts`.
- Issued documents are immutable; corrections are credit notes. Schema changes go through a new migration, never by editing an applied one.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before touching persistence, numbering or documents, and [docs/COMPLIANCE.md](docs/COMPLIANCE.md) before touching legal mentions, DES or revenue.

## Translations

Every word of the interface comes from Project Fluent files in `src/i18n/messages/<locale>/`, in English and French with the same ids. Never hard-code interface text. Adding or fixing a translation, or adding a language: see [docs/I18N.md](docs/I18N.md). Invoice wording (the PDF) lives in `src/core/document/labels.ts`, per document language.

## Commits and pull requests

- [Conventional Commits](https://www.conventionalcommits.org): `feat(invoices): add late-payment reminder`, `fix(pdf): keep table header on page breaks`. Imperative, lowercase, 72 characters at most.
- One topic per pull request. Describe what changed, why, and how you tested it (the template asks).
- By contributing, you agree that your contribution is licensed under the [GNU AGPL-3.0](LICENSE).

## Never commit

- `.env`, `.env.*` (except `.env.example`)
- `seed/*.local.json` (your real business and clients)
- `data/`, `backups/` or any database dump
- real invoices, client names, IBANs, tokens or screenshots showing them

Use the demo data (`npm run seed:demo`) for screenshots, bug reports and tests.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
