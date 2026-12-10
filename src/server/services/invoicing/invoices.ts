/**
 * Invoice lifecycle: drafts → issuance (atomic numbering + immutable snapshot) → payments,
 * credit notes. Drafts are freely editable; issued documents are frozen by database triggers.
 */
import { and, asc, count, desc, eq, inArray, lt, sql, type SQL } from "drizzle-orm";
import { buildInvoiceDocument, type DraftInput } from "@/core/document/build";
import type { InvoiceDocument } from "@/core/document/types";
import { calculateTotals } from "@/core/invoice/calculate";
import { formatNumber, parseNumber, periodKey } from "@/core/invoice/numbering";
import { deriveStatus, outstanding, type InvoiceStatus } from "@/core/invoice/status";
import { addDays, endOfMonth, startOfMonth, todayIn } from "@/core/dates";
import { dec, sum } from "@/core/money";
import { REGIME_RULES } from "@/core/tax/regimes";
import type { Db, DbOrTx, Tx } from "../../db/client";
import { clients, documentSeries, invoiceLines, invoices, payments, seriesCounters } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { DraftInputData } from "../../validation";
import { audit, type Actor } from "../workspace/audit";
import { getClient, toClientProfile } from "../clients/clients";
import { getPreferences, requireBusinessProfile, toBusinessInput } from "../workspace/settings";
import { releaseCreditedSessions, timesheetFor } from "../time/timesheet";

export type Invoice = typeof invoices.$inferSelect;
export type InvoiceLine = typeof invoiceLines.$inferSelect;
type Kind = "invoice" | "credit_note";

/* ------------------------------------------------------------- reading */

export interface InvoiceListItem {
  id: string;
  kind: Kind;
  state: "draft" | "issued";
  number: string | null;
  clientId: string;
  clientName: string;
  issueDate: string;
  dueDate: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  currency: string;
  total: string;
  paid: string;
  outstanding: string;
  status: InvoiceStatus;
  source: "app" | "imported";
  sentAt: Date | null;
  creditedInvoiceId: string | null;
}

export async function today(db: DbOrTx): Promise<string> {
  const prefs = await getPreferences(db);
  return todayIn(prefs.timezone);
}

/** The most recent issued invoice (for previews and samples), without loading the whole list. */
export async function latestIssuedInvoice(db: DbOrTx) {
  const [row] = await db
    .select({
      number: invoices.number,
      issueDate: invoices.issueDate,
      periodEnd: invoices.periodEnd,
      dueDate: invoices.dueDate,
      currency: invoices.currency,
      total: invoices.total,
      clientName: sql<string>`coalesce(${clients.displayName}, ${clients.legalName})`,
    })
    .from(invoices)
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(and(eq(invoices.state, "issued"), eq(invoices.kind, "invoice")))
    .orderBy(desc(invoices.issueDate), sql`${invoices.sequence} desc nulls last`)
    .limit(1);
  return row ?? null;
}

/** Drafts waiting to be issued, counted in SQL. */
export async function countDrafts(db: DbOrTx): Promise<number> {
  const [row] = await db.select({ n: count() }).from(invoices).where(eq(invoices.state, "draft"));
  return row?.n ?? 0;
}

