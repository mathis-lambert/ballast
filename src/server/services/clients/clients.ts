import { asc, desc, eq, inArray, isNull, max } from "drizzle-orm";
import { isOpen } from "@/core/invoice/status";
import { dec } from "@/core/money";
import type { ClientProfileInput } from "@/core/document/build";
import { REGIME_RULES } from "@/core/tax/regimes";
import type { DbOrTx } from "../../db/client";
import { clients, payments, vatChecks } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { ClientInput } from "../../validation";
import { audit, type Actor } from "../workspace/audit";

export type Client = typeof clients.$inferSelect;

export async function listClients(db: DbOrTx, options: { includeArchived?: boolean } = {}) {
  return db
    .select()
    .from(clients)
    .where(options.includeArchived ? undefined : isNull(clients.archivedAt))
    .orderBy(asc(clients.legalName));
}

export async function getClient(db: DbOrTx, id: string): Promise<Client> {
  const [row] = await db.select().from(clients).where(eq(clients.id, id));
  if (!row) throw new NotFoundError("errors-client-not-found");
  return row;
}

/** Latest VIES answer per client, in one query. */
export async function latestVatChecks(db: DbOrTx, clientIds: string[]) {
  if (clientIds.length === 0) return new Map<string, typeof vatChecks.$inferSelect>();
  const rows = await db
    .selectDistinctOn([vatChecks.clientId])
    .from(vatChecks)
    .where(inArray(vatChecks.clientId, clientIds))
    .orderBy(vatChecks.clientId, desc(vatChecks.checkedAt));
  return new Map(rows.map((r) => [r.clientId!, r]));
}

export async function latestVatCheck(db: DbOrTx, clientId: string) {
  const [row] = await db
    .select()
    .from(vatChecks)
    .where(eq(vatChecks.clientId, clientId))
    .orderBy(desc(vatChecks.checkedAt))
    .limit(1);
  return row ?? null;
}

function checkConsistency(input: ClientInput) {
  if (REGIME_RULES[input.taxRegime].requiresCustomerVatNumber && !input.vatNumber) {
    throw new UserError("errors-reverse-charge-vat", { fields: { vatNumber: "errors-reverse-charge-vat-field" } });
  }
}

export async function createClient(db: DbOrTx, actor: Actor, input: ClientInput): Promise<Client> {
  checkConsistency(input);
  const [row] = await db.insert(clients).values(input).returning();
  await audit(db, actor, "create", "client", row!.id);
  return row!;
}

/** Updating a client never changes issued invoices: they carry their own snapshot. */
export async function updateClient(db: DbOrTx, actor: Actor, id: string, input: ClientInput): Promise<Client> {
  checkConsistency(input);
  const [row] = await db.update(clients).set(input).where(eq(clients.id, id)).returning();
  if (!row) throw new NotFoundError("errors-client-not-found");
  await audit(db, actor, "update", "client", id);
  return row;
}

export async function setClientArchived(db: DbOrTx, actor: Actor, id: string, archived: boolean): Promise<void> {
  await db
    .update(clients)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(clients.id, id));
  await audit(db, actor, archived ? "archive" : "unarchive", "client", id);
}

export function toClientProfile(c: Client): ClientProfileInput {
  return {
    legalName: c.legalName,
    addressLine1: c.addressLine1,
    addressLine2: c.addressLine2,
    postalCode: c.postalCode,
    city: c.city,
    region: c.region,
    country: c.country,
    registrationNumber: c.registrationNumber,
    vatNumber: c.vatNumber,
    billingEmail: c.billingEmail,
  };
}

export function clientLabel(c: Pick<Client, "legalName" | "displayName">): string {
  return c.displayName || c.legalName;
}

export interface ClientStats {
  clientId: string;
  invoices: number;
  lastInvoiceDate: string | null;
  /** Issued this year, net of credit notes, per currency. */
  invoicedThisYear: Record<string, string>;
  outstanding: Record<string, string>;
  overdue: number;
  /** Average days between issue and full payment, over paid invoices. */
  avgDaysToPay: number | null;
  vies: { status: "valid" | "invalid" | "unavailable" | "error"; checkedAt: Date } | null;
}

/** Activity per client, for the clients list and the client page. */
export async function clientStats(db: DbOrTx, year: string, clientId?: string): Promise<Map<string, ClientStats>> {
  const { listInvoices } = await import("../invoicing/invoices");
  const [invoices, lastPayments, checkRows] = await Promise.all([
    listInvoices(db, clientId ? { clientId } : {}),
    db.select({ invoiceId: payments.invoiceId, last: max(payments.receivedOn) }).from(payments).groupBy(payments.invoiceId),
    db
      .selectDistinctOn([vatChecks.clientId], { clientId: vatChecks.clientId, status: vatChecks.status, checkedAt: vatChecks.checkedAt })
      .from(vatChecks)
      .where(clientId ? eq(vatChecks.clientId, clientId) : undefined)
      .orderBy(vatChecks.clientId, desc(vatChecks.checkedAt)),
  ]);
  const paidOn = new Map(lastPayments.map((p) => [p.invoiceId, p.last]));
  const checks = new Map(checkRows.map((c) => [c.clientId, c]));

  const out = new Map<string, ClientStats>();
  const get = (id: string): ClientStats => {
    let s = out.get(id);
    if (!s) {
      const check = checks.get(id);
      s = { clientId: id, invoices: 0, lastInvoiceDate: null, invoicedThisYear: {}, outstanding: {}, overdue: 0, avgDaysToPay: null, vies: check ? { status: check.status, checkedAt: check.checkedAt } : null };
      out.set(id, s);
    }
    return s;
  };
  const delays = new Map<string, number[]>();
  for (const i of invoices) {
    const s = get(i.clientId);
    if (i.state !== "issued") continue;
    if (i.kind === "invoice") {
      s.invoices += 1;
      if (!s.lastInvoiceDate || i.issueDate > s.lastInvoiceDate) s.lastInvoiceDate = i.issueDate;
    }
    if (i.issueDate.startsWith(year)) s.invoicedThisYear[i.currency] = dec(s.invoicedThisYear[i.currency] ?? "0").plus(dec(i.total)).toFixed(2);
    if (i.kind === "invoice" && isOpen(i.status)) {
      s.outstanding[i.currency] = dec(s.outstanding[i.currency] ?? "0").plus(dec(i.outstanding)).toFixed(2);
      if (i.status === "overdue") s.overdue += 1;
    }
    const paid = paidOn.get(i.id);
    if (i.status === "paid" && paid) {
      const days = Math.round((Date.parse(paid) - Date.parse(i.issueDate)) / 86_400_000);
      const list = delays.get(i.clientId) ?? [];
      list.push(Math.max(0, days));
      delays.set(i.clientId, list);
    }
  }
  for (const [id, list] of delays) get(id).avgDaysToPay = Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  if (clientId) get(clientId);
  return out;
}
