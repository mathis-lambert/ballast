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
| `read` | Clients, invoices, PDFs, receipts ledger |
| `write` | Create clients and draft invoices, record payments |
| `issue` | Issue drafts (assigns the definitive number) |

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
