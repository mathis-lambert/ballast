/**
 * Everything the overview shows, computed in one place:
 *   - next steps: what needs doing now, most urgent first, each with one action;
 *   - money in motion: open amounts by stage, in euros;
 *   - the micro-entrepreneur year: received revenue, contributions, VAT franchise headroom;
 *   - who owes what, and recent activity (people and agents).
 */
import { isOpen } from "@/core/invoice/status";
import { desc } from "drizzle-orm";
import { toEur } from "@/core/compliance/des";
import { estimateContributions } from "@/core/compliance/urssaf";
import { thresholdsFor } from "@/core/compliance/thresholds";
import { endOfMonth, addMonths, daysBetween, todayIn } from "@/core/dates";
import { dec, sum } from "@/core/money";
import { REGIME_RULES } from "@/core/tax/regimes";
import type { DbOrTx } from "../../db/client";
import { auditLog } from "../../db/schema";
import { clientLabel, latestVatChecks, listClients } from "../clients/clients";
import { desView } from "../compliance/des";
import { ecbRateOn } from "../invoicing/fx";
import { listInvoices, type InvoiceListItem } from "../invoicing/invoices";
import { monthlyFigures, upcomingDeadlines, urssafSummary } from "../compliance/revenue";
import { getBusinessProfile, getPreferences } from "../workspace/settings";
import { budgetUsages, unbilledTime } from "../time/reports";

export type StepTone = "bad" | "warn" | "info" | "neutral";

/**
 * What a step says, as data: the interface words it with t() (components/overview), in the reader's
 * language. Amounts are decimal strings, dates ISO, periods "YYYY-MM" or "YYYY-Qn".
 */
export type StepMessage =
  | { kind: "setup" }
  | { kind: "bill"; month: string; client: string; currency: string; rate: string; termsDays: number; hours: string | null }
  | { kind: "budget"; client: string; used: string; volume: string; over: boolean; to: string }
  | { kind: "overdue"; number: string; client: string; days: number; outstanding: string; currency: string }
  | { kind: "draft"; creditNote: boolean; client: string; total: string; currency: string }
  | { kind: "send"; number: string; client: string; total: string; currency: string }
  | { kind: "des" | "urssaf"; period: string; amountEur: string; days: number }
  | { kind: "vies_refused"; client: string; checkedAt: string }
  | { kind: "vies_check"; client: string; checkedAt: string | null; status: string | null }
  | { kind: "vies_many"; count: number; names: string[]; more: number };

export interface NextStep {
  id: string;
  tone: StepTone;
  message: StepMessage;
  href: string;
  /** Sort key: lower is more urgent. */
  urgency: number;
}

export interface PipelineStage {
  id: "draft" | "to_send" | "awaiting" | "overdue" | "paid";
  eur: string;
  count: number;
}

export type ActivityActor = { kind: "user" } | { kind: "assistant" } | { kind: "app"; name: string };

/** An audit entry the overview shows: the action, the entity it touched and the document number, if any. */
export interface ActivityEvent {
  action: ActivityAction;
  entity: string;
  number: string | null;
}

async function eurOf(db: DbOrTx, inv: Pick<InvoiceListItem, "currency" | "issueDate">, amount: string): Promise<string | null> {
  if (inv.currency === "EUR") return dec(amount).toFixed(2);
  try {
    const rate = await ecbRateOn(db, inv.currency, inv.issueDate);
    return toEur(amount, inv.currency, rate.rate);
  } catch {
    return null;
  }
}

