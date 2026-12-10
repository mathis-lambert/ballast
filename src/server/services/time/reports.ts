/**
 * Readings over tracked time: what is not invoiced yet, and how much of each contract volume the
 * current period has used.
 */
import { sum } from "@/core/money";
import { todayIn } from "@/core/dates";
import { budgetUsage, periodBounds, type BudgetUsage } from "@/core/time/contracts";
import { entryDay, entrySeconds, hoursOf } from "@/core/time/entries";
import type { DbOrTx } from "../../db/client";
import { getPreferences } from "../workspace/settings";
import { contractTerms, listContracts } from "./contracts";
import { listEntries, type EntryFilters } from "./entries";

export interface UnbilledByClient {
  clientId: string;
  clientName: string;
  hours: string;
  /** Value per currency (sessions keep their own rate and currency). */
  value: Record<string, string>;
  sessions: number;
  from: string;
  to: string;
}

/** Finished, billable sessions no invoice holds yet, per client. */
export async function unbilledTime(db: DbOrTx, options: { clientId?: string } = {}): Promise<UnbilledByClient[]> {
  const [rows, prefs] = await Promise.all([listEntries(db, { unbilled: true, clientId: options.clientId }), getPreferences(db)]);
  const byClient = new Map<string, typeof rows>();
  for (const r of rows) byClient.set(r.clientId, [...(byClient.get(r.clientId) ?? []), r]);
  return [...byClient.values()].map((list) => {
    const seconds = list.map((r) => entrySeconds(r.entry));
    const value: Record<string, string> = {};
    for (const [i, r] of list.entries()) {
      value[r.entry.currency] = sum([value[r.entry.currency] ?? "0", hoursOf(seconds[i]!).times(r.entry.hourlyRate)]).round(2, 1).toFixed(2);
    }
    const days = list.map((r) => entryDay(r.entry, prefs.timezone)).sort();
    return {
      clientId: list[0]!.clientId,
      clientName: list[0]!.clientName,
      hours: hoursOf(sum(seconds.map(String))).round(2, 1).toFixed(2),
      value,
      sessions: list.length,
      from: days[0]!,
      to: days.at(-1)!,
    };
  });
}

/**
 * Sessions whose civil day (business time zone) falls within `days`. The query window is widened
 * by a day on each side, since a local day starts and ends at other UTC hours; the filter is exact.
 */
export async function entriesOnDays(db: DbOrTx, days: { from: string; to: string }, timeZone: string, filters: Omit<EntryFilters, "from" | "to"> = {}) {
  const rows = await listEntries(db, {
    ...filters,
    from: new Date(Date.parse(`${days.from}T00:00:00Z`) - 86_400_000),
    to: new Date(Date.parse(`${days.to}T00:00:00Z`) + 2 * 86_400_000),
  });
  return rows.filter((r) => {
    const d = entryDay(r.entry, timeZone);
    return d >= days.from && d <= days.to;
  });
}

/** Every contract in force on `day` (default today), with the usage of the period containing it. */
export async function budgetUsages(db: DbOrTx, options: { clientId?: string; day?: string } = {}): Promise<(BudgetUsage & { clientId: string; projectId: string | null })[]> {
  const prefs = await getPreferences(db);
  const day = options.day ?? todayIn(prefs.timezone);
  const contracts = (await listContracts(db, { clientId: options.clientId, activeOn: day })).map(contractTerms);
  return Promise.all(
    contracts.map(async (c) => {
      const bounds = periodBounds(c.period, day);
      const rows = await entriesOnDays(db, bounds, prefs.timezone, { clientId: c.clientId, projectId: c.projectId ?? undefined });
      const seconds = rows.filter((r) => r.entry.billable).map((r) => entrySeconds(r.entry));
      return { ...budgetUsage(c, bounds, seconds), clientId: c.clientId, projectId: c.projectId };
    }),
  );
}
