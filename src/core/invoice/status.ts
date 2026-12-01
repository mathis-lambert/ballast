import { compare, dec, sum, ZERO, type DecimalInput } from "../money";

export const INVOICE_STATUSES = [
  "draft",
  "issued",
  "sent",
  "partially_paid",
  "paid",
  "overdue",
  "credited",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** Issued and not settled: awaiting (part of) its payment. */
export const OPEN_STATUSES: readonly InvoiceStatus[] = ["issued", "sent", "partially_paid", "overdue"];
export const isOpen = (status: InvoiceStatus): boolean => OPEN_STATUSES.includes(status);

export interface StatusInput {
  state: "draft" | "issued";
  kind: "invoice" | "credit_note";
  total: DecimalInput;
  dueDate: string | null;
  sentAt: Date | string | null;
  /** Amounts received, in the invoice currency. */
  payments: DecimalInput[];
  /** Totals of issued credit notes referencing this invoice (negative values). */
  credits: DecimalInput[];
  /** ISO date (YYYY-MM-DD) of "today" in the business time zone. */
  today: string;
}

/**
 * Status is derived, never stored: storing it would let it drift from payments and credit notes.
 * Order matters: a fully credited invoice is "credited" even if it was partly paid.
 */
export function deriveStatus(input: StatusInput): InvoiceStatus {
  if (input.state === "draft") return "draft";
  if (input.kind === "credit_note") return input.sentAt ? "sent" : "issued";

  const total = dec(input.total);
  const credited = sum(input.credits).abs();
  if (compare(credited, ZERO) > 0 && compare(credited, total) >= 0) return "credited";

  const due = total.minus(credited);
  const paid = sum(input.payments);
  if (compare(paid, due) >= 0) return "paid";
  if (input.dueDate && input.dueDate < input.today) return "overdue";
  if (compare(paid, ZERO) > 0) return "partially_paid";
  return input.sentAt ? "sent" : "issued";
}

export function outstanding(input: Pick<StatusInput, "total" | "payments" | "credits">): string {
  const due = dec(input.total).minus(sum(input.credits).abs());
  const rest = due.minus(sum(input.payments));
  return rest.lt(ZERO) ? "0" : rest.toFixed();
}
