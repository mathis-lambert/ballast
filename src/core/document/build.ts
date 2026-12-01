/**
 * Builds the renderable document from a draft and the current profiles.
 * Called for the live preview (with the draft values) and at issuance, where its output is
 * frozen as the invoice snapshot.
 */
import { calculateTotals } from "../invoice/calculate";
import { REGIME_RULES, resolveMentions, type Language, type LegalMention, type TaxRegime } from "../tax/regimes";
import { defaultPaymentTerms } from "./labels";
import type { InvoiceDocument } from "./types";

export interface BusinessProfileInput {
  legalName: string;
  legalStatus: string;
  tradeName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  city: string;
  country: string;
  siren: string | null;
  siret: string | null;
  ape: string | null;
  vatNumber: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  extraLegal: string | null;
  bankBeneficiary: string;
  bankName: string;
  iban: string;
  bic: string;
  accentColor: string;
  showWorkOrders: boolean;
}

export interface ClientProfileInput {
  legalName: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  city: string;
  region: string | null;
  country: string;
  registrationNumber: string | null;
  vatNumber: string | null;
  billingEmail: string | null;
}

export interface DraftLineInput {
  description: string;
  workOrder: string | null;
  /** One task per line of text. */
  tasks: string;
  quantity: string;
  unit: "hour" | "day" | "unit";
  unitPrice: string;
}

export interface DraftInput {
  kind: "invoice" | "credit_note";
  number: string | null;
  language: Language;
  issueDate: string;
  serviceDate: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  dueDate: string | null;
  currency: string;
  reference: string | null;
  taxRegime: TaxRegime;
  vatRate: string;
  paymentTermsDays: number;
  paymentTerms: string | null;
  notes: string | null;
  lines: DraftLineInput[];
  creditedInvoice: { number: string; issueDate: string } | null;
}

export function splitTasks(tasks: string): string[] {
  return tasks
    .split(/\r?\n/)
    .map((t) => t.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function addressLines(line1: string, line2: string | null, postalCode: string, city: string, region?: string | null) {
  return [line1, line2, [postalCode, city].filter(Boolean).join(" "), region].filter(
    (l): l is string => typeof l === "string" && l.trim() !== "",
  );
}

export function buildInvoiceDocument(
  draft: DraftInput,
  business: BusinessProfileInput,
  client: ClientProfileInput,
  mentions: LegalMention[],
): InvoiceDocument {
  const vatRate = REGIME_RULES[draft.taxRegime].chargesVat ? draft.vatRate || "0" : "0";
  const totals = calculateTotals(draft.lines, {
    currency: draft.currency,
    vatRate,
    sign: draft.kind === "credit_note" ? -1 : 1,
  });

  return {
    version: 1,
    kind: draft.kind,
    number: draft.number,
    language: draft.language,
    issueDate: draft.issueDate,
    serviceDate: draft.serviceDate,
    periodStart: draft.periodStart,
    periodEnd: draft.periodEnd,
    dueDate: draft.dueDate,
    currency: draft.currency,
    reference: draft.reference,
    seller: {
      name: business.legalName,
      legalStatus: business.legalStatus,
      tradeName: business.tradeName,
      addressLines: addressLines(business.addressLine1, business.addressLine2, business.postalCode, business.city),
      country: business.country,
      siren: business.siren,
      siret: business.siret,
      ape: business.ape,
      vatNumber: business.vatNumber,
      email: business.email,
      phone: business.phone,
      website: business.website,
      extraLegal: business.extraLegal,
    },
    buyer: {
      name: client.legalName,
      addressLines: addressLines(client.addressLine1, client.addressLine2, client.postalCode, client.city, client.region),
      country: client.country,
      registrationNumber: client.registrationNumber,
      vatNumber: client.vatNumber,
      email: client.billingEmail,
    },
    lines: draft.lines.map((l, i) => ({
      description: l.description,
      workOrder: l.workOrder,
      tasks: splitTasks(l.tasks),
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unitPrice,
      amount: totals.lines[i]!,
    })),
    totals: { subtotal: totals.subtotal, vatRate, vatAmount: totals.vatAmount, total: totals.total },
    tax: {
      regime: draft.taxRegime,
      mentions: resolveMentions(mentions, { regime: draft.taxRegime, b2b: true, language: draft.language }),
    },
    payment: {
      method: "bank_transfer",
      beneficiary: business.bankBeneficiary,
      bankName: business.bankName,
      iban: business.iban,
      bic: business.bic,
      reference: draft.number,
      termsText: draft.paymentTerms?.trim() || defaultPaymentTerms(draft.paymentTermsDays, draft.language),
    },
    notes: draft.notes?.trim() || null,
    creditedInvoice: draft.creditedInvoice,
    theme: { template: "classic", accent: business.accentColor, showWorkOrders: business.showWorkOrders },
  };
}