export async function listInvoices(
  db: DbOrTx,
  filter: {
    clientId?: string;
    kind?: Kind;
    status?: InvoiceStatus;
    year?: string;
    query?: string;
    /** Only issued invoices whose due date has passed (the candidates for "overdue"). */
    pastDue?: boolean;
    /** The most recent `limit` only. */
    limit?: number;
  } = {},
): Promise<InvoiceListItem[]> {
  const now = filter.pastDue ? await today(db) : undefined;
  const where: SQL[] = [];
  if (now) where.push(eq(invoices.state, "issued"), lt(invoices.dueDate, now));
  if (filter.clientId) where.push(eq(invoices.clientId, filter.clientId));
  if (filter.kind) where.push(eq(invoices.kind, filter.kind));
  if (filter.year) where.push(sql`to_char(${invoices.issueDate}, 'YYYY') = ${filter.year}`);
  if (filter.query) {
    const q = `%${filter.query.replace(/[%_\\]/g, "\\$&")}%`;
    where.push(sql`(${invoices.number} ILIKE ${q} OR ${clients.legalName} ILIKE ${q} OR ${invoices.reference} ILIKE ${q})`);
  }

  // Only the columns a list needs: not the issued document (snapshot), which is large.
  const query = db
    .select({
      invoice: {
        id: invoices.id,
        kind: invoices.kind,
        state: invoices.state,
        number: invoices.number,
        clientId: invoices.clientId,
        issueDate: invoices.issueDate,
        dueDate: invoices.dueDate,
        periodStart: invoices.periodStart,
        periodEnd: invoices.periodEnd,
        currency: invoices.currency,
        total: invoices.total,
        source: invoices.source,
        sentAt: invoices.sentAt,
        creditedInvoiceId: invoices.creditedInvoiceId,
      },
      clientName: sql<string>`coalesce(${clients.displayName}, ${clients.legalName})`,
    })
    .from(invoices)
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(invoices.issueDate), desc(invoices.sequence), desc(invoices.createdAt))
    .$dynamic();
  const rows = await (filter.limit ? query.limit(filter.limit) : query);

  const ids = rows.map((r) => r.invoice.id);
  const [paid, credits, currentDay] = await Promise.all([paymentsByInvoice(db, ids), creditsByInvoice(db, ids), now ?? today(db)]);

  const items = rows.map(({ invoice: inv, clientName }) => {
    const p = paid.get(inv.id) ?? [];
    const c = credits.get(inv.id) ?? [];
    const statusInput = {
      state: inv.state,
      kind: inv.kind,
      total: inv.total,
      dueDate: inv.dueDate,
      sentAt: inv.sentAt,
      payments: p,
      credits: c,
      today: currentDay,
    };
    return {
      id: inv.id,
      kind: inv.kind,
      state: inv.state,
      number: inv.number,
      clientId: inv.clientId,
      clientName,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      periodStart: inv.periodStart,
      periodEnd: inv.periodEnd,
      currency: inv.currency,
      total: inv.total,
      paid: sum(p).toFixed(2),
      outstanding: inv.kind === "invoice" && inv.state === "issued" ? dec(outstanding(statusInput)).toFixed(2) : "0.00",
      status: deriveStatus(statusInput),
      source: inv.source,
      sentAt: inv.sentAt,
      creditedInvoiceId: inv.creditedInvoiceId,
    } satisfies InvoiceListItem;
  });
  return filter.status ? items.filter((i) => i.status === filter.status) : items;
}

async function paymentsByInvoice(db: DbOrTx, ids: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({ invoiceId: payments.invoiceId, amount: payments.amount })
    .from(payments)
    .where(inArray(payments.invoiceId, ids));
  for (const r of rows) map.set(r.invoiceId, [...(map.get(r.invoiceId) ?? []), r.amount]);
  return map;
}

async function creditsByInvoice(db: DbOrTx, ids: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({ invoiceId: invoices.creditedInvoiceId, total: invoices.total })
    .from(invoices)
    .where(and(inArray(invoices.creditedInvoiceId, ids), eq(invoices.state, "issued")));
  for (const r of rows) if (r.invoiceId) map.set(r.invoiceId, [...(map.get(r.invoiceId) ?? []), r.total]);
  return map;
}

export async function getInvoice(db: DbOrTx, id: string): Promise<Invoice> {
  const [row] = await db.select().from(invoices).where(eq(invoices.id, id));
  if (!row) throw new NotFoundError("errors-invoice-not-found");
  return row;
}

export async function getLines(db: DbOrTx, invoiceId: string): Promise<InvoiceLine[]> {
  return db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, invoiceId)).orderBy(asc(invoiceLines.position));
}

