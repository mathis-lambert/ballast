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
      "Integration API for a self-hosted " + BRAND.name + " instance. Authenticate with `Authorization: Bearer " + TOKEN_PREFIX.apiToken + "_…` (Settings → API). Permissions: read, write (drafts, clients, payments), issue (assign definitive numbers). Issued invoices are immutable; corrections go through credit notes in the app.",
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
