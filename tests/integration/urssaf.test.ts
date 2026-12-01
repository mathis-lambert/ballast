/**
 * URSSAF declarations as filed: a receipt credited on the 1st and declared with the month just
 * closed belongs to that declaration, and never counts again in its own month.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACTOR, TEST_URL, createTestDb, draft, seedBasics, type TestDb } from "../support/db";
import { createDraft, issueDocument } from "@/server/services/invoicing/invoices";
import { recordPayment } from "@/server/services/invoicing/payments";
import { fileUrssafDeclaration, unfileUrssafDeclaration, urssafFilingCandidates, urssafSummaries } from "@/server/services/compliance/revenue";
import { UserError } from "@/server/errors";

describe.skipIf(!TEST_URL)("URSSAF declarations (PostgreSQL)", () => {
  let t: TestDb;
  let first: string;
  let later: string;

  beforeAll(async () => {
    t = await createTestDb();
    const { client } = await seedBasics(t.db);
    const invoice = await issueDocument(t.db, ACTOR, (await createDraft(t.db, ACTOR, draft(client.id, { currency: "EUR", issueDate: "2026-10-31", dueDate: "2099-01-01" }))).id);
    const pay = (receivedOn: string, amount: string) =>
      recordPayment(t.db, ACTOR, invoice.id, { receivedOn, amount, amountEur: null, feesEur: "0", method: "bank_transfer", bankReference: null, notes: null });
    first = (await pay("2026-11-01", "2138.76")).id;
    later = (await pay("2026-12-15", "100")).id;
  });
  afterAll(async () => {
    await t?.drop();
  });

  const summary = async (period: string) => (await urssafSummaries(t.db, [period]))[0]!;

  it("offers the next period's first receipts to the declaration of the month just closed", async () => {
    const candidates = await urssafFilingCandidates(t.db, "2026-10");
    expect(candidates.own).toEqual([]);
    expect(candidates.next.map((e) => e.paymentId)).toEqual([first]);
  });

  it("files October with a receipt of 1 November, as declared, and leaves November empty", async () => {
    await fileUrssafDeclaration(t.db, "2026-10", { paymentIds: [first], revenueEur: "2136", contributionsEur: "459", filedAt: "2026-11-04" });

    const october = await summary("2026-10");
    expect(october.entries.map((e) => e.paymentId)).toEqual([first]);
    expect(october.revenueRounded).toBe("2136");
    expect(october.declared?.filedAt).toBe("2026-11-04");

    const november = await summary("2026-11");
    expect(november.entries).toEqual([]);
    expect(november.revenueEur).toBe("0.00");
    expect(november.declaredElsewhere.map((e) => e.urssafPeriod)).toEqual(["2026-10"]);
  });

  it("refuses a receipt already declared, or outside the period and the next one", async () => {
    await expect(fileUrssafDeclaration(t.db, "2026-11", { paymentIds: [first], revenueEur: "2139", contributionsEur: null, filedAt: "2026-12-01" })).rejects.toBeInstanceOf(UserError);
    await expect(fileUrssafDeclaration(t.db, "2026-10", { paymentIds: [later], revenueEur: "100", contributionsEur: null, filedAt: "2026-12-01" })).rejects.toBeInstanceOf(UserError);
  });

  it("gives receipts back to their own period when a declaration is marked as not declared", async () => {
    await unfileUrssafDeclaration(t.db, "2026-10");
    expect((await summary("2026-10")).entries).toEqual([]);
    expect((await summary("2026-11")).entries.map((e) => e.paymentId)).toEqual([first]);
  });
});