export async function getInvoiceDetail(db: DbOrTx, id: string) {
  const invoice = await getInvoice(db, id);
  const [lines, client, paymentRows, creditNotes, credited] = await Promise.all([
    getLines(db, id),
    getClient(db, invoice.clientId),
    db.select().from(payments).where(eq(payments.invoiceId, id)).orderBy(asc(payments.receivedOn)),
    db.select().from(invoices).where(eq(invoices.creditedInvoiceId, id)).orderBy(asc(invoices.createdAt)),
    invoice.creditedInvoiceId ? getInvoice(db, invoice.creditedInvoiceId) : Promise.resolve(null),
  ]);
  const now = await today(db);
  const statusInput = {
    state: invoice.state,
    kind: invoice.kind,
    total: invoice.total,
    dueDate: invoice.dueDate,
    sentAt: invoice.sentAt,
    payments: paymentRows.map((p) => p.amount),
    credits: creditNotes.filter((c) => c.state === "issued").map((c) => c.total),
    today: now,
  };
  return {
    invoice,
    lines,
    client,
    payments: paymentRows,
    creditNotes,
    creditedInvoice: credited,
    status: deriveStatus(statusInput),
    outstanding: dec(outstanding(statusInput)).toFixed(2),
    paid: sum(statusInput.payments).toFixed(2),
    today: now,
  };
}

/* -------------------------------------------------------------- drafts */

function linesForInsert(invoiceId: string, input: DraftInputData, kind: Kind) {
  const totals = calculateTotals(input.lines, {
    currency: input.currency,
    vatRate: REGIME_RULES[input.taxRegime].chargesVat ? input.vatRate : "0",
    sign: kind === "credit_note" ? -1 : 1,
  });
  return {
    totals,
    rows: input.lines.map((l, i) => ({
      invoiceId,
      position: i,
      description: l.description,
      workOrder: l.workOrder,
      tasks: l.tasks,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unitPrice,
      amount: totals.lines[i]!,
    })),
  };
}

function draftColumns(input: DraftInputData) {
  return {
    clientId: input.clientId,
    language: input.language,
    issueDate: input.issueDate,
    serviceDate: input.serviceDate,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    dueDate: input.dueDate ?? addDays(input.issueDate, input.paymentTermsDays),
    currency: input.currency,
    reference: input.reference,
    taxRegime: input.taxRegime,
    vatRate: REGIME_RULES[input.taxRegime].chargesVat ? input.vatRate : "0",
    paymentTermsDays: input.paymentTermsDays,
    paymentTerms: input.paymentTerms,
    notes: input.notes,
    ...(input.includeTimesheet !== undefined && { includeTimesheet: input.includeTimesheet }),
  };
}

export async function createDraft(
  db: Db,
  actor: Actor,
  input: DraftInputData,
  options: { kind?: Kind; creditedInvoiceId?: string } = {},
): Promise<Invoice> {
  const kind = options.kind ?? "invoice";
  const client = await getClient(db, input.clientId);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(invoices)
      .values({
        ...draftColumns(input),
        includeTimesheet: kind === "invoice" && (input.includeTimesheet ?? client.timesheetAnnex),
        kind,
        creditedInvoiceId: options.creditedInvoiceId ?? null,
      })
      .returning();
    const { rows, totals } = linesForInsert(row!.id, input, kind);
    if (rows.length) await tx.insert(invoiceLines).values(rows);
    const [updated] = await tx
      .update(invoices)
      .set({ subtotal: totals.subtotal, vatAmount: totals.vatAmount, total: totals.total })
      .where(eq(invoices.id, row!.id))
      .returning();
    await audit(tx, actor, "create_draft", kind, row!.id);
    return updated!;
  });
}

export async function updateDraft(db: Db, actor: Actor, id: string, input: DraftInputData): Promise<Invoice> {
  await getClient(db, input.clientId);
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(invoices).where(eq(invoices.id, id)).for("update");
    if (!current) throw new NotFoundError("errors-invoice-not-found");
    if (current.state !== "draft") throw new UserError("errors-invoice-issued-locked");
    await tx.delete(invoiceLines).where(eq(invoiceLines.invoiceId, id));
    const { rows, totals } = linesForInsert(id, input, current.kind);
    if (rows.length) await tx.insert(invoiceLines).values(rows);
    const [updated] = await tx
      .update(invoices)
      .set({ ...draftColumns(input), subtotal: totals.subtotal, vatAmount: totals.vatAmount, total: totals.total })
      .where(eq(invoices.id, id))
      .returning();
    await audit(tx, actor, "update_draft", current.kind, id);
    return updated!;
  });
}

