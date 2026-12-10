/** OpenAPI 3.1 description of the public API. Kept by hand next to the routes it documents. */
import { BRAND } from "@/core/brand";
import { TOKEN_PREFIX } from "@/server/auth/crypto";

const decimal = { type: "string", pattern: "^-?\\d+(\\.\\d+)?$", description: "Exact decimal as a string, never a float" };
const date = { type: "string", format: "date" };
const problem = { $ref: "#/components/schemas/Problem" };
const errors = {
  "401": { description: "Missing or invalid token", content: { "application/problem+json": { schema: problem } } },
  "403": { description: "Token lacks the required permission", content: { "application/problem+json": { schema: problem } } },
  "409": { description: "Refused by an integrity rule (e.g. issued invoices are immutable)", content: { "application/problem+json": { schema: problem } } },
  "422": { description: "Invalid input", content: { "application/problem+json": { schema: problem } } },
};
const idParam = { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } };

const spec = {
  openapi: "3.1.0",
  info: {
    title: `${BRAND.name} API`,
    version: "1.0.0",
    description:
      "Integration API for a self-hosted " + BRAND.name + " instance. Authenticate with `Authorization: Bearer " + TOKEN_PREFIX.apiToken + "_…` (Settings → API), or with an OAuth access token issued for the resource `<instance>/api/v1` (native apps). Permissions: read, write (drafts, clients, payments, time), issue (assign definitive numbers, link sessions to issued invoices). Issued invoices are immutable; corrections go through credit notes. Sessions billed by an issued invoice are frozen with it.",
  },
  servers: [{ url: "/api/v1" }],
  security: [{ bearer: [] }],
  components: {
    securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
    schemas: {
      Problem: { type: "object", properties: { title: { type: "string" }, status: { type: "integer" }, errors: { type: "object" } } },
      Line: {
        type: "object",
        required: ["description", "quantity", "unitPrice"],
        properties: {
          description: { type: "string" },
          workOrder: { type: ["string", "null"] },
          tasks: { type: "string", description: "One task per line" },
          quantity: decimal,
          unit: { enum: ["hour", "day", "unit"], default: "hour" },
          unitPrice: decimal,
        },
      },
      DraftInput: {
        type: "object",
        required: ["clientId", "language", "issueDate", "currency", "taxRegime", "paymentTermsDays", "lines"],
        properties: {
          clientId: { type: "string", format: "uuid" },
          language: { enum: ["en", "fr"] },
          issueDate: date,
          serviceDate: { ...date, description: "Completion date; drives VAT chargeability and the DES month" },
          periodStart: date,
          periodEnd: date,
          dueDate: date,
          currency: { type: "string", pattern: "^[A-Z]{3}$" },
          reference: { type: ["string", "null"] },
          taxRegime: { enum: ["fr_franchise", "fr_vat", "eu_reverse_charge", "non_eu_export"] },
          vatRate: decimal,
          paymentTermsDays: { type: "integer", minimum: 0, maximum: 365 },
          paymentTerms: { type: ["string", "null"] },
          notes: { type: ["string", "null"] },
          lines: { type: "array", items: { $ref: "#/components/schemas/Line" } },
        },
      },
      ProjectInput: {
        type: "object",
        required: ["clientId", "name"],
        properties: {
          clientId: { type: "string", format: "uuid" },
          name: { type: "string" },
          color: { enum: ["coral", "blue", "green", "purple", "gold", "slate"] },
          billable: { type: "boolean", default: true },
          hourlyRate: { ...decimal, description: "Omit for the client's rate (or the contract's)" },
          currency: { type: "string", pattern: "^[A-Z]{3}$", description: "Only with hourlyRate" },
          archived: { type: "boolean" },
        },
      },
      ContractInput: {
        type: "object",
        required: ["clientId", "hours", "startsOn"],
        properties: {
          clientId: { type: "string", format: "uuid" },
          projectId: { type: ["string", "null"], format: "uuid", description: "Null: every project of the client counts" },
          hours: { ...decimal, description: "Agreed volume per period" },
          period: { enum: ["week", "month", "quarter"], default: "month" },
          startsOn: { ...date, description: "The contract it replaces ends the day before" },
          hourlyRate: decimal,
          currency: { type: "string", pattern: "^[A-Z]{3}$" },
          overLimit: { enum: ["billable", "not_billable", "ask"], default: "ask", description: "Hours past the volume" },
          warnAtPercent: { type: "integer", minimum: 1, maximum: 100, default: 80 },
          notes: { type: ["string", "null"] },
        },
      },
      TimeEntryInput: {
        type: "object",
        required: ["projectId", "startedAt"],
        properties: {
          projectId: { type: "string", format: "uuid" },
          title: { type: "string" },
          startedAt: { type: "string", format: "date-time" },
          endedAt: { type: ["string", "null"], format: "date-time", description: "Null: the session is running (it stops the running one)" },
          billable: { type: "boolean", description: "Omit for the project's default" },
          hourlyRate: { ...decimal, description: "Omit to freeze the rate in force (contract, project, client)" },
          currency: { type: "string", pattern: "^[A-Z]{3}$" },
        },
      },
      PaymentInput: {
        type: "object",
        required: ["receivedOn", "amount", "method"],
        properties: {
          receivedOn: date,
          amount: { ...decimal, description: "Gross amount in the invoice currency" },
          amountEur: { ...decimal, description: "Euros credited (gross). Omit to use the ECB rate of that day" },
          feesEur: decimal,
          method: { enum: ["bank_transfer", "card", "other"] },
          bankReference: { type: ["string", "null"] },
          notes: { type: ["string", "null"] },
        },
      },
    },
  },
  paths: {
    "/clients": {
      get: { summary: "List clients", responses: { "200": { description: "Clients" }, ...errors } },
      post: { summary: "Create a client", responses: { "201": { description: "Created" }, ...errors } },
    },
    "/invoices": {
      get: {
        summary: "List invoices and credit notes",
        parameters: [
          { name: "clientId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "status", in: "query", schema: { enum: ["draft", "issued", "sent", "partially_paid", "paid", "overdue", "credited"] } },
          { name: "year", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Invoices with derived status and outstanding amount" }, ...errors },
      },
      post: {
        summary: "Create a draft invoice (e.g. from tracked time)",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/DraftInput" } } } },
        responses: { "201": { description: "Draft created" }, ...errors },
      },
    },
    "/invoices/{id}": { get: { summary: "Get an invoice", parameters: [idParam], responses: { "200": { description: "Invoice" }, ...errors } } },
    "/invoices/{id}/issue": {
      post: {
        summary: "Issue a draft: assigns the next number atomically and freezes the document",
        parameters: [idParam],
        responses: { "200": { description: "Issued" }, ...errors },
      },
    },
    "/invoices/{id}/pdf": {
      get: { summary: "Download the PDF (archived original for issued invoices)", parameters: [idParam], responses: { "200": { description: "PDF", content: { "application/pdf": {} } }, ...errors } },
    },
    "/invoices/{id}/payments": {
      post: {
        summary: "Record a payment received",
        parameters: [idParam],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PaymentInput" } } } },
        responses: { "201": { description: "Recorded" }, ...errors },
      },
    },
    "/projects": {
      get: {
        summary: "List projects",
        parameters: [
          { name: "clientId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "includeArchived", in: "query", schema: { enum: ["true", "false"] } },
        ],
        responses: { "200": { description: "Projects" }, ...errors },
      },
      post: { summary: "Create a project", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProjectInput" } } } }, responses: { "201": { description: "Created" }, ...errors } },
    },
    "/projects/{id}": {
      get: { summary: "Get a project", parameters: [idParam], responses: { "200": { description: "Project" }, ...errors } },
      put: { summary: "Update a project", parameters: [idParam], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProjectInput" } } } }, responses: { "200": { description: "Updated" }, ...errors } },
    },
    "/contracts": {
      get: { summary: "List contracts (volumes)", parameters: [{ name: "clientId", in: "query", schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Contracts, oldest first" }, ...errors } },
      post: { summary: "Set contract terms from a date", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ContractInput" } } } }, responses: { "201": { description: "Created" }, ...errors } },
    },
    "/time/entries": {
      get: {
        summary: "List sessions started in [from, to)",
        parameters: [
          { name: "from", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "to", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "clientId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "projectId", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "unbilled", in: "query", schema: { enum: ["true", "false"] } },
        ],
        responses: { "200": { description: "Sessions" }, ...errors },
      },
      post: { summary: "Record a session", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TimeEntryInput" } } } }, responses: { "201": { description: "Created (ETag: version)" }, ...errors } },
    },
    "/time/entries/{id}": {
      get: { summary: "Get a session", parameters: [idParam], responses: { "200": { description: "Session (ETag: version)" }, ...errors } },
      put: {
        summary: "Create or update a session under this id (sync write); If-Match: the version it is based on",
        parameters: [idParam, { name: "If-Match", in: "header", schema: { type: "string" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/TimeEntryInput" } } } },
        responses: { "200": { description: "Updated" }, "201": { description: "Created" }, ...errors },
      },
      delete: { summary: "Delete a session (a tombstone in the change feed)", parameters: [idParam, { name: "If-Match", in: "header", schema: { type: "string" } }], responses: { "204": { description: "Deleted" }, ...errors } },
    },
    "/time/timer": { get: { summary: "The running session, or null", responses: { "200": { description: "Running session" }, ...errors } } },
    "/time/timer/start": { post: { summary: "Start the timer (the running session stops at the same instant)", responses: { "201": { description: "Started" }, ...errors } } },
    "/time/timer/stop": { post: { summary: "Stop the running session, now or at `at`", responses: { "200": { description: "Stopped" }, ...errors } } },
    "/time/changes": {
      get: {
        summary: "Projects and sessions changed after a cursor (deletions included), for offline clients",
        parameters: [
          { name: "since", in: "query", schema: { type: "integer", minimum: 0 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 1000 } },
        ],
        responses: { "200": { description: "{ projects, entries, cursor, more }" }, ...errors },
      },
    },
    "/time/unbilled": { get: { summary: "Unbilled time per client (hours and value per currency)", responses: { "200": { description: "Unbilled time" }, ...errors } } },
    "/time/budgets": { get: { summary: "Contract volumes in force and their use in the current period", responses: { "200": { description: "Budget usage" }, ...errors } } },
    "/time/invoice": {
      post: {
        summary: "Draft the invoice of a client's unbilled sessions between two days",
        responses: { "201": { description: "{ invoice, report }: report lists billed, excluded and over-volume hours" }, ...errors },
      },
    },
    "/invoices/{id}/sessions": {
      post: { summary: "Link sessions to an invoice that already bills them (freezes them)", parameters: [idParam], responses: { "200": { description: "{ linked }" }, ...errors } },
    },
    "/revenue/ledger": {
      get: {
        summary: "Receipts ledger (livre des recettes) between two dates",
        parameters: [
          { name: "from", in: "query", required: true, schema: date },
          { name: "to", in: "query", required: true, schema: date },
        ],
        responses: { "200": { description: "Ledger entries" }, ...errors },
      },
    },
  },
};

export function GET() {
  return Response.json(spec, { headers: { "Cache-Control": "public, max-age=300" } });
}
