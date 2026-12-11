/**
 * A period of tracked time (a week or a month) read for the Time page: totals, the value the hours
 * generate at their frozen rates, the split per client and per day, what is left to invoice, contract
 * volumes and, for a period in progress, where it ends at the current pace.
 */
import { inArray } from "drizzle-orm";
import { dec, sum } from "@/core/money";
import { toEur } from "@/core/compliance/des";
import { budgetUsage, contractOn, periodBounds, type BudgetUsage } from "@/core/time/contracts";
import { entryDay, entrySeconds, hoursOf, roundHours } from "@/core/time/entries";
import { paceOf, type Pace } from "@/core/time/pace";
import type { DbOrTx } from "../../db/client";
import { invoices } from "../../db/schema";
import { clientLabel, listClients } from "../clients/clients";
import { ecbRateOn } from "../invoicing/fx";
import { contractTerms, listContracts } from "./contracts";
import { entriesOnDays } from "./reports";

type Value = Record<string, string>;

function addValue(into: Value, currency: string, amount: string) {
  into[currency] = sum([into[currency] ?? "0", amount]).toFixed(4);
}
const rounded = (v: Value): Value => Object.fromEntries(Object.entries(v).map(([c, a]) => [c, dec(a).round(2, 1).toFixed(2)]));

interface ClientPeriod {
  clientId: string;
  name: string;
  logo: string | null;
  seconds: number;
  billableSeconds: number;
  value: Value;
  /** Billable, finished sessions no invoice holds. */
  unbilled: { seconds: number; from: string; to: string } | null;
  /** Held by a draft: invoiced once it is issued. */
  draft: { invoiceId: string } | null;
  issuedSeconds: number;
  projects: { id: string; name: string; color: string; seconds: number }[];
  /** The contract volume of the period the last day falls in, and where it ends at this pace. */
  budget: (BudgetUsage & { projectedHours: string | null }) | null;
  timesheetAnnex: boolean;
}

interface DayPeriod {
  day: string;
  seconds: number;
  projects: { id: string; name: string; clientName: string; color: string; seconds: number }[];
}

