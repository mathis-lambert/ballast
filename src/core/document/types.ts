import type { Language, TaxRegime } from "../tax/regimes";

/**
 * Everything needed to render an invoice, frozen at issuance (the "snapshot").
 * A later change to settings or to the client never alters an issued document.
 * Bump `version` and keep old renderers working if this shape changes.
 */
export interface InvoiceDocument {
  /** 1: the original shape. 2: adds `timesheet` (time-tracked invoices); renderers read both. */
  version: 1 | 2;
  kind: "invoice" | "credit_note";
  number: string | null; // null while drafting
  language: Language;
  issueDate: string;
  serviceDate: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  dueDate: string | null;
  currency: string;
  reference: string | null;
  seller: PartySeller;
  buyer: PartyBuyer;
  lines: DocumentLine[];
  totals: { subtotal: string; vatRate: string; vatAmount: string; total: string };
  tax: { regime: TaxRegime; mentions: { id: string; placement: "vat" | "footer" | "terms"; text: string }[] };
  payment: {
    method: "bank_transfer";
    beneficiary: string;
    bankName: string;
    iban: string;
    bic: string;
    reference: string | null;
    termsText: string;
  };
  notes: string | null;
  creditedInvoice: { number: string; issueDate: string } | null;
  theme: { template: "classic"; accent: string; showWorkOrders: boolean };
  /** Version 2: the sessions billed, printed as an annex when the invoice includes them. */
  timesheet?: Timesheet;
}

/** Billed sessions, in the business time zone, as frozen at issuance. */
export interface Timesheet {
  rows: { date: string; project: string; title: string; hours: string }[];
  totalHours: string;
}

export interface PartySeller {
  name: string;
  /** e.g. "EI" — printed next to the name (required for an entrepreneur individuel). */
  legalStatus: string;
  tradeName: string | null;
  addressLines: string[];
  country: string;
  siren: string | null;
  siret: string | null;
  ape: string | null;
  vatNumber: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  extraLegal: string | null;
}

export interface PartyBuyer {
  name: string;
  addressLines: string[];
  country: string;
  registrationNumber: string | null;
  vatNumber: string | null;
  email: string | null;
}

export interface DocumentLine {
  description: string;
  workOrder: string | null;
  tasks: string[];
  quantity: string;
  unit: "hour" | "day" | "unit";
  unitPrice: string;
  amount: string;
}
