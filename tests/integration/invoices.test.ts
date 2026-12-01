import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { ACTOR, TEST_URL, createTestDb, draft, seedBasics, type TestDb } from "../support/db";
import { clients, invoiceLines, invoices, auditLog, seriesCounters } from "@/server/db/schema";
import {
  createCreditNoteDraft,
  createDraft,
  deleteDraft,
  documentOf,
  getInvoiceDetail,
  issueDocument,
  recordImportedInvoice,
  updateDraft,
} from "@/server/services/invoicing/invoices";
import { saveSeries } from "@/server/services/workspace/settings";
import { updateClient } from "@/server/services/clients/clients";
import { recordPayment } from "@/server/services/invoicing/payments";
import { UserError } from "@/server/errors";

/** Drizzle wraps PostgreSQL errors; the trigger message is on the cause. */
async function expectDbError(promise: PromiseLike<unknown>, pattern: RegExp) {
  const error = await Promise.resolve(promise).then(
    () => null,
    (e: unknown) => e as Error & { cause?: Error & { code?: string } },
  );
  expect(error, "expected the database to refuse").not.toBeNull();
  expect(error!.cause?.message ?? error!.message).toMatch(pattern);
}

describe.skipIf(!TEST_URL)("invoices (PostgreSQL)", () => {
  let t: TestDb;
  let clientId: string;

  beforeAll(async () => {
    t = await createTestDb();
    clientId = (await seedBasics(t.db)).client.id;
  });
  afterAll(async () => {
    await t?.drop();
  });

  it("continues the numbering after an imported invoice", async () => {
    const imported = await recordImportedInvoice(t.db, ACTOR, {
      ...draft(clientId, { issueDate: "2026-10-31", serviceDate: "2026-10-31", periodStart: "2026-10-01", periodEnd: "2026-10-31" }),
      number: "INV-2026-001",
      originalPdfFileId: null,
    });
    expect(imported.state).toBe("issued");
    expect(imported.total).toBe("15984.00");
    expect(imported.sequence).toBe(1);

    const d = await createDraft(t.db, ACTOR, draft(clientId));
    expect(d.number).toBeNull();
    const issued = await issueDocument(t.db, ACTOR, d.id);
    expect(issued.number).toBe("INV-2026-002");
    expect(issued.snapshot?.buyer.name).toBe("Acme ApS");
  });

  it("assigns unique, gapless numbers under concurrent issuance", async () => {
    const drafts = await Promise.all(Array.from({ length: 25 }, () => createDraft(t.db, ACTOR, draft(clientId))));
    // Issue from 5 independent connection pools at once, like separate server processes.
    const pools = Array.from({ length: 5 }, () => t.connect(5));
    const results = await Promise.all(drafts.map((d, i) => issueDocument(pools[i % pools.length]!.db, ACTOR, d.id)));
    const sequences = results.map((r) => r.sequence!).sort((a, b) => a - b);
    expect(new Set(results.map((r) => r.number)).size).toBe(25);
    expect(sequences).toEqual(Array.from({ length: 25 }, (_, i) => i + 3));
    const [counter] = await t.db.select().from(seriesCounters).where(eq(seriesCounters.periodKey, "2026"));
    expect(counter?.nextValue).toBe(28);
  });

  it("does not consume a number when issuance fails", async () => {
    const empty = await createDraft(t.db, ACTOR, draft(clientId, { lines: [] }));
    await expect(issueDocument(t.db, ACTOR, empty.id)).rejects.toThrow(UserError);
    const ok = await createDraft(t.db, ACTOR, draft(clientId));
    expect((await issueDocument(t.db, ACTOR, ok.id)).number).toBe("INV-2026-028");
  });

  it("refuses an issue date earlier than an already issued invoice", async () => {
    const back = await createDraft(t.db, ACTOR, draft(clientId, { issueDate: "2026-11-15" }));
    await expectDbError(issueDocument(t.db, ACTOR, back.id), /earlier than an invoice already issued/);
    await deleteDraft(t.db, ACTOR, back.id);
  });

  it("refuses to set the counter back onto used numbers", async () => {
    await expect(
      saveSeries(t.db, ACTOR, { kind: "invoice", template: "INV-{YYYY}-{SEQ:3}", resetPolicy: "yearly", nextValue: 5, periodKey: "2026" }),
    ).rejects.toThrow(/already used/);
  });
});