export async function deleteDraft(db: Db, actor: Actor, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(invoices).where(eq(invoices.id, id)).for("update");
    if (!current) throw new NotFoundError("errors-invoice-not-found");
    if (current.state !== "draft") throw new UserError("errors-invoice-issued-delete");
    await tx.delete(invoices).where(eq(invoices.id, id));
    await audit(tx, actor, "delete_draft", current.kind, id);
  });
}

/** Default values for a new invoice: last month's period if early in the month, else this month. */
export async function newDraftDefaults(db: DbOrTx, clientId?: string) {
  const prefs = await getPreferences(db);
  const now = todayIn(prefs.timezone);
  const client = clientId ? await getClient(db, clientId) : null;
  const day = Number(now.slice(8, 10));
  const reference = day <= 10 ? addDays(startOfMonth(now), -1) : now;
  const periodStart = startOfMonth(reference);
  const periodEnd = endOfMonth(reference);
  const issueDate = day <= 10 ? now : periodEnd < now ? now : periodEnd;
  const termsDays = client?.paymentTermsDays ?? prefs.defaultPaymentTermsDays;
  return {
    clientId: client?.id ?? "",
    language: client?.language ?? prefs.defaultLanguage,
    issueDate,
    serviceDate: periodEnd,
    periodStart,
    periodEnd,
    dueDate: addDays(issueDate, termsDays),
    currency: client?.currency ?? prefs.baseCurrency,
    reference: null as string | null,
    taxRegime: client?.taxRegime ?? "fr_franchise",
    vatRate: client?.vatRate ?? "0",
    paymentTermsDays: termsDays,
    paymentTerms: null as string | null,
    notes: null as string | null,
    lines: [
      {
        description: client?.defaultDescription ?? "Consulting services",
        workOrder: null as string | null,
        tasks: "",
        quantity: "1",
        unit: "hour" as const,
        unitPrice: client?.hourlyRate ? dec(client.hourlyRate).toFixed() : "0",
      },
    ],
  };
}

/** New draft from an existing document, moved to the current period. */
export async function duplicateInvoice(db: Db, actor: Actor, id: string): Promise<Invoice> {
  const source = await getInvoice(db, id);
  if (source.kind !== "invoice") throw new UserError("errors-invoice-duplicate-kind");
  const lines = await getLines(db, id);
  const defaults = await newDraftDefaults(db, source.clientId);
  return createDraft(db, actor, {
    ...defaults,
    language: source.language,
    currency: source.currency,
    reference: source.reference,
    taxRegime: source.taxRegime,
    vatRate: source.vatRate,
    paymentTermsDays: source.paymentTermsDays,
    paymentTerms: source.paymentTerms,
    notes: source.notes,
    lines: lines.map((l) => ({
      description: l.description,
      workOrder: l.workOrder,
      tasks: "",
      quantity: dec(l.quantity).toFixed(),
      unit: l.unit,
      unitPrice: dec(l.unitPrice).toFixed(),
    })),
  });
}

/* ------------------------------------------------------------ documents */

export function draftInputOf(invoice: Invoice, lines: InvoiceLine[], creditedInvoice: Invoice | null): DraftInput {
  return {
    kind: invoice.kind,
    number: invoice.number,
    language: invoice.language,
    issueDate: invoice.issueDate,
    serviceDate: invoice.serviceDate,
    periodStart: invoice.periodStart,
    periodEnd: invoice.periodEnd,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    reference: invoice.reference,
    taxRegime: invoice.taxRegime,
    vatRate: invoice.vatRate,
    paymentTermsDays: invoice.paymentTermsDays,
    paymentTerms: invoice.paymentTerms,
    notes: invoice.notes,
    lines: lines.map((l) => ({
      description: l.description,
      workOrder: l.workOrder,
      tasks: l.tasks,
      quantity: dec(l.quantity).toFixed(),
      unit: l.unit,
      unitPrice: dec(l.unitPrice).toFixed(),
    })),
    creditedInvoice: creditedInvoice?.number
      ? { number: creditedInvoice.number, issueDate: creditedInvoice.issueDate }
      : null,
  };
}