export async function periodReport(db: DbOrTx, period: { from: string; to: string }, timeZone: string, today: string, now = new Date()) {
  const [rows, clients, contracts] = await Promise.all([
    entriesOnDays(db, period, timeZone),
    listClients(db, { includeArchived: true }),
    listContracts(db).then((list) => list.map(contractTerms)),
  ]);
  const invoiceIds = [...new Set(rows.map((r) => r.entry.invoiceId).filter((id): id is string => !!id))];
  const states = new Map(
    invoiceIds.length ? (await db.select({ id: invoices.id, state: invoices.state }).from(invoices).where(inArray(invoices.id, invoiceIds))).map((i) => [i.id, i.state]) : [],
  );
  const clientById = new Map(clients.map((c) => [c.id, c]));

  const byClient = new Map<string, ClientPeriod>();
  const byDay = new Map<string, DayPeriod>();
  const total = { seconds: 0, billableSeconds: 0, value: {} as Value, unbilledSeconds: 0, unbilledValue: {} as Value };

  for (const { entry, projectName, projectColor, clientId } of rows) {
    const seconds = entrySeconds(entry, now);
    const day = entryDay(entry, timeZone);
    const amount = hoursOf(seconds).times(entry.hourlyRate).toFixed(4);
    const client = clientById.get(clientId);
    let c = byClient.get(clientId);
    if (!c) {
      c = {
        clientId,
        name: client ? clientLabel(client) : "",
        logo: client?.logoFileId ?? null,
        seconds: 0,
        billableSeconds: 0,
        value: {},
        unbilled: null,
        draft: null,
        issuedSeconds: 0,
        projects: [],
        budget: null,
        timesheetAnnex: client?.timesheetAnnex ?? false,
      };
      byClient.set(clientId, c);
    }
    c.seconds += seconds;
    total.seconds += seconds;
    let p = c.projects.find((x) => x.id === entry.projectId);
    if (!p) c.projects.push((p = { id: entry.projectId, name: projectName, color: projectColor, seconds: 0 }));
    p.seconds += seconds;

    let d = byDay.get(day);
    if (!d) byDay.set(day, (d = { day, seconds: 0, projects: [] }));
    d.seconds += seconds;
    let dp = d.projects.find((x) => x.id === entry.projectId);
    if (!dp) d.projects.push((dp = { id: entry.projectId, name: projectName, clientName: c.name, color: projectColor, seconds: 0 }));
    dp.seconds += seconds;

    if (!entry.billable) continue;
    c.billableSeconds += seconds;
    total.billableSeconds += seconds;
    addValue(c.value, entry.currency, amount);
    addValue(total.value, entry.currency, amount);
    const state = entry.invoiceId ? states.get(entry.invoiceId) : null;
    if (!entry.invoiceId && entry.endedAt) {
      c.unbilled ??= { seconds: 0, from: day, to: day };
      c.unbilled.seconds += seconds;
      if (day < c.unbilled.from) c.unbilled.from = day;
      if (day > c.unbilled.to) c.unbilled.to = day;
      total.unbilledSeconds += seconds;
      addValue(total.unbilledValue, entry.currency, amount);
    } else if (state === "draft") {
      c.draft ??= { invoiceId: entry.invoiceId! };
    } else if (state === "issued") c.issuedSeconds += seconds;
  }

  // Volumes: the client-wide contract in force on the last day of the period that has passed
  // (project volumes show on the Projects page). Read in parallel, one query per contract period.
  const reference = today < period.to ? (today < period.from ? period.from : today) : period.to;
  await Promise.all(
    [...byClient.values()].map(async (c) => {
      const contract = contractOn(contracts, c.clientId, "", reference);
      if (!contract) return;
      const bounds = periodBounds(contract.period, reference);
      const inBounds = bounds.from === period.from && bounds.to === period.to ? rows : await entriesOnDays(db, bounds, timeZone, { clientId: c.clientId });
      const seconds = inBounds.filter((r) => r.clientId === c.clientId && r.entry.billable).map((r) => entrySeconds(r.entry, now));
      const pace = paceOf(bounds, today, seconds.reduce((a, b) => a + b, 0), {});
      c.budget = { ...budgetUsage(contract, bounds, seconds), projectedHours: pace ? roundHours(pace.projectedSeconds, "hundredth") : null };
    }),
  );

  // One figure across currencies: euros at today's ECB rate (sessions keep their own currency).
  const currencies = Object.keys(total.value);
  const rates = new Map<string, string | null>();
  await Promise.all(currencies.map(async (cur) => rates.set(cur, await ecbRateOn(db, cur, today).then((r) => r.rate, () => null))));
  const inEur = (v: Value) => {
    const parts = Object.entries(v).map(([cur, amount]) => toEur(amount, cur, rates.get(cur) ?? null));
    return parts.some((x) => x === null) ? null : sum(parts as string[]).round(2, 1).toFixed(2);
  };

  const pace: Pace | null = paceOf(period, today, total.billableSeconds, total.value);
  const clientsOut = [...byClient.values()]
    .map((c) => ({ ...c, value: rounded(c.value), valueEur: inEur(c.value), projects: c.projects.sort((a, b) => b.seconds - a.seconds) }))
    .sort((a, b) => b.seconds - a.seconds);

  return {
    total: {
      seconds: total.seconds,
      billableSeconds: total.billableSeconds,
      value: rounded(total.value),
      valueEur: inEur(total.value),
      unbilledSeconds: total.unbilledSeconds,
      unbilledValue: rounded(total.unbilledValue),
      unbilledEur: inEur(total.unbilledValue),
    },
    pace: pace && { ...pace, projectedEur: inEur(pace.projectedValue) },
    clients: clientsOut,
    days: [...byDay.values()].map((d) => ({ ...d, projects: d.projects.sort((a, b) => b.seconds - a.seconds) })),
    /** Each session with the state of the invoice holding it, if any. */
    rows: rows.map((r) => ({ ...r, invoiceState: r.entry.invoiceId ? (states.get(r.entry.invoiceId) ?? null) : null })),
  };
}
export type PeriodReport = Awaited<ReturnType<typeof periodReport>>;
