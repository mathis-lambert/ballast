/**
 * Micro-entrepreneur social contributions (URSSAF).
 *
 * Contributions are computed on revenue actually received (encaissements) during the period,
 * not on invoices issued. Bank fees are never deducted. All rates are configurable because they
 * change every year; defaults are the 2026 values for a non-regulated liberal activity (SSI).
 */
import { dec, roundMoney, sum, type DecimalInput } from "../money";
import { addMonths, endOfMonth } from "../dates";

export interface ContributionRate {
  id: string;
  label: string;
  /** Percentage, e.g. "25.6". */
  rate: string;
  enabled: boolean;
}

export const DEFAULT_CONTRIBUTION_RATES: ContributionRate[] = [
  { id: "social", label: "Social contributions (SSI, liberal activity)", rate: "25.6", enabled: true },
  { id: "cfp", label: "Training contribution (CFP)", rate: "0.2", enabled: true },
  { id: "vl", label: "Income tax withholding (versement libératoire)", rate: "2.2", enabled: false },
];

export function estimateContributions(revenueEur: DecimalInput, rates: ContributionRate[]) {
  const items = rates
    .filter((r) => r.enabled)
    .map((r) => ({ id: r.id, label: r.label, rate: r.rate, amount: roundMoney(dec(revenueEur).times(dec(r.rate)).div("100"), "EUR").toFixed(2) }));
  return { items, total: sum(items.map((i) => i.amount)).toFixed(2) };
}

export type DeclarationFrequency = "monthly" | "quarterly";

/** Deadline of the declaration covering `period` (YYYY-MM for monthly, YYYY-Qn for quarterly). */
export function urssafDeadline(period: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (quarter) {
    const lastMonth = `${quarter[1]}-${String(Number(quarter[2]) * 3).padStart(2, "0")}`;
    return endOfMonth(`${addMonths(lastMonth, 1)}-01`);
  }
  return endOfMonth(`${addMonths(period, 1)}-01`);
}

export function quarterOf(month: string): string {
  const m = Number(month.slice(5, 7));
  return `${month.slice(0, 4)}-Q${Math.ceil(m / 3)}`;
}