/** The render data: the frozen snapshot when issued, a live build from current data for drafts. */
export async function documentOf(db: DbOrTx, invoice: Invoice): Promise<InvoiceDocument> {
  if (invoice.state === "issued" && invoice.snapshot) return invoice.snapshot;
  const [lines, client, business, prefs, credited] = await Promise.all([
    getLines(db, invoice.id),
    getClient(db, invoice.clientId),
    requireBusinessProfile(db),
    getPreferences(db),
    invoice.creditedInvoiceId ? getInvoice(db, invoice.creditedInvoiceId) : Promise.resolve(null),
  ]);
  const doc = buildInvoiceDocument(draftInputOf(invoice, lines, credited), toBusinessInput(business), toClientProfile(client), prefs.legalMentions);
  return withTimesheet(db, invoice, doc);
}

/** Adds the billed sessions as an annex when the invoice includes them (document version 2). */
async function withTimesheet(db: DbOrTx, invoice: Invoice, doc: InvoiceDocument): Promise<InvoiceDocument> {
  if (!invoice.includeTimesheet || invoice.kind !== "invoice") return doc;
  const timesheet = await timesheetFor(db, invoice.id);
  return timesheet.rows.length ? { ...doc, version: 2, timesheet } : doc;
}

/* -------------------------------------------------------------- issuing */

function assertIssuable(doc: InvoiceDocument) {
  /** Message ids of every reason the document can't be issued. */
  const problems: string[] = [];
  if (doc.lines.length === 0) problems.push("errors-issue-no-lines");
  if (!doc.seller.name || doc.seller.addressLines.length === 0) problems.push("errors-issue-business-address");
  if (doc.seller.country === "FR" && !doc.seller.siren) problems.push("errors-issue-siren");
  if (doc.kind === "invoice" && (!doc.payment.iban || !doc.payment.bic)) problems.push("errors-issue-bank");
  if (REGIME_RULES[doc.tax.regime].requiresCustomerVatNumber && !doc.buyer.vatNumber) {
    problems.push("errors-issue-client-vat");
  }
  if (doc.tax.regime === "eu_reverse_charge" && !doc.seller.vatNumber) {
    problems.push("errors-issue-own-vat");
  }
  if (doc.kind === "invoice" && dec(doc.totals.total).lte(dec("0"))) problems.push("errors-issue-total");
  if (problems.length) throw new UserError(problems);
}

async function nextNumber(tx: Tx, kind: Kind, issueDate: string) {
  const [series] = await tx.select().from(documentSeries).where(eq(documentSeries.kind, kind));
  if (!series) throw new Error(`No numbering series for ${kind}`);
  const key = periodKey(series.resetPolicy, issueDate);
  await tx.insert(seriesCounters).values({ seriesId: series.id, periodKey: key, nextValue: 1 }).onConflictDoNothing();
  // Row lock: concurrent issuances queue here, so each gets a distinct, consecutive value.
  const [counter] = await tx
    .select()
    .from(seriesCounters)
    .where(and(eq(seriesCounters.seriesId, series.id), eq(seriesCounters.periodKey, key)))
    .for("update");
  const seq = counter!.nextValue;
  await tx
    .update(seriesCounters)
    .set({ nextValue: seq + 1 })
    .where(and(eq(seriesCounters.seriesId, series.id), eq(seriesCounters.periodKey, key)));
  return { seriesId: series.id, sequence: seq, number: formatNumber(series.template, seq, issueDate) };
}

/**
 * Issues a draft: assigns the definitive number, recomputes totals and freezes the snapshot,
 * all in one transaction. After this, the database refuses any change to the document.
 */
