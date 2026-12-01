import { formatDate, monthLabel } from "../dates";
import { formatMoney } from "../money";
import type { InvoiceDocument } from "./types";

/** The parts of a document an email template can use. */
export type EmailTemplateDoc = Pick<InvoiceDocument, "language" | "periodEnd" | "serviceDate" | "issueDate" | "kind" | "number" | "currency" | "dueDate"> & {
  totals: { total: string };
  buyer: { name: string };
  seller: { name: string };
};

export const EMAIL_PLACEHOLDERS = ["documentType", "number", "period", "total", "dueDate", "clientName", "senderName"] as const;

/** Fills {{placeholders}} in an email template. Unknown placeholders are left as-is. */
export function renderEmailTemplate(template: string, doc: EmailTemplateDoc): string {
  const lang = doc.language;
  const periodDate = doc.periodEnd ?? doc.serviceDate ?? doc.issueDate;
  const values: Record<string, string> = {
    documentType: doc.kind === "credit_note" ? (lang === "fr" ? "Avoir" : "Credit note") : lang === "fr" ? "Facture" : "Invoice",
    number: doc.number ?? "",
    period: monthLabel(periodDate.slice(0, 7), lang).replace(/^\w/, (c) => c.toUpperCase()),
    total: formatMoney(doc.totals.total, doc.currency, lang === "fr" ? "fr-FR" : "en-GB"),
    dueDate: doc.dueDate ? formatDate(doc.dueDate, lang) : "",
    clientName: doc.buyer.name,
    senderName: doc.seller.name,
  };
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key: string) => values[key] ?? m);
}
