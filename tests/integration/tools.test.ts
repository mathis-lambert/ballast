/**
 * Agent tools that set up an instance (MCP or assistant): profile, settings, invoices issued
 * elsewhere, sent dates and URSSAF declarations, through the same services as the interface.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACTOR, TEST_URL, createTestDb, draft, seedBasics, type TestDb } from "../support/db";
import { TOOLS, type AgentTool, type ToolContext } from "@/server/agent/tools";
import { getInvoice } from "@/server/services/invoicing/invoices";

describe.skipIf(!TEST_URL)("setup tools (PostgreSQL)", () => {
  let t: TestDb;
  let ctx: ToolContext;
  let clientId: string;
  const run = (name: string, input: unknown) => {
    const tool = (TOOLS as readonly AgentTool[]).find((x) => x.name === name)!;
    return tool.run(ctx, tool.input.parse(input)) as Promise<Record<string, unknown>>;
  };

  beforeAll(async () => {
    t = await createTestDb();
    ({ client: { id: clientId } } = await seedBasics(t.db));
    ctx = { db: t.db, actor: ACTOR, baseUrl: "https://ballast.test" };
  });
  afterAll(async () => {
    await t?.drop();
  });

  it("changes part of the profile and the settings", async () => {
    await run("update_business_profile", { profile: { city: "Lyon" } });
    expect(((await run("get_business_profile", {})).profile as { city: string }).city).toBe("Lyon");

    const { settings } = (await run("get_settings", {})) as { settings: { contributionRates: { id: string; rate: string }[] } };
    const rates = settings.contributionRates.map((r) => (r.id === "social" ? { ...r, rate: "19.2" } : r));
    await run("update_settings", { settings: { contributionRates: rates, timezone: "Europe/Paris" } });
    const after = (await run("get_settings", {})) as { settings: { contributionRates: { id: string; rate: string }[] } };
    expect(after.settings.contributionRates.find((r) => r.id === "social")?.rate).toBe("19.2");
    await expect(run("update_settings", { settings: { timezone: "Mars/Olympus" } })).rejects.toThrow();
  });

  it("records invoices issued elsewhere: in the series, numbering continues after them", async () => {
    const outside = await run("record_existing_invoice", { number: "INV-6", invoice: draft(clientId, { currency: "EUR", issueDate: "2026-10-31" }) });
    expect(outside.number).toBe("INV-6");
    await run("record_existing_invoice", { number: "INV-2026-007", invoice: draft(clientId, { currency: "EUR", issueDate: "2026-11-02" }) });

    const created = (await run("create_invoice_draft", { invoice: draft(clientId, { currency: "EUR", issueDate: "2026-11-30" }) })) as { id: string };
    const issued = await run("issue_invoice", { invoiceId: created.id });
    expect(issued.number).toBe("INV-2026-008");

    await run("mark_invoice_sent", { invoiceId: created.id, sentOn: "2026-11-30" });
    expect((await getInvoice(t.db, created.id)).sentAt?.toISOString().slice(0, 10)).toBe("2026-11-30");
  });

  it("records a URSSAF declaration with a receipt of the next month", async () => {
    const [existing] = (await (TOOLS as readonly AgentTool[]).find((x) => x.name === "list_invoices")!.run(ctx, { query: "INV-6" })) as { id: string }[];
    const payment = await run("record_payment", {
      invoiceId: existing!.id,
      payment: { receivedOn: "2026-11-01", amount: "100", amountEur: null, feesEur: "0", method: "bank_transfer", bankReference: null, notes: null },
    });
    const options = (await run("get_urssaf_filing_options", { period: "2026-10" })) as { next: { paymentId: string }[] };
    expect(options.next.map((o) => o.paymentId)).toContain(payment.paymentId);

    const filed = await run("file_urssaf_declaration", {
      period: "2026-10",
      filing: { paymentIds: [payment.paymentId], revenueEur: "100", contributionsEur: "21.50", filedAt: "2026-11-04" },
    });
    expect(filed.receipts).toEqual([payment.paymentId]);
    expect(filed.revenueDeclared).toBe("100");
  });

  it("tracks and invoices time through the agent tools", async () => {
    const { id: projectId } = (await run("save_project", { project: { clientId, name: "Ellie" } })) as { id: string };
    const logged = await run("log_time", { projectId, title: "Agents", startedAt: "2026-11-03T09:00:00+01:00", hours: "2.5" });
    expect(logged.hours).toBe("2.50");
    await run("log_time", { projectId, title: "Review", startedAt: "2026-11-04T09:00:00+01:00", endedAt: "2026-11-04T10:15:00+01:00" });
    await expect(run("log_time", { projectId, startedAt: "2026-11-05T09:00:00+01:00" })).rejects.toThrow();

    const listed = (await run("list_time", { from: "2026-11-01", to: "2026-11-30" })) as { sessions: { hours: string }[]; totalHours: string };
    expect([listed.sessions.length, listed.totalHours]).toEqual([2, "3.75"]);
    const unbilled = (await run("get_unbilled_time", { clientId })) as { clients: { hours: string }[] };
    expect(unbilled.clients[0]!.hours).toBe("3.75");

    const invoiced = (await run("invoice_time", { clientId, from: "2026-11-01", to: "2026-11-30" })) as { invoiceId: string; report: { totalHours: string } };
    expect(invoiced.report.totalHours).toBe("3.75");
    expect(((await run("get_unbilled_time", { clientId })) as { clients: unknown[] }).clients).toEqual([]);
  });
});
