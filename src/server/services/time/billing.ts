/**
 * From tracked time to invoices: a draft from a client's unbilled sessions of a period, and the
 * link of sessions to an invoice issued before they were tracked here (imports).
 */
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { buildTimeInvoice, type BillableEntry, type TimeInvoice } from "@/core/time/billing";
import { contractOn, periodBounds } from "@/core/time/contracts";
import { addDays } from "@/core/dates";
import { entryDay, entrySeconds } from "@/core/time/entries";
import type { Db, DbOrTx } from "../../db/client";
import { invoices, timeEntries } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { InvoiceFromTimeInput } from "../../validation";
import { getClient } from "../clients/clients";
import { createDraft, deleteDraft, newDraftDefaults, type Invoice } from "../invoicing/invoices";
import { audit, type Actor } from "../workspace/audit";
import { getPreferences } from "../workspace/settings";
import { contractTerms, listContracts } from "./contracts";
import { entriesOnDays } from "./reports";

/**
 * What the invoice of a client's unbilled, finished, billable sessions between two days would hold:
 * one line per project and rate, contract volumes applied. Nothing is written.
 */
export async function planTimeInvoice(db: DbOrTx, input: InvoiceFromTimeInput) {
  if (input.to < input.from) throw new UserError("errors-period-order", { fields: { to: "errors-period-order" } });
  const [client, prefs, contractRows] = await Promise.all([getClient(db, input.clientId), getPreferences(db), listContracts(db, { clientId: input.clientId })]);
  const contracts = contractRows.map(contractTerms);
  const rows = (await entriesOnDays(db, input, prefs.timezone, { clientId: client.id, unbilled: true })).filter((r) => r.entry.endedAt);
  if (rows.length === 0) throw new UserError("errors-time-nothing-to-invoice");

  const entries: BillableEntry[] = rows.map((r) => ({
    id: r.entry.id,
    clientId: client.id,
    projectId: r.entry.projectId,
    projectName: r.projectName,
    title: r.entry.title,
    startedAt: r.entry.startedAt,
    endedAt: r.entry.endedAt!,
    day: entryDay(r.entry, prefs.timezone),
    hourlyRate: r.entry.hourlyRate,
    currency: r.entry.currency,
  }));

  // Hours of the same contract periods already billed by other invoices count towards the volume.
  const alreadyUsed: Record<string, number> = {};
  const touched = entries.flatMap((e) => {
    const c = contractOn(contracts, e.clientId, e.projectId, e.day);
    return c ? [periodBounds(c.period, e.day)] : [];
  });
  if (touched.length) {
    const window = { from: touched.map((b) => b.from).sort()[0]!, to: touched.map((b) => b.to).sort().at(-1)! };
    const billed = (await entriesOnDays(db, window, prefs.timezone, { clientId: client.id })).filter((r) => r.entry.invoiceId && r.entry.billable);
    for (const r of billed) {
      const day = entryDay(r.entry, prefs.timezone);
      const c = contractOn(contracts, client.id, r.entry.projectId, day);
      if (!c) continue;
      const key = `${c.id}:${periodBounds(c.period, day).from}`;
      alreadyUsed[key] = (alreadyUsed[key] ?? 0) + entrySeconds(r.entry);
    }
  }

  const { lines, ...report } = buildTimeInvoice(entries, {
    currency: client.currency,
    rounding: input.rounding ?? prefs.timeRounding,
    description: client.defaultDescription ?? "Consulting services",
    contracts,
    alreadyUsed,
    overLimit: input.overLimit,
  });
  if (lines.length === 0) throw new UserError("errors-time-nothing-to-invoice");
  return { client, lines, report };
}

/**
 * Drafts that invoice, the sessions reserved by the draft (deleting the draft releases them).
 * Returns what was billed, left out or needs a decision.
 */
export async function invoiceFromTime(db: Db, actor: Actor, input: InvoiceFromTimeInput): Promise<{ invoice: Invoice; report: Omit<TimeInvoice, "lines"> }> {
  const { client, lines, report } = await planTimeInvoice(db, input);
  const defaults = await newDraftDefaults(db, client.id);
  const issueDate = input.issueDate ?? defaults.issueDate;
  const invoice = await createDraft(db, actor, {
    ...defaults,
    issueDate,
    serviceDate: input.to,
    periodStart: input.from,
    periodEnd: input.to,
    dueDate: addDays(issueDate, defaults.paymentTermsDays),
    includeTimesheet: input.includeTimesheet,
    lines,
  });
  try {
    await db.update(timeEntries).set({ invoiceId: invoice.id }).where(inArray(timeEntries.id, report.entryIds));
  } catch (error) {
    await deleteDraft(db, actor, invoice.id);
    throw error;
  }
  await audit(db, actor, "invoice_time", "invoice", invoice.id, { sessions: report.entryIds.length, hours: report.totalHours });
  return { invoice, report };
}

/**
 * Links sessions to an invoice that already bills them (issued before they were tracked here, or
 * recorded from another tool). They are then frozen like the invoice. The database checks the
 * client matches.
 */
export async function attachSessions(db: Db, actor: Actor, invoiceId: string, entryIds: string[]): Promise<number> {
  const [invoice] = await db.select().from(invoices).where(eq(invoices.id, invoiceId));
  if (!invoice) throw new NotFoundError("errors-invoice-not-found");
  if (invoice.kind !== "invoice") throw new UserError("errors-time-attach-invoice-only");
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(timeEntries)
      .set({ invoiceId })
      .where(and(inArray(timeEntries.id, entryIds), isNull(timeEntries.invoiceId), isNull(timeEntries.deletedAt), isNotNull(timeEntries.endedAt)))
      .returning({ id: timeEntries.id });
    if (rows.length !== entryIds.length) throw new UserError("errors-time-attach-unavailable");
    await audit(tx, actor, "attach_sessions", "invoice", invoiceId, { sessions: rows.length });
    return rows.length;
  });
}
