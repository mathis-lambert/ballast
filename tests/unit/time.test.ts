/** Time tracking arithmetic: durations, days in the business time zone, rounding, volumes, invoice lines. */
import { describe, expect, it } from "vitest";
import { budgetUsage, contractOn, periodBounds, type ContractTerms } from "@/core/time/contracts";
import { entryDay, entrySeconds, roundHours } from "@/core/time/entries";
import { buildTimeInvoice, type BillableEntry } from "@/core/time/billing";

const at = (iso: string) => new Date(iso);

describe("entries", () => {
  it("measures from the stored instants and counts a running session up to now", () => {
    expect(entrySeconds({ startedAt: at("2026-11-03T09:00:00Z"), endedAt: at("2026-11-03T10:30:00Z") })).toBe(5400);
    expect(entrySeconds({ startedAt: at("2026-11-03T09:00:00Z"), endedAt: null }, at("2026-11-03T09:00:42Z"))).toBe(42);
  });

  it("puts a session on the day it started in the business time zone", () => {
    expect(entryDay({ startedAt: at("2026-11-30T23:30:00Z") }, "Europe/Paris")).toBe("2026-12-01");
    expect(entryDay({ startedAt: at("2026-11-30T23:30:00Z") }, "UTC")).toBe("2026-11-30");
  });

  it("rounds hours once, exactly, to the hundredth or to the quarter", () => {
    expect(roundHours(122_799, "exact")).toBe("34.1108");
    expect(roundHours(122_799, "hundredth")).toBe("34.11");
    expect(roundHours(122_799, "quarter")).toBe("34.00");
    expect(roundHours(4_050, "quarter")).toBe("1.25"); // 1 h 07 min 30 s: halfway rounds up
  });
});

const contract = (overrides: Partial<ContractTerms> = {}): ContractTerms => ({
  id: "c1",
  clientId: "hybird",
  projectId: null,
  hours: "40",
  period: "month",
  startsOn: "2026-01-01",
  endsOn: null,
  hourlyRate: null,
  currency: null,
  overLimit: "ask",
  warnAtPercent: 80,
  ...overrides,
});

describe("contracts", () => {
  it("finds the period of a day", () => {
    expect(periodBounds("month", "2026-02-14")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodBounds("week", "2026-12-10")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(periodBounds("quarter", "2026-11-05")).toEqual({ from: "2026-10-01", to: "2026-12-31" });
  });

  it("prefers the project's contract, then the latest one in force", () => {
    const client = contract({ id: "client" });
    const older = contract({ id: "old", projectId: "ellie", startsOn: "2026-01-01", endsOn: "2026-10-31" });
    const newer = contract({ id: "new", projectId: "ellie", startsOn: "2026-11-01" });
    expect(contractOn([client, older, newer], "hybird", "ellie", "2026-11-12")?.id).toBe("new");
    expect(contractOn([client, older, newer], "hybird", "ellie", "2026-10-12")?.id).toBe("old");
    expect(contractOn([client, older, newer], "hybird", "frontend", "2026-11-12")?.id).toBe("client");
  });

  it("tells how much of the volume is used", () => {
    const usage = budgetUsage(contract(), { from: "2026-11-01", to: "2026-11-30" }, [32 * 3600, 1800]);
    expect(usage).toMatchObject({ usedHours: "32.50", remainingHours: "7.50", percent: "81.25", state: "warn" });
    expect(budgetUsage(contract(), { from: "2026-11-01", to: "2026-11-30" }, [41 * 3600]).state).toBe("over");
  });
});

describe("buildTimeInvoice", () => {
  const entry = (id: string, project: string, start: string, hours: number, overrides: Partial<BillableEntry> = {}): BillableEntry => ({
    id,
    clientId: "hybird",
    projectId: project,
    projectName: project === "ellie" ? "Ellie" : "Frontend",
    title: `Task ${id}`,
    startedAt: at(start),
    endedAt: new Date(at(start).getTime() + hours * 3600_000),
    day: start.slice(0, 10),
    hourlyRate: "600",
    currency: "DKK",
    ...overrides,
  });
  const base = { currency: "DKK", rounding: "hundredth" as const, description: "AI & Software Engineering Consultancy", contracts: [] };

  it("makes one line per project and rate, with the titles as tasks", () => {
    const result = buildTimeInvoice(
      [
        entry("a", "ellie", "2026-11-03T08:00:00Z", 2, { title: "Agents" }),
        entry("b", "ellie", "2026-11-04T08:00:00Z", 1.5, { title: "Agents" }),
        entry("c", "frontend", "2026-11-05T08:00:00Z", 1, { title: "Dashboard" }),
        entry("d", "ellie", "2026-11-28T08:00:00Z", 1, { title: "Review", hourlyRate: "650" }),
        entry("e", "ellie", "2026-11-06T08:00:00Z", 1, { currency: "EUR" }),
      ],
      base,
    );
    expect(result.lines).toEqual([
      { description: base.description, workOrder: "Ellie", tasks: "Agents", quantity: "3.50", unit: "hour", unitPrice: "600" },
      { description: base.description, workOrder: "Frontend", tasks: "Dashboard", quantity: "1.00", unit: "hour", unitPrice: "600" },
      { description: base.description, workOrder: "Ellie", tasks: "Review", quantity: "1.00", unit: "hour", unitPrice: "650" },
    ]);
    expect(result.otherCurrencyIds).toEqual(["e"]);
    expect([result.periodStart, result.periodEnd, result.totalHours]).toEqual(["2026-11-03", "2026-11-28", "5.50"]);
  });

  it("applies a monthly volume: billed, left out, or reported", () => {
    const sessions = [entry("a", "ellie", "2026-11-03T08:00:00Z", 30), entry("b", "ellie", "2026-11-20T08:00:00Z", 15)];
    const capped = buildTimeInvoice(sessions, { ...base, contracts: [contract({ overLimit: "not_billable" })] });
    expect(capped.lines[0]!.quantity).toBe("40.00");
    expect(capped.overLimit[0]).toMatchObject({ excessHours: "5.00", applied: "excluded" });

    const asked = buildTimeInvoice(sessions, { ...base, contracts: [contract()] });
    expect(asked.lines[0]!.quantity).toBe("45.00");
    expect(asked.overLimit[0]).toMatchObject({ rule: "ask", applied: "included" });

    const earlier = buildTimeInvoice([sessions[1]!], { ...base, contracts: [contract({ overLimit: "not_billable" })], alreadyUsed: { "c1:2026-11-01": 40 * 3600 } });
    expect(earlier.lines).toEqual([]);
    expect(earlier.excludedIds).toEqual(["b"]);
  });
});
