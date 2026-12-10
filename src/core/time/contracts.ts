/**
 * Contract volumes (e.g. 40 hours a month at a client): which period a day falls in, which
 * contract applies on a day, and how much of its volume is used.
 */
import { addDays, endOfMonth } from "../dates";
import { dec, sum, type Decimal } from "../money";

export type ContractPeriod = "week" | "month" | "quarter";

export interface ContractTerms {
  id: string;
  clientId: string;
  projectId: string | null;
  hours: string;
  period: ContractPeriod;
  startsOn: string;
  endsOn: string | null;
  hourlyRate: string | null;
  currency: string | null;
  overLimit: "billable" | "not_billable" | "ask";
  warnAtPercent: number;
}

/** First and last day of the contract period containing `day` (weeks start on Monday). */
export function periodBounds(period: ContractPeriod, day: string): { from: string; to: string } {
  if (period === "week") {
    const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
    const from = addDays(day, -weekday);
    return { from, to: addDays(from, 6) };
  }
  if (period === "quarter") {
    const month = Number(day.slice(5, 7));
    const first = String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, "0");
    const last = String(Math.floor((month - 1) / 3) * 3 + 3).padStart(2, "0");
    return { from: `${day.slice(0, 4)}-${first}-01`, to: endOfMonth(`${day.slice(0, 4)}-${last}-01`) };
  }
  return { from: `${day.slice(0, 7)}-01`, to: endOfMonth(day) };
}

/** The contract in force on `day` for a session of `projectId`: one specific to the project wins over the client's. */
export function contractOn<C extends ContractTerms>(contracts: C[], clientId: string, projectId: string, day: string): C | null {
  const active = contracts.filter((c) => c.clientId === clientId && c.startsOn <= day && (c.endsOn === null || c.endsOn >= day));
  const latest = (list: C[]) => list.sort((a, b) => b.startsOn.localeCompare(a.startsOn))[0] ?? null;
  return latest(active.filter((c) => c.projectId === projectId)) ?? latest(active.filter((c) => c.projectId === null));
}

export interface BudgetUsage {
  contractId: string;
  from: string;
  to: string;
  volumeHours: string;
  usedHours: string;
  remainingHours: string;
  /** Used share of the volume, in percent (two decimals). */
  percent: string;
  state: "ok" | "warn" | "over";
}

/** How much of a contract's volume the given billable seconds use over one period. */
export function budgetUsage(contract: ContractTerms, bounds: { from: string; to: string }, billableSeconds: number[]): BudgetUsage {
  const used: Decimal = sum(billableSeconds.map(String)).div("3600");
  const volume = dec(contract.hours);
  const percent = used.div(volume).times("100");
  const state = used.gt(volume) ? "over" : percent.gte(String(contract.warnAtPercent)) ? "warn" : "ok";
  return {
    contractId: contract.id,
    from: bounds.from,
    to: bounds.to,
    volumeHours: volume.toFixed(2),
    usedHours: used.round(2, 1).toFixed(2),
    remainingHours: (volume.gt(used) ? volume.minus(used) : dec("0")).round(2, 1).toFixed(2),
    percent: percent.round(2, 1).toFixed(2),
    state,
  };
}
