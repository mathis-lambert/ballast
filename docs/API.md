# API

Versioned JSON API under `/api/v1`, described in OpenAPI 3.1 at `/api/v1/openapi.json`.

## Authentication

Create a token in **Settings → API**. It is shown once; only its hash is stored. Send it as:

```http
Authorization: Bearer ballast_pat_…
```

Permissions:

| Scope | Allows |
| --- | --- |
| `read` | Clients, invoices, PDFs, receipts ledger, projects, time, budgets |
| `write` | Create clients and draft invoices, record payments, track time, invoice tracked time |
| `issue` | Issue drafts (assigns the definitive number), link sessions to issued invoices |

Native apps (Ballast for Mac) sign in with OAuth 2.1 instead (authorization code + PKCE, dynamic registration, a private-use redirect scheme) and request the resource `<instance>/api/v1`. Their tokens work on the REST API only; tokens issued for MCP don't.

Repeated failed authentications from one IP are throttled. Errors use `application/problem+json` (RFC 9457); validation errors list fields under `errors`.

## Conventions

- Amounts, quantities and rates are **decimal strings** (`"26.64"`, `"600"`), never JSON numbers.
- Dates are `YYYY-MM-DD`.
- Issued documents are immutable: the API has no update or delete for them. A refused change returns `409` with the database's reason.

## Example: invoice tracked time

```bash
curl -s https://ballast.example.com/api/v1/invoices \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{
    "clientId": "…",
    "language": "en",
    "issueDate": "2026-11-30",
    "serviceDate": "2026-11-30",
    "periodStart": "2026-11-01",
    "periodEnd": "2026-11-30",
    "currency": "DKK",
    "taxRegime": "eu_reverse_charge",
    "paymentTermsDays": 30,
    "lines": [
      { "description": "AI & Software Engineering Consultancy", "workOrder": "WO-07",
        "tasks": "Built the retrieval router\nAdded an evaluation harness",
        "quantity": "26.64", "unit": "hour", "unitPrice": "600" }
    ]
  }'
# → 201 { "data": { "id": "…", "state": "draft", … } }

curl -s -X POST https://ballast.example.com/api/v1/invoices/<id>/issue -H "Authorization: Bearer $TOKEN"
# → { "data": { "number": "INV-2026-002", … } }
```

Drafts created through the API show up in the app for review before issuing; keep `issue` out of a token if you want issuing to stay a manual step.

## Time tracking

Projects belong to clients; sessions belong to projects and keep the rate in force when they were recorded (the contract's, else the project's, else the client's).

```bash
# Start the timer (the running session stops at the same instant), then stop it
curl -s -X POST $BASE/api/v1/time/timer/start -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"projectId": "…", "title": "Agents"}'
curl -s -X POST $BASE/api/v1/time/timer/stop -H "Authorization: Bearer $TOKEN"

# Draft the invoice of November's unbilled sessions: one line per project and rate
curl -s $BASE/api/v1/time/invoice -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"clientId": "…", "from": "2026-11-01", "to": "2026-11-30", "includeTimesheet": true}'
# → 201 { "data": { "invoice": { … }, "report": { "totalHours": "37.73", "overLimit": [], … } } }
```

The draft reserves its sessions (deleting it releases them); issuing freezes them, and with `includeTimesheet` the invoice gets a timesheet annex. A contract volume (`POST /contracts`, e.g. 40 h a month) decides what happens past it: `billable`, `not_billable` (left out), or `ask` (included and reported, or send `overLimit: "exclude"`).

### Offline clients

A client that keeps a local copy creates sessions under its own UUID with `PUT /time/entries/{id}`, sending the version it edited in `If-Match` (none when creating). A stale version answers `409` and changes nothing. It then reads `GET /time/changes?since=<cursor>` (projects and sessions in the order they changed, deletions as tombstones) and stores the returned cursor, fetching again while `more` is true. Two timers started on two devices while offline resolve like a switch: the earlier one ends when the later one began.
