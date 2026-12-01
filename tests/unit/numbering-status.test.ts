import { describe, expect, it } from "vitest";
import { formatNumber, parseNumber, periodKey, validateTemplate } from "@/core/invoice/numbering";
import { deriveStatus, outstanding, type StatusInput } from "@/core/invoice/status";

describe("numbering templates", () => {
  it("formats numbers", () => {
    expect(formatNumber("INV-{YYYY}-{SEQ:3}", 2, "2026-11-30")).toBe("INV-2026-002");
    expect(formatNumber("F{YY}{MM}-{SEQ}", 12, "2027-01-31")).toBe("F2701-12");
    expect(formatNumber("INV-{SEQ:4}", 12345, "2026-01-01")).toBe("INV-12345");
  });

  it("parses numbers back to continue a series", () => {
    expect(parseNumber("INV-{YYYY}-{SEQ:3}", "INV-2026-001")).toEqual({ seq: 1, year: "2026" });
    expect(parseNumber("INV-{SEQ:4}", "INV-0007")).toEqual({ seq: 7 });
    expect(parseNumber("INV-{YYYY}-{SEQ:3}", "INV-2026")).toBeNull();
    expect(parseNumber("A.{SEQ}", "AX1")).toBeNull(); // the dot is literal
  });

  it("validates templates", () => {
    expect(validateTemplate("INV-{YYYY}-{SEQ:3}", "yearly")).toBeNull();
    expect(validateTemplate("INV-{SEQ:3}", "yearly")?.message).toMatch(/yearly reset/);
    expect(validateTemplate("INV-{YYYY}", "never")?.message).toMatch(/exactly one/);
    expect(validateTemplate("INV-{SEQ}-{SEQ}", "never")?.message).toMatch(/exactly one/);
    expect(validateTemplate("INV-{DAY}-{SEQ}", "never")?.message).toMatch(/Unknown token/);
    expect(validateTemplate("<script>{SEQ}", "never")).not.toBeNull();
  });

  it("derives the counter period", () => {
    expect(periodKey("yearly", "2026-11-30")).toBe("2026");
    expect(periodKey("never", "2026-11-30")).toBe("all");
  });
});

describe("status", () => {
  const base: StatusInput = {
    state: "issued",
    kind: "invoice",
    total: "15984.00",
    dueDate: "2026-12-30",
    sentAt: null,
    payments: [],
    credits: [],
    today: "2026-12-01",
  };

  it("walks the lifecycle", () => {
    expect(deriveStatus({ ...base, state: "draft" })).toBe("draft");
    expect(deriveStatus(base)).toBe("issued");
    expect(deriveStatus({ ...base, sentAt: new Date() })).toBe("sent");
    expect(deriveStatus({ ...base, payments: ["5000"] })).toBe("partially_paid");
    expect(deriveStatus({ ...base, payments: ["5000", "10984"] })).toBe("paid");
    expect(deriveStatus({ ...base, today: "2026-12-31" })).toBe("overdue");
    expect(deriveStatus({ ...base, today: "2026-12-31", payments: ["15984"] })).toBe("paid");
    expect(deriveStatus({ ...base, credits: ["-15984.00"] })).toBe("credited");
  });

  it("takes partial credit notes into account", () => {
    const input = { ...base, credits: ["-984.00"], payments: ["15000"] };
    expect(deriveStatus(input)).toBe("paid");
    expect(outstanding(input)).toBe("0");
    expect(outstanding({ ...base, payments: ["984"] })).toBe("15000");
  });
});
