/**
 * DES — Déclaration européenne de services.
 *
 * Every month in which VAT on an intra-EU B2B service became chargeable in the customer's
 * state, the provider declares, per customer VAT number, the taxable value in euros.
 *
 * - Period: month of chargeability. For a service completed (or a billing period ended) on
 *   31 October, that is October, regardless of when it is paid.
 * - Conversion: last ECB reference rate known on the chargeability date.
 * - Amounts: whole euros. Rounding is applied to each customer's total.
 * - Deadline: 10th working day of the following month.
 */
import { nthWorkingDay, addMonths } from "../dates";
import { dec, roundToUnit, sum, type DecimalInput } from "../money";

export interface DesSourceDocument {
  documentId: string;
  number: string;
  kind: "invoice" | "credit_note";
  customerName: string;
  customerVatNumber: string;
  /** Chargeability date (ISO), normally the service completion date. */
  chargeableOn: string;
  currency: string;
  /** Taxable amount excluding VAT in the document currency (negative for credit notes). */
  amount: DecimalInput;
  /** ECB reference rate: units of the document currency per 1 EUR (e.g. 7.4735 DKK). */
  ecbRate: DecimalInput | null;
  ecbRateDate: string | null;
}

export interface DesDocumentLine {
  documentId: string;
  number: string;
  kind: "invoice" | "credit_note";
  amount: string;
  currency: string;
  rate: string | null;
  rateDate: string | null;
  amountEur: string | null;
}

export interface DesLine {
  customerVatNumber: string;
  customerName: string;
  /** Exact sum before rounding, kept for the audit trail. */
  exactEur: string;
  /** Value to type in the declaration. */
  valueEur: string;
  documents: DesDocumentLine[];
}

export interface DesSummary {
  period: string; // YYYY-MM
  lines: DesLine[];
  totalEur: string;
  missingRates: string[]; // document numbers without a rate
}

/** Chargeability date of a document: the service date (end of the billing period), else the issue date. */
export function chargeableOn(doc: { serviceDate: string | null; periodEnd: string | null; issueDate: string }): string {
  return doc.serviceDate ?? doc.periodEnd ?? doc.issueDate;
}

export function desPeriodOf(chargeableOn: string): string {
  return chargeableOn.slice(0, 7);
}

export function desDeadline(period: string, options = { excludeSaturday: false }): string {
  return nthWorkingDay(addMonths(period, 1), 10, options);
}

/** Converts an amount using an ECB quote (units of foreign currency per 1 EUR). */
export function toEur(amount: DecimalInput, currency: string, ecbRate: DecimalInput | null): string | null {
  if (currency === "EUR") return dec(amount).toFixed(2);
  if (ecbRate === null) return null;
  return dec(amount).div(dec(ecbRate)).round(2, 1).toFixed(2);
}

export function aggregateDes(period: string, documents: DesSourceDocument[]): DesSummary {
  const inPeriod = documents.filter((d) => desPeriodOf(d.chargeableOn) === period);
  const byVat = new Map<string, DesSourceDocument[]>();
  for (const doc of inPeriod) {
    const key = doc.customerVatNumber.replace(/\s/g, "").toUpperCase();
    byVat.set(key, [...(byVat.get(key) ?? []), doc]);
  }

  const missingRates: string[] = [];
  const lines: DesLine[] = [...byVat.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([vat, docs]) => {
      const documentLines: DesDocumentLine[] = docs.map((d) => {
        const amountEur = toEur(d.amount, d.currency, d.ecbRate);
        if (amountEur === null) missingRates.push(d.number);
        return {
          documentId: d.documentId,
          number: d.number,
          kind: d.kind,
          amount: dec(d.amount).toFixed(2),
          currency: d.currency,
          rate: d.ecbRate === null ? null : dec(d.ecbRate).toFixed(),
          rateDate: d.ecbRateDate,
          amountEur,
        };
      });
      const exact = sum(documentLines.map((l) => l.amountEur ?? "0"));
      return {
        customerVatNumber: vat,
        customerName: docs[0]!.customerName,
        exactEur: exact.toFixed(2),
        valueEur: roundToUnit(exact).toFixed(0),
        documents: documentLines,
      };
    });

  return {
    period,
    lines,
    totalEur: sum(lines.map((l) => l.valueEur)).toFixed(0),
    missingRates,
  };
}

export function desCsv(summary: DesSummary): string {
  const header = ["period", "customer_vat_number", "customer_name", "value_eur", "exact_eur", "documents"];
  const rows = summary.lines.map((l) => [
    summary.period,
    l.customerVatNumber,
    l.customerName,
    l.valueEur,
    l.exactEur,
    l.documents.map((d) => `${d.number} ${d.amount} ${d.currency} @${d.rate ?? "?"} (${d.rateDate ?? "?"})`).join(" | "),
  ]);
  return toCsv([header, ...rows]);
}

/** RFC 4180 CSV, with formula-injection protection for spreadsheet apps. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
    return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
