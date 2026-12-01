/**
 * Revenue views. Two different notions that must never be mixed:
 * - invoiced revenue: issued invoices minus credit notes, by issue date (accrual view);
 * - received revenue: payments by date received, in euros (what URSSAF taxes for micro-entreprises).
 */
import { isOpen } from "@/core/invoice/status";
import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { estimateContributions, quarterOf, urssafDeadline } from "@/core/compliance/urssaf";
import { desDeadline, toEur, chargeableOn, desPeriodOf } from "@/core/compliance/des";
import { ecbRateOn } from "../invoicing/fx";
import { addMonths, endOfMonth, todayIn } from "@/core/dates";
import { dec, formatMoney, sum } from "@/core/money";
import { REGIME_RULES } from "@/core/tax/regimes";
import type { DbOrTx } from "../../db/client";
import { UserError } from "../../errors";
import { clients, desDeclarations, invoices, payments, urssafDeclarations } from "../../db/schema";
import { getBusinessProfile, getPreferences } from "../workspace/settings";
import { listInvoices } from "../invoicing/invoices";

export interface LedgerEntry {
  paymentId: string;
  receivedOn: string;
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  nature: string;
  method: string;
  amount: string;
  currency: string;
  amountEur: string;
  eurSource: string;
  ecbRate: string | null;
  ecbRateDate: string | null;
  feesEur: string;
  bankReference: string | null;
  /** The URSSAF declaration that included it, once filed (see payments.urssafPeriod). */
  urssafPeriod: string | null;
}

/** Livre des recettes: chronological list of receipts. */
export async function ledger(db: DbOrTx, from: string, to: string): Promise<LedgerEntry[]> {
  return ledgerWhere(db, and(gte(payments.receivedOn, from), lte(payments.receivedOn, to))!);
}

async function ledgerWhere(db: DbOrTx, where: SQL): Promise<LedgerEntry[]> {
  const rows = await db
    .select({
      p: payments,
      number: invoices.number,
      // From the issued document, only what the ledger shows (not the whole snapshot).
      buyerName: sql<string | null>`${invoices.snapshot}->'buyer'->>'name'`,
      lineDescriptions: sql<string[] | null>`jsonb_path_query_array(${invoices.snapshot}, '$.lines[*].description')`,
      clientName: clients.legalName,
    })
    .from(payments)
    .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(where)
    .orderBy(asc(payments.receivedOn), asc(payments.createdAt));
  return rows.map(({ p, number, buyerName, lineDescriptions, clientName }) => ({
    paymentId: p.id,
    receivedOn: p.receivedOn,
    invoiceId: p.invoiceId,
    invoiceNumber: number ?? "",
    clientName: buyerName ?? clientName,
    nature: [...new Set(lineDescriptions ?? [])].join("; ") || "Services",
    method: p.method,
    amount: p.amount,
    currency: p.currency,
    amountEur: p.amountEur,
    eurSource: p.eurSource,
    ecbRate: p.ecbRate,
    ecbRateDate: p.ecbRateDate,
    feesEur: p.feesEur,
    bankReference: p.bankReference,
    urssafPeriod: p.urssafPeriod,
  }));
}

export interface MonthFigures {
  month: string;
  /** Issued invoices net of credit notes, excl. VAT, converted at the ECB rate of the service date. */
  invoicedEur: string;
  invoicedByCurrency: Record<string, string>;
  /** Money received (gross, before fees): the micro-entreprise revenue. */
  receivedEur: string;
  feesEur: string;
  hours: string;
  /** Documents whose EUR value couldn't be computed (ECB unreachable). */
  unconverted: string[];
}

