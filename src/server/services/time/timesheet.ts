/**
 * The sessions an invoice bills, as its timesheet annex and as their link to it. Kept apart from
 * billing.ts so the invoicing services can use it without a cycle.
 */
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { dec, sum } from "@/core/money";
import type { Timesheet } from "@/core/document/types";
import { entryDay, entrySeconds, roundHours } from "@/core/time/entries";
import type { DbOrTx } from "../../db/client";
import { invoices, projects, timeEntries } from "../../db/schema";
import { getPreferences } from "../workspace/settings";

/** The sessions linked to an invoice, by day, in the business time zone. */
export async function timesheetFor(db: DbOrTx, invoiceId: string): Promise<Timesheet> {
  const [rows, prefs] = await Promise.all([
    db
      .select({ entry: timeEntries, project: projects.name })
      .from(timeEntries)
      .innerJoin(projects, eq(projects.id, timeEntries.projectId))
      .where(and(eq(timeEntries.invoiceId, invoiceId), isNull(timeEntries.deletedAt)))
      .orderBy(asc(timeEntries.startedAt)),
    getPreferences(db),
  ]);
  const seconds = rows.map((r) => entrySeconds(r.entry));
  return {
    rows: rows.map((r, i) => ({ date: entryDay(r.entry, prefs.timezone), project: r.project, title: r.entry.title, hours: roundHours(seconds[i]!, "hundredth") })),
    totalHours: roundHours(sum(seconds.map(String)), "hundredth"),
  };
}

/**
 * Once credit notes cancel an invoice entirely, its sessions are billable again. Called in the
 * transaction that issues a credit note; the database only allows this release in that case.
 */
export async function releaseCreditedSessions(db: DbOrTx, invoiceId: string): Promise<number> {
  const [original] = await db.select({ total: invoices.total }).from(invoices).where(eq(invoices.id, invoiceId));
  const [{ credited }] = (await db
    .select({ credited: sql<string>`coalesce(sum(-${invoices.total}), 0)` })
    .from(invoices)
    .where(and(eq(invoices.creditedInvoiceId, invoiceId), eq(invoices.state, "issued")))) as [{ credited: string }];
  if (!original || dec(credited).lt(dec(original.total))) return 0;
  const released = await db.update(timeEntries).set({ invoiceId: null }).where(eq(timeEntries.invoiceId, invoiceId)).returning({ id: timeEntries.id });
  return released.length;
}
