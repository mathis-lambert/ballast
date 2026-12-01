/**
 * The read side of reports: DES views computed in one batch, the ledger read without whole
 * snapshots, URSSAF summaries and threshold reports reusing figures the caller already has, and
 * the shell's counts. EUR documents only, so no ECB call is needed.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACTOR, TEST_URL, createTestDb, draft, seedBasics, type TestDb } from "../support/db";
import { desView, desViews } from "@/server/services/compliance/des";
import { countDrafts, createDraft, issueDocument, listInvoices } from "@/server/services/invoicing/invoices";
import { recordPayment } from "@/server/services/invoicing/payments";
import { desDeadlines, ledger, urssafSummaries } from "@/server/services/compliance/revenue";
import { thresholdReport } from "@/server/services/compliance/thresholds";

describe.skipIf(!TEST_URL)("reports (PostgreSQL)", () => {
  let t: TestDb;
  let invoiceId: string;
  let clientId: string;

  beforeAll(async () => {
    t = await createTestDb();
    const { client } = await seedBasics(t.db);
    clientId = client.id;
    // An October and a November invoice under reverse charge (both in the DES), one draft left.
    await issueDocument(t.db, ACTOR, (await createDraft(t.db, ACTOR, draft(client.id, { currency: "EUR", issueDate: "2026-10-31", serviceDate: "2026-10-31", periodStart: "2026-10-01", periodEnd: "2026-10-31", dueDate: "2026-11-15" }))).id);
    invoiceId = (await issueDocument(t.db, ACTOR, (await createDraft(t.db, ACTOR, draft(client.id, { currency: "EUR", dueDate: "2099-01-01" }))).id)).id;
    await createDraft(t.db, ACTOR, draft(client.id, { currency: "EUR" }));
    await recordPayment(t.db, ACTOR, invoiceId, { receivedOn: "2026-11-30", amount: "1000", amountEur: null, feesEur: "0", method: "bank_transfer", bankReference: null, notes: null });
  });
  afterAll(async () => {
    await t?.drop();
  });

  it("builds every DES month in one batch, the same as one month alone", async () => {
    const views = await desViews(t.db);
    expect(views.map((v) => v.period)).toEqual(["2026-11", "2026-10"]);
    const november = await desView(t.db, "2026-11");
    expect(views[0]!.computed).toEqual(november.computed);
    expect(november.computed.lines[0]?.customerVatNumber).toBe("DK12345678");
    // A month without documents still has a view (the DES page can open any month).
    expect((await desViews(t.db, ["2026-09"]))[0]!.computed.lines).toEqual([]);
  });

  it("reads the ledger's buyer and nature from the issued document", async () => {
    const [entry] = await ledger(t.db, "2026-11-01", "2026-11-30");
    expect(entry?.clientName).toBe("Acme ApS");
    expect(entry?.nature).not.toBe("");
    expect(entry?.amountEur).toBe("1000.00");
  });

  it("gives the same URSSAF summaries and thresholds from figures the caller already has", async () => {
    const entries = await ledger(t.db, "2026-01-01", "2026-12-31");
    expect(await urssafSummaries(t.db, ["2026-11"], entries)).toEqual(await urssafSummaries(t.db, ["2026-11"]));
    const computed = await thresholdReport(t.db, 2026);
    expect(await thresholdReport(t.db, 2026, { received: "1000.00" })).toEqual(computed);
  });

  it("counts what the sidebar shows without loading every invoice", async () => {
    expect(await countDrafts(t.db)).toBe(1);
    const pastDue = await listInvoices(t.db, { kind: "invoice", pastDue: true });
    expect(pastDue.map((i) => i.status)).toEqual(["overdue"]);
    expect(await listInvoices(t.db, { limit: 2 })).toHaveLength(2);
    expect((await desDeadlines(t.db)).map((d) => d.label)).toContain("DES 2026-10");
  });

  it("puts a document in the DES month of its chargeability date everywhere", async () => {
    // September's work invoiced in December, without a service date: September, by the period end.
    const late = await createDraft(t.db, ACTOR, draft(clientId, { currency: "EUR", issueDate: "2026-12-01", serviceDate: null, periodStart: "2026-09-01", periodEnd: "2026-09-30", dueDate: "2099-01-01" }));
    await issueDocument(t.db, ACTOR, late.id);
    expect((await desViews(t.db)).map((v) => v.period)).toContain("2026-09");
    expect((await desDeadlines(t.db)).map((d) => d.label)).toContain("DES 2026-09");
  });
});