export async function issueDocument(db: Db, actor: Actor, id: string): Promise<Invoice> {
  return db.transaction(async (tx) => {
    const [draft] = await tx.select().from(invoices).where(eq(invoices.id, id)).for("update");
    if (!draft) throw new NotFoundError("errors-invoice-not-found");
    if (draft.state !== "draft") throw new UserError("errors-invoice-already-issued");

    let credited: Invoice | null = null;
    if (draft.kind === "credit_note") {
      const [original] = await tx.select().from(invoices).where(eq(invoices.id, draft.creditedInvoiceId!)).for("update");
      if (!original || original.state !== "issued") throw new UserError("errors-credit-original-not-issued");
      const [{ creditedSoFar }] = (await tx
        .select({ creditedSoFar: sql<string>`coalesce(sum(${invoices.total}), 0)` })
        .from(invoices)
        .where(and(eq(invoices.creditedInvoiceId, original.id), eq(invoices.state, "issued")))) as [{ creditedSoFar: string }];
      if (dec(creditedSoFar).abs().plus(dec(draft.total).abs()).gt(dec(original.total))) {
        throw new UserError("errors-credit-exceeds");
      }
      if (draft.currency !== original.currency) throw new UserError("errors-credit-currency");
      credited = original;
    }

    const lines = await getLines(tx, id);
    const [client, business, prefs] = await Promise.all([
      getClient(tx, draft.clientId),
      requireBusinessProfile(tx),
      getPreferences(tx),
    ]);
    const { seriesId, sequence, number } = await nextNumber(tx, draft.kind, draft.issueDate);
    const doc = await withTimesheet(
      tx,
      draft,
      buildInvoiceDocument({ ...draftInputOf(draft, lines, credited), number }, toBusinessInput(business), toClientProfile(client), prefs.legalMentions),
    );
    assertIssuable(doc);

    // Persist the exact rounded amounts before the lines become read-only.
    for (const [i, line] of lines.entries()) {
      await tx.update(invoiceLines).set({ amount: doc.lines[i]!.amount }).where(eq(invoiceLines.id, line.id));
    }
    const [issued] = await tx
      .update(invoices)
      .set({
        state: "issued",
        number,
        sequence,
        seriesId,
        snapshot: doc,
        subtotal: doc.totals.subtotal,
        vatAmount: doc.totals.vatAmount,
        total: doc.totals.total,
        issuedAt: new Date(),
      })
      .where(eq(invoices.id, id))
      .returning();
    await audit(tx, actor, "issue", draft.kind, id, { number, total: doc.totals.total, currency: doc.currency });
    if (credited) {
      const released = await releaseCreditedSessions(tx, credited.id);
      if (released) await audit(tx, actor, "release_sessions", "invoice", credited.id, { sessions: released });
    }
    return issued!;
  });
}

export async function createCreditNoteDraft(db: Db, actor: Actor, invoiceId: string): Promise<Invoice> {
  const original = await getInvoice(db, invoiceId);
  if (original.kind !== "invoice" || original.state !== "issued") {
    throw new UserError("errors-credit-only-issued");
  }
  const snapshot = original.snapshot!;
  const prefs = await getPreferences(db);
  return createDraft(
    db,
    actor,
    {
      clientId: original.clientId,
      language: original.language,
      issueDate: todayIn(prefs.timezone),
      serviceDate: original.serviceDate,
      periodStart: original.periodStart,
      periodEnd: original.periodEnd,
      dueDate: null,
      currency: original.currency,
      reference: original.reference,
      taxRegime: original.taxRegime,
      vatRate: original.vatRate,
      paymentTermsDays: 0,
      paymentTerms: null,
      notes: null,
      lines: snapshot.lines.map((l) => ({
        description: l.description,
        workOrder: l.workOrder,
        tasks: "",
        quantity: l.quantity,
        unit: l.unit,
        unitPrice: l.unitPrice,
      })),
    },
    { kind: "credit_note", creditedInvoiceId: original.id },
  );
}

