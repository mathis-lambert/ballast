/**
 * Renders sample invoices to PDF for template work, without a database.
 *   npm run pdf:sample -- ./out        → out/sample.pdf and out/sample-long.pdf (multi-page)
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildInvoiceDocument, type DraftInput } from "../src/core/document/build";
import { DEFAULT_MENTIONS } from "../src/core/tax/regimes";
import { renderInvoicePdf } from "../src/server/pdf";

process.env.DATABASE_URL ??= "postgres://unused/unused";
const out = process.argv[2] ?? "./out";
await mkdir(out, { recursive: true });

const business = {
  legalName: "Jane Doe",
  legalStatus: "EI",
  tradeName: null,
  addressLine1: "1 rue de l'Exemple",
  addressLine2: null,
  postalCode: "75001",
  city: "Paris",
  country: "FR",
  siren: "123456789",
  siret: "12345678900012",
  ape: "6201Z",
  vatNumber: "FR00123456789",
  email: "jane@example.com",
  phone: "+33 6 00 00 00 00",
  website: "example.com",
  extraLegal: null,
  bankBeneficiary: "Jane Doe",
  bankName: "Example Bank",
  iban: "FR7630006000011234567890189",
  bic: "AGRIFRPP",
  accentColor: "#111111",
  showWorkOrders: true,
};
const client = {
  legalName: "Acme Systems ApS",
  addressLine1: "Example Allé 60A, st.",
  addressLine2: null,
  postalCode: "1820",
  city: "Frederiksberg C",
  region: null,
  country: "DK",
  registrationNumber: "CVR 12345678",
  vatNumber: "DK12345678",
  billingEmail: "billing@example.com",
};
const draft: DraftInput = {
  kind: "invoice",
  number: "INV-2026-002",
  language: "en",
  issueDate: "2026-11-30",
  serviceDate: "2026-11-30",
  periodStart: "2026-11-01",
  periodEnd: "2026-11-30",
  dueDate: "2026-12-30",
  currency: "DKK",
  reference: null,
  taxRegime: "eu_reverse_charge",
  vatRate: "0",
  paymentTermsDays: 30,
  paymentTerms: null,
  notes: null,
  creditedInvoice: null,
  lines: [
    {
      description: "AI & Software Engineering Consultancy",
      workOrder: "WO-07 Agent platform",
      tasks: "Built the retrieval router\nAdded an evaluation harness for agents\nIntegrated the expense webhook",
      quantity: "18.5",
      unit: "hour",
      unitPrice: "600",
    },
    {
      description: "AI & Software Engineering Consultancy",
      workOrder: "WO-09 Data pipeline",
      tasks: "Reviewed ingestion jobs\nFixed timezone handling in exports",
      quantity: "8.14",
      unit: "hour",
      unitPrice: "600",
    },
  ],
};

const doc = buildInvoiceDocument(draft, business, client, DEFAULT_MENTIONS);
await writeFile(path.join(out, "sample.pdf"), await renderInvoicePdf(doc));

const long = buildInvoiceDocument(
  {
    ...draft,
    lines: Array.from({ length: 14 }, (_, i) => ({
      ...draft.lines[i % 2]!,
      workOrder: `WO-${String(i + 1).padStart(2, "0")} Workstream ${i + 1}`,
      tasks: Array.from({ length: 4 + (i % 5) }, (_, j) => `Task ${j + 1} of workstream ${i + 1}`).join("\n"),
    })),
    notes: "Hours above the monthly cap were approved by email on 12 November 2026.",
  },
  business,
  client,
  DEFAULT_MENTIONS,
);
await writeFile(path.join(out, "sample-long.pdf"), await renderInvoicePdf(long));

// Time-tracked invoice with its timesheet annex (document version 2).
const days = Array.from({ length: 18 }, (_, i) => `2026-11-${String(3 + i).padStart(2, "0")}`);
const timesheet = {
  rows: days.map((date, i) => ({ date, project: i % 3 ? "Ellie" : "Frontend", title: i % 4 ? `Agents: step ${i + 1}` : "", hours: ((i % 5) + 1.5).toFixed(2) })),
  totalHours: days.reduce((total, _, i) => total + (i % 5) + 1.5, 0).toFixed(2),
};
await writeFile(path.join(out, "sample-timesheet.pdf"), await renderInvoicePdf({ ...doc, version: 2, timesheet }));
console.info(`Written to ${out}`);
process.exit(0);
