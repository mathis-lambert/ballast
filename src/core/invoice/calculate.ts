import { dec, multiply, roundMoney, sum, toMoneyString, type DecimalInput } from "../money";

export interface LineInput {
  quantity: DecimalInput;
  unitPrice: DecimalInput;
}

export interface Totals {
  /** Per-line amounts, rounded to the currency's minor unit. */
  lines: string[];
  subtotal: string;
  vatAmount: string;
  total: string;
}

/**
 * Computes invoice totals.
 *
 * - Each line amount is quantity × unit price, rounded half-up to the currency's minor unit.
 * - The subtotal is the exact sum of rounded line amounts (what the reader can re-add on paper).
 * - VAT is computed once on the subtotal (French practice for a single rate) and rounded.
 * - `sign` = -1 produces a credit note with negative amounts.
 */
export function calculateTotals(
  lines: LineInput[],
  options: { currency: string; vatRate: DecimalInput; sign?: 1 | -1 },
): Totals {
  const { currency, vatRate } = options;
  const sign = options.sign ?? 1;
  const lineAmounts = lines.map((line) => roundMoney(multiply(line.quantity, line.unitPrice), currency).times(String(sign)));
  const subtotal = sum(lineAmounts);
  const vat = roundMoney(subtotal.times(dec(vatRate)).div("100"), currency);
  const total = subtotal.plus(vat);
  return {
    lines: lineAmounts.map((a) => toMoneyString(a, currency)),
    subtotal: toMoneyString(subtotal, currency),
    vatAmount: toMoneyString(vat, currency),
    total: toMoneyString(total, currency),
  };
}