/** Marks an issued invoice as sent (now, or on `on` for one sent before it was recorded here) or not sent. */
export async function setSent(db: Db, actor: Actor, id: string, sent: boolean, on?: string): Promise<void> {
  const inv = await getInvoice(db, id);
  if (inv.state !== "issued") throw new UserError("errors-send-before-issue");
  await db
    .update(invoices)
    .set({ sentAt: sent ? (on ? new Date(`${on}T12:00:00Z`) : new Date()) : null })
    .where(eq(invoices.id, id));
  await audit(db, actor, sent ? "mark_sent" : "unmark_sent", inv.kind, id);
}

export async function attachArchivedPdf(db: DbOrTx, invoiceId: string, fileId: string): Promise<void> {
  await db
    .update(invoices)
    .set({ pdfFileId: fileId })
    .where(and(eq(invoices.id, invoiceId), sql`${invoices.pdfFileId} IS NULL`));
}

/* ------------------------------------------------------------ importing */

/**
 * Records an invoice issued with another tool (e.g. invoices made before switching to this app)
 * so the history, revenue and DES stay complete and the numbering continues after it.
 */
export async function recordImportedInvoice(
  db: Db,
  actor: Actor,
  input: DraftInputData & { number: string; originalPdfFileId: string | null },
): Promise<Invoice> {
  return db.transaction(async (tx) => {
    const client = await getClient(tx, input.clientId);
    const business = await requireBusinessProfile(tx);
    const prefs = await getPreferences(tx);
    const [series] = await tx.select().from(documentSeries).where(eq(documentSeries.kind, "invoice"));
    const parsed = series ? parseNumber(series.template, input.number) : null;
    const key = series ? periodKey(series.resetPolicy, input.issueDate) : null;
    const inSeries = Boolean(parsed && series && (series.resetPolicy === "never" || parsed.year === key));

    const draft: DraftInput = {
      kind: "invoice",
      number: input.number,
      language: input.language,
      issueDate: input.issueDate,
      serviceDate: input.serviceDate,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      dueDate: input.dueDate ?? addDays(input.issueDate, input.paymentTermsDays),
      currency: input.currency,
      reference: input.reference,
      taxRegime: input.taxRegime,
      vatRate: input.vatRate,
      paymentTermsDays: input.paymentTermsDays,
      paymentTerms: input.paymentTerms,
      notes: input.notes,
      lines: input.lines,
      creditedInvoice: null,
    };
    const doc = buildInvoiceDocument(draft, toBusinessInput(business), toClientProfile(client), prefs.legalMentions);

    // Insert as a draft with its lines, then issue with the given number: the same path and
    // database checks as a normal issuance.
    const [row] = await tx
      .insert(invoices)
      .values({ ...draftColumns(input), dueDate: draft.dueDate, kind: "invoice", source: "imported" })
      .returning();
    const { rows } = linesForInsert(row!.id, input, "invoice");
    if (rows.length) await tx.insert(invoiceLines).values(rows);
    const [issued] = await tx
      .update(invoices)
      .set({
        state: "issued",
        number: input.number,
        sequence: inSeries ? parsed!.seq : null,
        seriesId: inSeries ? series!.id : null,
        snapshot: doc,
        subtotal: doc.totals.subtotal,
        vatAmount: doc.totals.vatAmount,
        total: doc.totals.total,
        issuedAt: new Date(`${input.issueDate}T12:00:00Z`),
        pdfFileId: input.originalPdfFileId,
      })
      .where(eq(invoices.id, row!.id))
      .returning();
    if (inSeries && series && key) {
      await tx
        .insert(seriesCounters)
        .values({ seriesId: series.id, periodKey: key, nextValue: parsed!.seq + 1 })
        .onConflictDoUpdate({
          target: [seriesCounters.seriesId, seriesCounters.periodKey],
          set: { nextValue: sql`greatest(${seriesCounters.nextValue}, ${parsed!.seq + 1})` },
        });
    }
    await audit(tx, actor, "import", "invoice", row!.id, { number: input.number, inSeries });
    return issued!;
  });
}