describe.skipIf(!TEST_URL)("immutability (PostgreSQL)", () => {
  let t: TestDb;
  let clientId: string;
  let issuedId: string;

  beforeAll(async () => {
    t = await createTestDb();
    clientId = (await seedBasics(t.db)).client.id;
    const d = await createDraft(t.db, ACTOR, draft(clientId));
    issuedId = (await issueDocument(t.db, ACTOR, d.id)).id;
  });
  afterAll(async () => {
    await t?.drop();
  });

  it("refuses edits through the service", async () => {
    await expect(updateDraft(t.db, ACTOR, issuedId, draft(clientId))).rejects.toThrow(/issued/);
    await expect(deleteDraft(t.db, ACTOR, issuedId)).rejects.toThrow(/credit note/);
  });

  it("refuses edits even with raw SQL", async () => {
    await expectDbError(t.db.update(invoices).set({ total: "1.00" }).where(eq(invoices.id, issuedId)), /cannot be modified/);
    await expectDbError(t.db.update(invoices).set({ number: "INV-2026-999" }).where(eq(invoices.id, issuedId)), /cannot be modified/);
    await expectDbError(t.db.update(invoices).set({ state: "draft" }).where(eq(invoices.id, issuedId)), /cannot be modified/);
    await expectDbError(t.db.delete(invoices).where(eq(invoices.id, issuedId)), /cannot be deleted/);
    await expectDbError(t.db.update(invoiceLines).set({ quantity: "1" }).where(eq(invoiceLines.invoiceId, issuedId)), /cannot be changed/);
    await expectDbError(t.db.delete(invoiceLines).where(eq(invoiceLines.invoiceId, issuedId)), /cannot be changed/);
    await expectDbError(
      t.db.insert(invoiceLines).values({ invoiceId: issuedId, position: 9, description: "x", quantity: "1", unitPrice: "1", amount: "1" }),
      /cannot be added/,
    );
  });

  it("still allows operational fields", async () => {
    await t.db.update(invoices).set({ sentAt: new Date() }).where(eq(invoices.id, issuedId));
    const [row] = await t.db.select().from(invoices).where(eq(invoices.id, issuedId));
    expect(row?.sentAt).toBeInstanceOf(Date);
  });

  it("keeps the snapshot when the client changes", async () => {
    const [client] = await t.db.select().from(clients).where(eq(clients.id, clientId));
    await updateClient(t.db, ACTOR, clientId, {
      ...client!,
      legalName: "Acme Renamed ApS",
      addressLine1: "New street 2",
      hourlyRate: "700",
      ccEmails: [],
      vatRate: "0",
    } as never);
    const [row] = await t.db.select().from(invoices).where(eq(invoices.id, issuedId));
    const doc = await documentOf(t.db, row!);
    expect(doc.buyer.name).toBe("Acme ApS");
    expect(doc.buyer.addressLines[0]).toBe("Example Allé 1");
  });

  it("keeps an append-only audit log", async () => {
    const [entry] = await t.db.select().from(auditLog).limit(1);
    await expectDbError(t.db.update(auditLog).set({ action: "x" }).where(eq(auditLog.id, entry!.id)), /append-only/);
    await expectDbError(t.db.delete(auditLog), /append-only/);
    await expectDbError(t.db.execute(sql`TRUNCATE audit_log`), /append-only/);
  });

  it("corrects with credit notes, within the invoice amount", async () => {
    const credit = await createCreditNoteDraft(t.db, ACTOR, issuedId);
    expect(credit.kind).toBe("credit_note");
    expect(credit.total).toBe("-15984.00");
    const issuedCredit = await issueDocument(t.db, ACTOR, credit.id);
    expect(issuedCredit.number).toBe("CN-2026-001");
    expect(issuedCredit.snapshot?.creditedInvoice?.number).toBe("INV-2026-001");

    const detail = await getInvoiceDetail(t.db, issuedId);
    expect(detail.status).toBe("credited");

    const second = await createCreditNoteDraft(t.db, ACTOR, issuedId);
    await expect(issueDocument(t.db, ACTOR, second.id)).rejects.toThrow(/exceed/);
  });

  it("tracks payments and derives the status", async () => {
    const d = await createDraft(t.db, ACTOR, draft(clientId, { currency: "EUR" }));
    const inv = await issueDocument(t.db, ACTOR, d.id);
    await recordPayment(t.db, ACTOR, inv.id, {
      receivedOn: "2026-12-01",
      amount: "10000",
      amountEur: null,
      feesEur: "0",
      method: "bank_transfer",
      bankReference: null,
      notes: null,
    });
    expect((await getInvoiceDetail(t.db, inv.id)).status).toBe("partially_paid");
    const p = await recordPayment(t.db, ACTOR, inv.id, {
      receivedOn: "2026-12-02",
      amount: "5984",
      amountEur: null,
      feesEur: "1.50",
      method: "bank_transfer",
      bankReference: null,
      notes: null,
    });
    expect(p.amountEur).toBe("5984.00");
    expect(p.feesEur).toBe("1.50");
    const detail = await getInvoiceDetail(t.db, inv.id);
    expect(detail.status).toBe("paid");
    expect(detail.outstanding).toBe("0.00");
  });

  it("refuses payments on drafts at the database level", async () => {
    const d = await createDraft(t.db, ACTOR, draft(clientId));
    await expectDbError(
      t.db.execute(
        sql`INSERT INTO payments (invoice_id, received_on, amount, currency, amount_eur, eur_source) VALUES (${d.id}, '2026-12-01', 1, 'DKK', 1, 'bank')`,
      ),
      /issued invoices/,
    );
  });
});