export async function overview(db: DbOrTx) {
  const prefs = await getPreferences(db);
  const today = todayIn(prefs.timezone);
  const year = today.slice(0, 4);
  const [business, invoices, clients, deadlines, figures, unbilled, budgets] = await Promise.all([
    getBusinessProfile(db),
    listInvoices(db),
    listClients(db),
    upcomingDeadlines(db),
    monthlyFigures(db, year),
    unbilledTime(db),
    budgetUsages(db),
  ]);

  /* ---------------------------------------------------------- next steps */
  const steps: NextStep[] = [];
  if (!business) {
    steps.push({ id: "setup", tone: "warn", message: { kind: "setup" }, href: "/settings", urgency: 0 });
  }

  const billingMonth = Number(today.slice(8, 10)) <= 10 ? addMonths(today.slice(0, 7), -1) : today.slice(0, 7);
  for (const c of clients) {
    // Tracked, unbilled hours of the billing month or earlier make the step; else a rate does.
    const time = unbilled.find((u) => u.clientId === c.id && u.from <= endOfMonth(`${billingMonth}-01`));
    if (!c.hourlyRate && !time) continue;
    const done = invoices.some((i) => i.clientId === c.id && i.kind === "invoice" && (i.periodStart ?? i.issueDate).startsWith(billingMonth));
    if (!done || time) {
      steps.push({
        id: `bill-${c.id}`,
        tone: "info",
        message: {
          kind: "bill",
          month: billingMonth,
          client: clientLabel(c),
          currency: c.currency,
          rate: c.hourlyRate ? dec(c.hourlyRate).toFixed() : "0",
          termsDays: c.paymentTermsDays,
          hours: time?.hours ?? null,
        },
        href: time ? `/time` : `/invoices/new?client=${c.id}`,
        urgency: 20,
      });
    }
  }

  for (const b of budgets.filter((u) => u.state !== "ok")) {
    const c = clients.find((x) => x.id === b.clientId);
    if (!c) continue;
    steps.push({
      id: `budget-${b.contractId}`,
      tone: b.state === "over" ? "bad" : "warn",
      message: { kind: "budget", client: clientLabel(c), used: b.usedHours, volume: b.volumeHours, over: b.state === "over", to: b.to },
      href: "/time",
      urgency: b.state === "over" ? 15 : 25,
    });
  }

  for (const i of invoices) {
    if (i.status === "overdue" && i.dueDate) {
      const late = daysBetween(i.dueDate, today);
      steps.push({
        id: `overdue-${i.id}`,
        tone: "bad",
        message: { kind: "overdue", number: i.number ?? "", client: i.clientName, days: late, outstanding: i.outstanding, currency: i.currency },
        href: `/invoices/${i.id}`,
        urgency: 1,
      });
    } else if (i.status === "draft") {
      steps.push({
        id: `draft-${i.id}`,
        tone: "neutral",
        message: { kind: "draft", creditNote: i.kind === "credit_note", client: i.clientName, total: i.total, currency: i.currency },
        href: `/invoices/${i.id}`,
        urgency: 30,
      });
    } else if (i.status === "issued" && i.kind === "invoice") {
      steps.push({
        id: `send-${i.id}`,
        tone: "info",
        message: { kind: "send", number: i.number ?? "", client: i.clientName, total: i.total, currency: i.currency },
        href: `/invoices/${i.id}`,
        urgency: 10,
      });
    }
  }

  const declarations = deadlines.filter((d) => !d.done && d.kind !== "invoice_due");
  const amounts = await Promise.all(
    declarations.map(async (d) => {
      const period = d.label.split(" ")[1] ?? "";
      return d.kind === "des" ? (await desView(db, period)).computed.totalEur : String((await urssafSummary(db, period)).revenueRounded);
    }),
  );
  for (const [n, d] of declarations.entries()) {
    const days = daysBetween(today, d.date);
    const period = d.label.split(" ")[1] ?? "";
    steps.push({
      id: `${d.kind}-${period}`,
      tone: days < 0 ? "bad" : days <= 7 ? "warn" : "neutral",
      message: { kind: d.kind === "des" ? "des" : "urssaf", period, amountEur: amounts[n]!, days },
      href: d.href,
      urgency: days < 0 ? 2 : 5 + Math.max(0, days),
    });
  }

  const euClients = clients.filter((c) => REGIME_RULES[c.taxRegime].requiresCustomerVatNumber && c.vatNumber);
  const checkOf = await latestVatChecks(db, euClients.map((c) => c.id));
  const toCheck: typeof euClients = [];
  for (const c of euClients) {
    const check = checkOf.get(c.id);
    if (check?.status === "invalid") {
      steps.push({
        id: `vies-${c.id}`,
        tone: "bad",
        message: { kind: "vies_refused", client: clientLabel(c), checkedAt: check.checkedAt.toISOString().slice(0, 10) },
        href: `/clients/${c.id}`,
        urgency: 3,
      });
    } else if (!check || check.status !== "valid" || Date.now() - check.checkedAt.getTime() > 180 * 86_400_000) {
      toCheck.push(c);
    }
  }
  // Routine checks are grouped: one step, whatever the number of clients.
  if (toCheck.length === 1) {
    const c = toCheck[0]!;
    const check = checkOf.get(c.id);
    steps.push({
      id: `vies-${c.id}`,
      tone: "neutral",
      message: { kind: "vies_check", client: clientLabel(c), checkedAt: check ? check.checkedAt.toISOString().slice(0, 10) : null, status: check?.status ?? null },
      href: `/clients/${c.id}`,
      urgency: 40,
    });
  } else if (toCheck.length > 1) {
    steps.push({
      id: "vies",
      tone: "neutral",
      message: { kind: "vies_many", count: toCheck.length, names: toCheck.slice(0, 2).map(clientLabel), more: Math.max(0, toCheck.length - 2) },
      href: "/compliance#vat",
      urgency: 40,
    });
  }
  steps.sort((a, b) => a.urgency - b.urgency);

  /* --------------------------------------------------- money in motion */
  const stage = async (id: PipelineStage["id"], list: InvoiceListItem[], field: "total" | "outstanding") => {
    const values = await Promise.all(list.map((i) => eurOf(db, i, i[field])));
    return { id, count: list.length, eur: sum(values.map((v) => v ?? "0")).toFixed(2) } satisfies PipelineStage;
  };
  const inv = invoices.filter((i) => i.kind === "invoice");
  const paidThisYear = figures.reduce((acc, f) => acc.plus(dec(f.receivedEur)), dec("0")).toFixed(2);
  const pipeline: PipelineStage[] = [
    ...(await Promise.all([
      stage("draft", inv.filter((i) => i.status === "draft"), "total"),
      stage("to_send", inv.filter((i) => i.status === "issued"), "outstanding"),
      stage("awaiting", inv.filter((i) => i.status === "sent" || i.status === "partially_paid"), "outstanding"),
      stage("overdue", inv.filter((i) => i.status === "overdue"), "outstanding"),
    ])),
    { id: "paid", count: inv.filter((i) => i.status === "paid" && i.issueDate.startsWith(year)).length, eur: paidThisYear },
  ];

  /* ------------------------------------------------------ the year */
  const contributions = estimateContributions(paidThisYear, prefs.contributionRates);
  const invoicedYear = sum(figures.map((f) => f.invoicedEur)).toFixed(2);
  const vat = business
    ? thresholdsFor(
        { taxStatus: business.taxStatus, activityKind: business.activityKind, vatFranchise: business.vatFranchise, versementLiberatoire: business.versementLiberatoire },
        Number(year),
      ).items.find((t) => t.id === "vat_franchise")
    : undefined;
  const franchise = vat
    ? {
        base: vat.limit!,
        higher: vat.higher!,
        used: paidThisYear,
        share: Math.min(1, Number(paidThisYear) / Number(vat.limit)), // display geometry only
      }
    : null;

  /* ------------------------------------------------ who owes what */
  const owed = new Map<string, { clientId: string; client: string; items: InvoiceListItem[] }>();
  for (const i of inv.filter((x) => isOpen(x.status))) {
    const entry = owed.get(i.clientId) ?? { clientId: i.clientId, client: i.clientName, items: [] };
    entry.items.push(i);
    owed.set(i.clientId, entry);
  }
  const receivables = [...owed.values()].map((o) => {
    const byCurrency = new Map<string, string[]>();
    for (const i of o.items) byCurrency.set(i.currency, [...(byCurrency.get(i.currency) ?? []), i.outstanding]);
    const oldestDue = o.items.map((i) => i.dueDate).filter((d): d is string => Boolean(d)).sort()[0] ?? null;
    return {
      clientId: o.clientId,
      client: o.client,
      count: o.items.length,
      amounts: [...byCurrency].map(([currency, v]) => ({ currency, value: sum(v).toFixed() })),
      oldestDue,
      overdueDays: oldestDue && oldestDue < today ? daysBetween(oldestDue, today) : 0,
    };
  });

  /* -------------------------------------------------------- activity */
  const activity = (await db.select().from(auditLog).orderBy(desc(auditLog.at)).limit(60))
    .map((a) => ({ id: a.id, at: a.at.toISOString(), actor: describeActor(a.actor), agent: !a.actor.startsWith("user:") && a.actor !== "system" && a.actor !== "seed", event: describeAction(a.action, a.entity, a.data) }))
    .filter((a): a is typeof a & { actor: ActivityActor; event: ActivityEvent } => a.event !== null && a.actor !== null)
    .slice(0, 8);

  return {
    today,
    year,
    businessName: business?.legalName ?? null,
    steps,
    pipeline,
    figures,
    yearSummary: { received: paidThisYear, invoiced: invoicedYear, contributions, franchise },
    receivables,
    activity,
  };
}

function describeActor(actor: string): ActivityActor | null {
  if (actor.startsWith("user:")) return { kind: "user" };
  if (actor.startsWith("assistant:")) return { kind: "assistant" };
  if (actor.startsWith("oauth:")) return { kind: "app", name: actor.slice(6) };
  if (actor.startsWith("token:")) return { kind: "app", name: actor.slice(6) };
  return null;
}

/** Audit actions the overview tells about; the others (logins, archived PDFs…) stay in the full log. */
export const ACTIVITY_ACTIONS = [
  "issue",
  "create_draft",
  "update_draft",
  "delete_draft",
  "import",
  "record_payment",
  "delete_payment",
  "mark_sent",
  "create",
  "update",
  "vies_check",
  "des_filed",
  "urssaf_filed",
  "oauth_consent",
  "oauth_disconnect",
  "create_token",
  "revoke_token",
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

function describeAction(action: string, entity: string, data: Record<string, unknown> | null): ActivityEvent | null {
  if (!(ACTIVITY_ACTIONS as readonly string[]).includes(action)) return null;
  return { action: action as ActivityAction, entity, number: typeof data?.number === "string" ? data.number : null };
}
