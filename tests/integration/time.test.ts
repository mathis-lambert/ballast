/**
 * Time tracking on PostgreSQL: rates resolved when a session is recorded, the timer and its
 * offline hand-over, versions, the database rules (future, client, frozen once billed), invoicing
 * tracked time with a contract volume and a timesheet annex, releases by credit note, and the
 * change feed.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACTOR, TEST_URL, createTestDb, seedBasics, type TestDb } from "../support/db";
import { createProject } from "@/server/services/time/projects";
import { setContract } from "@/server/services/time/contracts";
import { createEntry, deleteEntry, putEntry, runningEntry, startTimer, stopTimer, updateEntry, type TimeEntry } from "@/server/services/time/entries";
import { invoiceFromTime, attachSessions } from "@/server/services/time/billing";
import { budgetUsages, unbilledTime } from "@/server/services/time/reports";
import { changesSince } from "@/server/services/time/sync";
import { createCreditNoteDraft, createDraft, deleteDraft, getInvoice, getLines, issueDocument } from "@/server/services/invoicing/invoices";
import { draft } from "../support/db";
import { UserError } from "@/server/errors";
import { timeEntries } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { todayIn } from "@/core/dates";

describe.skipIf(!TEST_URL)("time tracking (PostgreSQL)", () => {
  let t: TestDb;
  let clientId: string;
  let ellie: string;
  let frontend: string;
  const session = (projectId: string, start: string, hours: number, title = "Work") => ({
    projectId,
    title,
    startedAt: new Date(start),
    endedAt: new Date(new Date(start).getTime() + hours * 3600_000),
  });

  beforeAll(async () => {
    t = await createTestDb();
    clientId = (await seedBasics(t.db)).client.id; // Acme ApS, 600 DKK/h
    ellie = (await createProject(t.db, ACTOR, { clientId, name: "Ellie", color: "blue", billable: true, hourlyRate: null, currency: null, archived: false })).id;
    frontend = (await createProject(t.db, ACTOR, { clientId, name: "Frontend", color: "green", billable: true, hourlyRate: "650", currency: null, archived: false })).id;
  });
  afterAll(async () => {
    await t?.drop();
  });

  it("freezes the rate in force when a session is recorded: contract, project, then client", async () => {
    const a = await createEntry(t.db, ACTOR, session(ellie, "2026-10-06T08:00:00Z", 2));
    const b = await createEntry(t.db, ACTOR, session(frontend, "2026-10-06T11:00:00Z", 1));
    expect([a.hourlyRate, a.currency, b.hourlyRate]).toEqual(["600.0000", "DKK", "650.0000"]);

    await setContract(t.db, ACTOR, { clientId, projectId: null, hours: "40", period: "month", startsOn: "2026-11-01", hourlyRate: "620", currency: "DKK", overLimit: "not_billable", warnAtPercent: 80, notes: null });
    const c = await createEntry(t.db, ACTOR, session(ellie, "2026-11-02T08:00:00Z", 1));
    expect(c.hourlyRate).toBe("620.0000");
    // The October session keeps the rate it was recorded with.
    expect((await t.db.select().from(timeEntries).where(eq(timeEntries.id, a.id)))[0]!.hourlyRate).toBe("600.0000");
  });

  it("switches the timer at the same instant, and lets the later start win when two devices were offline", async () => {
    const first = await startTimer(t.db, ACTOR, { projectId: ellie, title: "Agents", at: new Date("2026-11-03T08:00:00Z") });
    const second = await startTimer(t.db, ACTOR, { projectId: frontend, at: new Date("2026-11-03T10:00:00Z") });
    const stoppedFirst = (await t.db.select().from(timeEntries).where(eq(timeEntries.id, first.id)))[0]!;
    expect(stoppedFirst.endedAt?.toISOString()).toBe("2026-11-03T10:00:00.000Z");
    expect((await runningEntry(t.db))?.id).toBe(second.id);

    // Another device started earlier while offline: it ends where the later timer began.
    const offline = await createEntry(t.db, ACTOR, { projectId: ellie, title: "Offline", startedAt: new Date("2026-11-03T09:30:00Z"), endedAt: null }, "11111111-1111-4111-8111-111111111111");
    expect(offline.endedAt?.toISOString()).toBe("2026-11-03T10:00:00.000Z");
    expect((await runningEntry(t.db))?.id).toBe(second.id);

    const stopped = await stopTimer(t.db, ACTOR, new Date("2026-11-03T12:00:00Z"));
    expect(stopped.id).toBe(second.id);
    await expect(stopTimer(t.db, ACTOR)).rejects.toBeInstanceOf(UserError);
  });

  it("refuses a stale version and replays a sync write idempotently", async () => {
    const id = "22222222-2222-4222-8222-222222222222";
    const created = await putEntry(t.db, ACTOR, id, session(ellie, "2026-11-04T08:00:00Z", 3, "Review"));
    expect(created.created).toBe(true);
    const updated = await putEntry(t.db, ACTOR, id, session(ellie, "2026-11-04T08:00:00Z", 3.5, "Review"), created.entry.version);
    expect([updated.created, updated.entry.version]).toEqual([false, created.entry.version + 1]);
    await expect(updateEntry(t.db, ACTOR, id, session(ellie, "2026-11-04T08:00:00Z", 4), created.entry.version)).rejects.toMatchObject({ status: 409 });
  });

  it("refuses sessions in the future", async () => {
    const future = new Date(Date.now() + 3600_000);
    await expect(createEntry(t.db, ACTOR, { projectId: ellie, title: "", startedAt: future, endedAt: new Date(future.getTime() + 3600_000) })).rejects.toThrow();
  });

  it("invoices tracked time: lines per project and rate, volume applied, sessions reserved", async () => {
    // November: 1 h (c) + 2 h Ellie (first) + 0.5 h Ellie (offline) + 2 h Frontend (second) + 3.5 h Review = 9 h, all within 40 h.
    await createEntry(t.db, ACTOR, session(ellie, "2026-11-10T08:00:00Z", 35, "Long run")); // pushes the month to 44 h
    const { invoice, report } = await invoiceFromTime(t.db, ACTOR, { clientId, from: "2026-11-01", to: "2026-11-30", includeTimesheet: true, issueDate: todayIn("Europe/Paris") });
    expect(report.overLimit[0]).toMatchObject({ applied: "excluded", excessHours: "4.00" });
    const lines = await getLines(t.db, invoice.id);
    // The client's contract fixes 620 DKK for every project; 4 h past the 40 h volume are left out.
    expect(lines.map((l) => [l.workOrder, l.unitPrice, l.quantity])).toEqual([
      ["Ellie", "620.0000", "38.0000"],
      ["Frontend", "620.0000", "2.0000"],
    ]);
    expect(invoice.periodStart).toBe("2026-11-01");
    expect((await unbilledTime(t.db)).map((u) => u.hours)).toEqual(["3.00"]); // October's sessions
    // Deleting the draft releases the reservation.
    await deleteDraft(t.db, ACTOR, invoice.id);
    expect((await unbilledTime(t.db))[0]!.sessions).toBeGreaterThan(2);
  });

  it("freezes billed sessions at issuance with a timesheet annex, and a full credit note releases them", async () => {
    const { invoice, report } = await invoiceFromTime(t.db, ACTOR, { clientId, from: "2026-10-01", to: "2026-10-31", includeTimesheet: true, issueDate: todayIn("Europe/Paris") });
    const issued = await issueDocument(t.db, ACTOR, invoice.id);
    expect(issued.snapshot?.version).toBe(2);
    expect(issued.snapshot?.timesheet?.rows.map((r) => [r.date, r.project, r.hours])).toEqual([
      ["2026-10-06", "Ellie", "2.00"],
      ["2026-10-06", "Frontend", "1.00"],
    ]);
    expect(issued.snapshot?.timesheet?.totalHours).toBe("3.00");

    const billedId = report.entryIds[0]!;
    const billed = (await t.db.select().from(timeEntries).where(eq(timeEntries.id, billedId)))[0]! as TimeEntry;
    await expect(updateEntry(t.db, ACTOR, billedId, { projectId: billed.projectId, title: "Edited", startedAt: billed.startedAt, endedAt: billed.endedAt })).rejects.toThrow();
    await expect(deleteEntry(t.db, ACTOR, billedId)).rejects.toThrow();

    const credit = await createCreditNoteDraft(t.db, ACTOR, issued.id);
    await issueDocument(t.db, ACTOR, credit.id);
    expect((await t.db.select().from(timeEntries).where(eq(timeEntries.id, billedId)))[0]!.invoiceId).toBeNull();
    expect((await getInvoice(t.db, issued.id)).state).toBe("issued");
  });

  it("links sessions to an invoice issued before they were tracked, only for the same client", async () => {
    // Numbering stays chronological: the invoice is recorded today, after the ones above.
    const past = await createDraft(t.db, ACTOR, draft(clientId, { issueDate: todayIn("Europe/Paris") }));
    const issued = await issueDocument(t.db, ACTOR, past.id);
    const october = (await t.db.select().from(timeEntries)).filter((e) => e.startedAt.toISOString().startsWith("2026-10") && !e.invoiceId);
    expect(await attachSessions(t.db, ACTOR, issued.id, october.map((e) => e.id))).toBe(october.length);
    await expect(attachSessions(t.db, ACTOR, issued.id, october.map((e) => e.id))).rejects.toBeInstanceOf(UserError);
  });

  it("reads contract usage for the current period", async () => {
    const [usage] = await budgetUsages(t.db, { clientId, day: "2026-11-15" });
    expect(usage).toMatchObject({ from: "2026-11-01", to: "2026-11-30", volumeHours: "40.00", state: "over" });
  });

  it("feeds every change in order, deletions included, page by page", async () => {
    const all = await changesSince(t.db, 0, 1000);
    expect(all.projects.map((p) => p.name).sort()).toEqual(["Ellie", "Frontend"]);
    const before = all.cursor;
    const extra = await createEntry(t.db, ACTOR, session(frontend, "2026-11-20T08:00:00Z", 1, "Fix"));
    await deleteEntry(t.db, ACTOR, extra.id);
    const next = await changesSince(t.db, before);
    expect(next.entries.map((e) => [e.id, Boolean(e.deletedAt)])).toEqual([[extra.id, true]]);
    const firstPage = await changesSince(t.db, 0, 2);
    expect([firstPage.more, firstPage.projects.length + firstPage.entries.length]).toEqual([true, 2]);
  });
});
