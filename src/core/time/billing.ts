/**
 * From tracked time to invoice lines: one line per project and rate, the session titles as its
 * tasks, hours rounded once per line, and contract volumes applied (hours past a monthly volume
 * are billed, left out, or reported for the person to decide, as the contract says).
 */
import { dec, sum } from "../money";
import { periodBounds, contractOn, type ContractTerms } from "./contracts";
import { entrySeconds, roundHours, type HourRounding } from "./entries";

export interface BillableEntry {
  id: string;
  clientId: string;
  projectId: string;
  projectName: string;
  title: string;
  startedAt: Date;
  endedAt: Date;
  /** Working day in the business time zone (entryDay: 05:00 to 05:00). */
  day: string;
  hourlyRate: string;
  currency: string;
}

export interface TimeLine {
  description: string;
  workOrder: string;
  tasks: string;
  quantity: string;
  unit: "hour";
  unitPrice: string;
}

export interface OverLimit {
  contractId: string;
  from: string;
  to: string;
  volumeHours: string;
  excessHours: string;
  rule: ContractTerms["overLimit"];
  applied: "included" | "excluded";
}

export interface TimeInvoice {
  lines: TimeLine[];
  /** Sessions the lines bill (wholly or in part): linked to the invoice. */
  entryIds: string[];
  /** Sessions left out entirely: past a volume that is not billed. */
  excludedIds: string[];
  /** Sessions in another currency than the invoice: never mixed in. */
  otherCurrencyIds: string[];
  overLimit: OverLimit[];
  periodStart: string | null;
  periodEnd: string | null;
  totalHours: string;
}

export interface TimeInvoiceOptions {
  currency: string;
  rounding: HourRounding;
  description: string;
  contracts: ContractTerms[];
  /** Seconds of each contract period already billed elsewhere, keyed `${contractId}:${periodStart}`. */
  alreadyUsed?: Record<string, number>;
  /** For contracts whose rule is "ask": the person's answer. Without one, hours are included and reported. */
  overLimit?: "include" | "exclude";
}

export function buildTimeInvoice(entries: BillableEntry[], options: TimeInvoiceOptions): TimeInvoice {
  const inCurrency = entries.filter((e) => e.currency === options.currency);
  const used = new Map<string, number>(Object.entries(options.alreadyUsed ?? {}));
  const excess = new Map<string, { contract: ContractTerms; from: string; to: string; seconds: number; applied: OverLimit["applied"] }>();
  const kept: { entry: BillableEntry; seconds: number }[] = [];

  for (const entry of [...inCurrency].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())) {
    const seconds = entrySeconds(entry);
    const contract = contractOn(options.contracts, entry.clientId, entry.projectId, entry.day);
    if (!contract) {
      kept.push({ entry, seconds });
      continue;
    }
    const bounds = periodBounds(contract.period, entry.day);
    const key = `${contract.id}:${bounds.from}`;
    // Whole seconds from the decimal volume: counting seconds is exact in integers.
    const volume = Number(dec(contract.hours).times("3600").round(0, 1).toFixed());
    const before = used.get(key) ?? 0;
    used.set(key, before + seconds);
    const over = Math.min(seconds, Math.max(0, before + seconds - volume));
    if (over === 0) {
      kept.push({ entry, seconds });
      continue;
    }
    const exclude = contract.overLimit === "not_billable" || (contract.overLimit === "ask" && options.overLimit === "exclude");
    const record = excess.get(key) ?? { contract, ...bounds, seconds: 0, applied: exclude ? "excluded" : "included" };
    record.seconds += over;
    excess.set(key, record);
    const billed = exclude ? seconds - over : seconds;
    if (billed > 0) kept.push({ entry, seconds: billed });
  }

  const groups = new Map<string, { entry: BillableEntry; seconds: number }[]>();
  for (const item of kept) {
    const key = `${item.entry.projectId}\u0000${item.entry.hourlyRate}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const lines: TimeLine[] = [...groups.values()].map((items) => ({
    description: options.description,
    workOrder: items[0]!.entry.projectName,
    tasks: [...new Set(items.map((i) => i.entry.title.trim()).filter(Boolean))].join("\n"),
    quantity: roundHours(sum(items.map((i) => String(i.seconds))), options.rounding),
    unit: "hour",
    unitPrice: items[0]!.entry.hourlyRate,
  }));

  const days = kept.map((k) => k.entry.day).sort();
  const keptIds = new Set(kept.map((k) => k.entry.id));
  return {
    lines,
    entryIds: [...keptIds],
    excludedIds: inCurrency.filter((e) => !keptIds.has(e.id)).map((e) => e.id),
    otherCurrencyIds: entries.filter((e) => e.currency !== options.currency).map((e) => e.id),
    overLimit: [...excess.values()].map((x) => ({
      contractId: x.contract.id,
      from: x.from,
      to: x.to,
      volumeHours: x.contract.hours,
      excessHours: roundHours(x.seconds, "hundredth"),
      rule: x.contract.overLimit,
      applied: x.applied,
    })),
    periodStart: days[0] ?? null,
    periodEnd: days.at(-1) ?? null,
    totalHours: roundHours(sum(kept.map((k) => String(k.seconds))), "hundredth"),
  };
}