export async function monthlyFigures(db: DbOrTx, year: string): Promise<MonthFigures[]> {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const [issued, received] = await Promise.all([
    db
      .select({
        id: invoices.id,
        number: invoices.number,
        issueDate: invoices.issueDate,
        serviceDate: invoices.serviceDate,
        currency: invoices.currency,
        subtotal: invoices.subtotal,
        snapshot: invoices.snapshot,
      })
      .from(invoices)
      .where(and(eq(invoices.state, "issued"), sql`to_char(${invoices.issueDate}, 'YYYY') = ${year}`)),
    db
      .select({ receivedOn: payments.receivedOn, amountEur: payments.amountEur, feesEur: payments.feesEur })
      .from(payments)
      .where(sql`to_char(${payments.receivedOn}, 'YYYY') = ${year}`),
  ]);

  const eurValue = new Map<string, string | null>();
  await Promise.all(
    issued.map(async (inv) => {
      if (inv.currency === "EUR") return eurValue.set(inv.id, inv.subtotal);
      try {
        const rate = await ecbRateOn(db, inv.currency, inv.serviceDate ?? inv.issueDate);
        eurValue.set(inv.id, toEur(inv.subtotal, inv.currency, rate.rate));
      } catch {
        eurValue.set(inv.id, null);
      }
    }),
  );

  return months.map((month) => {
    const inMonth = issued.filter((i) => i.issueDate.startsWith(month));
    const byCurrency: Record<string, string> = {};
    let hours = dec("0");
    for (const inv of inMonth) {
      byCurrency[inv.currency] = dec(byCurrency[inv.currency] ?? "0").plus(dec(inv.subtotal)).toFixed(2);
      const sign = inv.snapshot?.kind === "credit_note" ? "-1" : "1";
      for (const line of inv.snapshot?.lines ?? []) {
        if (line.unit === "hour") hours = hours.plus(dec(line.quantity).times(dec(sign)));
      }
    }
    const rec = received.filter((p) => p.receivedOn.startsWith(month));
    return {
      month,
      invoicedEur: sum(inMonth.map((i) => eurValue.get(i.id) ?? "0")).toFixed(2),
      invoicedByCurrency: byCurrency,
      receivedEur: sum(rec.map((p) => p.amountEur)).toFixed(2),
      feesEur: sum(rec.map((p) => p.feesEur)).toFixed(2),
      hours: hours.toFixed(2),
      unconverted: inMonth.filter((i) => eurValue.get(i.id) === null).map((i) => i.number ?? i.id),
    };
  });
}

export interface Deadline {
  kind: "des" | "urssaf" | "invoice_due";
  label: string;
  date: string;
  href: string;
  done: boolean;
  detail?: string;
}

/** DES declarations to file (last month's included once filed, older ones only while open). Cached per render. */
export const desDeadlines = cache(async (db: DbOrTx): Promise<Deadline[]> => {
  const prefs = await getPreferences(db);
  const thisMonth = todayIn(prefs.timezone).slice(0, 7);
  const lastMonth = addMonths(thisMonth, -1);
  const [euInvoices, desFiled] = await Promise.all([
    db.select({ serviceDate: invoices.serviceDate, periodEnd: invoices.periodEnd, issueDate: invoices.issueDate, regime: invoices.taxRegime }).from(invoices).where(eq(invoices.state, "issued")),
    db.select({ period: desDeclarations.period }).from(desDeclarations).where(eq(desDeclarations.status, "filed")),
  ]);
  // Months with intra-EU services, by chargeability date (the same rule as the DES itself).
  const desMonths = new Set(euInvoices.filter((i) => REGIME_RULES[i.regime].reportedInDes).map((i) => desPeriodOf(chargeableOn(i))));
  const filed = new Set(desFiled.map((d) => d.period));
  const out: Deadline[] = [];
  for (const period of [...desMonths].sort()) {
    if (period >= thisMonth) continue;
    const done = filed.has(period);
    if (done && period < lastMonth) continue;
    out.push({ kind: "des", label: `DES ${period}`, date: desDeadline(period, { excludeSaturday: !prefs.desSaturdayIsWorkingDay }), href: `/compliance/des/${period}`, done });
  }
  return out;
});

