import { describe, expect, it } from "vitest";
import { buildInvoiceDocument, type BusinessProfileInput, type ClientProfileInput, type DraftInput } from "@/core/document/build";
import { esc, formatIban, renderInvoiceHtml } from "@/core/document/render-html";
import { DEFAULT_MENTIONS } from "@/core/tax/regimes";
import { groupTimeitSessions, parseTimeitCsv } from "@/core/integrations/timeit";

const business: BusinessProfileInput = {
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
  phone: null,
  website: null,
  extraLegal: null,
  bankBeneficiary: "Jane Doe",
  bankName: "Example Bank",
  iban: "FR7600000000000000000000000",
  bic: "EXAMPLEX",
  accentColor: "#111111",
  showWorkOrders: true,
};

const client: ClientProfileInput = {
  legalName: "Acme ApS",
  addressLine1: "Example Allé 1",
  addressLine2: null,
  postalCode: "1000",
  city: "Copenhagen",
  region: null,
  country: "DK",
  registrationNumber: "12345678",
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
  reference: "WO-12",
  taxRegime: "eu_reverse_charge",
  vatRate: "20",
  paymentTermsDays: 30,
  paymentTerms: null,
  notes: null,
  lines: [
    {
      description: "AI & Software Engineering Consultancy",
      workOrder: "WO-12 Agents",
      tasks: "- Built the router\n- Wrote <evals>",
      quantity: "26.64",
      unit: "hour",
      unitPrice: "600",
    },
  ],
  creditedInvoice: null,
};

describe("document", () => {
  it("ignores the VAT rate for regimes without VAT", () => {
    const doc = buildInvoiceDocument(draft, business, client, DEFAULT_MENTIONS);
    expect(doc.totals).toEqual({ subtotal: "15984.00", vatRate: "0", vatAmount: "0.00", total: "15984.00" });
    expect(doc.lines[0]!.tasks).toEqual(["Built the router", "Wrote <evals>"]);
    expect(doc.payment.reference).toBe("INV-2026-002");
    expect(doc.payment.termsText).toMatch(/30 days/);
  });

  it("renders escaped, complete HTML", () => {
    const doc = buildInvoiceDocument(
      { ...draft, notes: '<img src=x onerror="alert(1)">' },
      { ...business, legalName: "Jane <b>Doe</b>" },
      client,
      DEFAULT_MENTIONS,
    );
    const html = renderInvoiceHtml(doc, { fontCss: "" });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>Doe</b>");
    expect(html).toContain("Wrote &lt;evals&gt;");
    expect(html).toContain("15,984.00");
    expect(html).toContain("Article 196");
    expect(html).toContain("FR76 0000");
    expect(html).toContain("Bill to");
  });

  it("refuses unsafe theme values", () => {
    const doc = buildInvoiceDocument(draft, { ...business, accentColor: "red;}</style><script>" }, client, DEFAULT_MENTIONS);
    const html = renderInvoiceHtml(doc, { fontCss: "", logoDataUri: "javascript:alert(1)" });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("javascript:");
  });

  it("escapes helpers", () => {
    expect(esc(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
    expect(formatIban("FR7630006000011234567890189")).toBe("FR76 3000 6000 0112 3456 7890 189");
  });
});

describe("timeit import", () => {
  const csv = [
    "Client,Projet,Activité,Début ISO 8601,Fin ISO 8601,Secondes dans la période,Facturable,Devise d’origine,Tarif horaire,Cotisations %,Impôts %",
    "Acme,Frontend,Dashboard,2026-11-03T09:00:00Z,2026-11-03T11:00:00Z,7200,oui,DKK,600,0,0",
    'Acme,Frontend,"Fix, then ship",2026-11-04T09:00:00Z,2026-11-04T09:30:00Z,1800,oui,DKK,600,0,0',
    "Acme,Agents,'-reranker,2026-11-05T09:00:00Z,2026-11-05T10:00:01Z,3601,oui,DKK,600,0,0",
    "Acme,Agents,Lunch,2026-11-05T12:00:00Z,2026-11-05T13:00:00Z,3600,non,DKK,600,0,0",
  ].join("\r\n");

  it("groups billable sessions per project", () => {
    const groups = groupTimeitSessions(parseTimeitCsv(csv));
    expect(groups).toHaveLength(2);
    const frontend = groups.find((g) => g.project === "Frontend")!;
    expect(frontend.hours).toBe("2.50");
    expect(frontend.tasks).toEqual(["Dashboard", "Fix, then ship"]);
    const agents = groups.find((g) => g.project === "Agents")!;
    expect(agents.hours).toBe("1.00");
    expect(agents.tasks).toEqual(["-reranker"]);
    expect(agents.hourlyRate).toBe("600");
  });

  it("rejects other files", () => {
    expect(() => parseTimeitCsv("a,b\n1,2")).toThrow(/Timeit/);
  });
});