/** Upcoming administrative deadlines and receivables. Cached per render: the layout and pages both read it. */
export const upcomingDeadlines = cache(async (db: DbOrTx): Promise<Deadline[]> => {
  const prefs = await getPreferences(db);
  const lastMonth = addMonths(todayIn(prefs.timezone).slice(0, 7), -1);
  const [des, urssafFiled, business, invoicesList] = await Promise.all([
    desDeadlines(db),
    db.select({ period: urssafDeclarations.period }).from(urssafDeclarations).where(isNotNull(urssafDeclarations.filedAt)),
    getBusinessProfile(db),
    listInvoices(db, { kind: "invoice" }),
  ]);
  const out: Deadline[] = [...des];

  // URSSAF: the declaration covering last month (or last quarter).
  const filedUrssaf = new Set(urssafFiled.map((d) => d.period));
  const urssafPeriod = prefs.urssafFrequency === "monthly" ? lastMonth : quarterOf(lastMonth);
  const micro = business?.taxStatus !== "real";
  if (micro && (prefs.urssafFrequency === "monthly" || lastMonth.endsWith("03") || lastMonth.endsWith("06") || lastMonth.endsWith("09") || lastMonth.endsWith("12"))) {
    out.push({ kind: "urssaf", label: `URSSAF ${urssafPeriod}`, date: urssafDeadline(urssafPeriod), href: `/revenue?tab=urssaf&year=${urssafPeriod.slice(0, 4)}&period=${urssafPeriod}`, done: filedUrssaf.has(urssafPeriod) });
  }

  // Receivables
  for (const inv of invoicesList.filter((i) => isOpen(i.status))) {
    if (!inv.dueDate) continue;
    out.push({ kind: "invoice_due", label: `${inv.number} due`, date: inv.dueDate, href: `/invoices/${inv.id}`, done: false, detail: formatMoney(inv.outstanding, inv.currency) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
});

/** First and last day covered by a URSSAF period (YYYY-MM or YYYY-Qn). */
export function urssafPeriodRange(period: string): { from: string; to: string } {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  const from = quarter ? `${quarter[1]}-${String((Number(quarter[2]) - 1) * 3 + 1).padStart(2, "0")}-01` : `${period}-01`;
  const toMonth = quarter ? `${quarter[1]}-${String(Number(quarter[2]) * 3).padStart(2, "0")}` : period;
  return { from, to: endOfMonth(`${toMonth}-01`) };
}

/** The period after a URSSAF period: the next month, or the next quarter. */
export function nextUrssafPeriod(period: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (!quarter) return addMonths(period, 1);
  return quarter[2] === "4" ? `${Number(quarter[1]) + 1}-Q1` : `${quarter[1]}-Q${Number(quarter[2]) + 1}`;
}

export type UrssafSummary = Awaited<ReturnType<typeof urssafSummaries>>[number];

/**
 * Declaration figures for several periods, with one ledger and one declarations query. Pass
 * `entries` when the caller already read the ledger of a range covering every period.
 *
 * A filed period shows what its declaration covered and the amount declared; an open one, what it
 * received that no declaration included yet. A receipt declared with another period (money that
 * arrived on the 1st, declared with the month before) is listed apart, so it is never declared twice.
 */
export async function urssafSummaries(db: DbOrTx, periods: string[], entries?: LedgerEntry[]) {
  if (periods.length === 0) return [];
  const prefs = await getPreferences(db);
  const ranges = periods.map((period) => ({ period, ...urssafPeriodRange(period) }));
  const from = ranges.map((r) => r.from).sort()[0]!;
  const to = ranges.map((r) => r.to).sort().at(-1)!;
  const [received, covered, declared] = await Promise.all([
    entries ?? ledger(db, from, to),
    // Receipts these declarations covered, wherever they fall in time.
    ledgerWhere(db, inArray(payments.urssafPeriod, periods)),
    db.select().from(urssafDeclarations).where(inArray(urssafDeclarations.period, periods)),
  ]);
  return ranges.map(({ period, from, to }) => {
    const declaration = declared.find((d) => d.period === period) ?? null;
    const filed = Boolean(declaration?.filedAt);
    const inRange = received.filter((e) => e.receivedOn >= from && e.receivedOn <= to);
    const included = filed ? covered.filter((e) => e.urssafPeriod === period) : inRange.filter((e) => !e.urssafPeriod);
    const revenue = sum(included.map((e) => e.amountEur)).toFixed(2);
    return {
      period,
      entries: included,
      /** Received in this period but declared with another one. */
      declaredElsewhere: inRange.filter((e) => e.urssafPeriod && e.urssafPeriod !== period),
      revenueEur: revenue,
      /** URSSAF asks for whole euros: the amount declared once filed, else the receipts rounded. */
      revenueRounded: filed ? dec(declaration!.revenueEur).round(0, 1).toFixed(0) : dec(revenue).round(0, 1).toFixed(0),
      feesEur: sum(included.map((e) => e.feesEur)).toFixed(2),
      estimate: estimateContributions(revenue, prefs.contributionRates),
      deadline: urssafDeadline(period),
      declared: declaration,
    };
  });
}

export async function urssafSummary(db: DbOrTx, period: string) {
  return (await urssafSummaries(db, [period]))[0]!;
}

/**
 * What a declaration of `period` may include: its own receipts not yet declared (included by
 * default), then those of the next period not yet declared, for money credited just after the
 * period closed and declared with it.
 */
export async function urssafFilingCandidates(db: DbOrTx, period: string): Promise<{ own: LedgerEntry[]; next: LedgerEntry[] }> {
  const { from, to } = urssafPeriodRange(period);
  const next = urssafPeriodRange(nextUrssafPeriod(period));
  const undeclared = await ledgerWhere(db, and(gte(payments.receivedOn, from), lte(payments.receivedOn, next.to), isNull(payments.urssafPeriod))!);
  return { own: undeclared.filter((e) => e.receivedOn <= to), next: undeclared.filter((e) => e.receivedOn > to) };
}

export interface UrssafFiling {
  /** The receipts this declaration included. */
  paymentIds: string[];
  /** As declared on the URSSAF site, in whole euros. */
  revenueEur: string;
  contributionsEur: string | null;
  filedAt: string;
}

/** Records a filed declaration and the receipts it covered; they leave the periods they were received in. */
export async function fileUrssafDeclaration(db: DbOrTx, period: string, filing: UrssafFiling) {
  const candidates = await urssafFilingCandidates(db, period);
  const allowed = new Set([...candidates.own, ...candidates.next].map((e) => e.paymentId));
  if (filing.paymentIds.some((id) => !allowed.has(id))) throw new UserError("errors-urssaf-receipt-unavailable");
  await db.transaction(async (tx) => {
    const { revenueEur, contributionsEur, filedAt } = filing;
    await tx
      .insert(urssafDeclarations)
      .values({ period, revenueEur, contributionsEur, filedAt })
      .onConflictDoUpdate({ target: urssafDeclarations.period, set: { revenueEur, contributionsEur, filedAt } });
    if (filing.paymentIds.length) await tx.update(payments).set({ urssafPeriod: period }).where(inArray(payments.id, filing.paymentIds));
  });
}

/** Back to open: the declaration's receipts count again in the periods they were received in. */
export async function unfileUrssafDeclaration(db: DbOrTx, period: string) {
  await db.transaction(async (tx) => {
    await tx.update(payments).set({ urssafPeriod: null }).where(eq(payments.urssafPeriod, period));
    await tx.update(urssafDeclarations).set({ filedAt: null }).where(eq(urssafDeclarations.period, period));
  });
}
