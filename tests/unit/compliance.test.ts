import { describe, expect, it } from "vitest";
import { aggregateDes, desCsv, desDeadline, toCsv, toEur } from "@/core/compliance/des";
import { estimateContributions, urssafDeadline, DEFAULT_CONTRIBUTION_RATES } from "@/core/compliance/urssaf";
import { frenchHolidays, nthWorkingDay, endOfMonth, todayIn } from "@/core/dates";
import { DEFAULT_MENTIONS, resolveMentions, suggestRegime } from "@/core/tax/regimes";

describe("French calendar", () => {
  it("computes moving holidays", () => {
    const h2026 = frenchHolidays(2026);
    expect(h2026.has("2026-04-06")).toBe(true); // Easter Monday
    expect(h2026.has("2026-05-14")).toBe(true); // Ascension
    expect(h2026.has("2026-05-25")).toBe(true); // Whit Monday
    expect(h2026.has("2026-11-11")).toBe(true);
  });

  it("counts working days, skipping Sundays and holidays", () => {
    // November 2026: 1st is a Sunday and All Saints'; 11th is Armistice Day.
    expect(nthWorkingDay("2026-11", 10, { excludeSaturday: false })).toBe("2026-11-13");
    expect(nthWorkingDay("2026-11", 10, { excludeSaturday: true })).toBe("2026-11-16");
  });

  it("handles month ends and time zones", () => {
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(todayIn("Europe/Paris", new Date("2026-10-31T23:30:00Z"))).toBe("2026-11-01");
  });
});

describe("DES", () => {
  const october = {
    documentId: "a",
    number: "INV-2026-001",
    kind: "invoice" as const,
    customerName: "Nordlys ApS",
    customerVatNumber: "DK 87654321",
    chargeableOn: "2026-10-31",
    currency: "DKK",
    amount: "15984.00",
    ecbRate: "7.4735",
    ecbRateDate: "2026-10-30",
  };

  it("declares October 2026 in whole euros", () => {
    const summary = aggregateDes("2026-10", [october]);
    expect(summary.lines).toHaveLength(1);
    expect(summary.lines[0]!.customerVatNumber).toBe("DK87654321");
    expect(summary.lines[0]!.exactEur).toBe("2138.76");
    expect(summary.lines[0]!.valueEur).toBe("2139");
    expect(summary.totalEur).toBe("2139");
  });

  it("groups by VAT number, nets credit notes and flags missing rates", () => {
    const summary = aggregateDes("2026-10", [
      october,
      { ...october, documentId: "b", number: "CN-2026-001", kind: "credit_note", amount: "-1000.00" },
      { ...october, documentId: "c", number: "INV-X", customerVatNumber: "DE123456789", ecbRate: null, currency: "USD" },
      { ...october, documentId: "d", number: "INV-NOV", chargeableOn: "2026-11-30" },
    ]);
    expect(summary.lines.map((l) => l.customerVatNumber)).toEqual(["DE123456789", "DK87654321"]);
    expect(summary.lines[1]!.exactEur).toBe("2004.95");
    expect(summary.missingRates).toEqual(["INV-X"]);
    expect(desCsv(summary)).toContain("DK87654321");
  });

  it("converts with the ECB quote direction (units per euro)", () => {
    expect(toEur("7.4735", "DKK", "7.4735")).toBe("1.00");
    expect(toEur("10", "EUR", null)).toBe("10.00");
    expect(toEur("10", "DKK", null)).toBeNull();
  });

  it("computes the deadline (10th working day of the next month)", () => {
    expect(desDeadline("2026-10")).toBe("2026-11-13");
    expect(desDeadline("2026-11")).toBe("2026-12-11");
  });
});

describe("CSV", () => {
  it("escapes and defuses formulas", () => {
    expect(toCsv([["a,b", '"q"', "=SUM(A1)", "-12.5", "@x"]])).toBe('"a,b","""q""",\'=SUM(A1),-12.5,\'@x\r\n');
  });
});

describe("URSSAF", () => {
  it("estimates contributions on received revenue", () => {
    const estimate = estimateContributions("2138.76", DEFAULT_CONTRIBUTION_RATES);
    expect(estimate.items.map((i) => i.amount)).toEqual(["547.52", "4.28"]);
    expect(estimate.total).toBe("551.80");
  });

  it("knows monthly and quarterly deadlines", () => {
    expect(urssafDeadline("2026-11")).toBe("2026-12-31");
    expect(urssafDeadline("2026-Q4")).toBe("2027-01-31");
  });
});

describe("tax regimes", () => {
  it("suggests the regime from the customer", () => {
    expect(suggestRegime({ sellerVatFranchise: true, customerCountry: "DK", customerVatNumber: "DK87654321" })).toBe(
      "eu_reverse_charge",
    );
    expect(suggestRegime({ sellerVatFranchise: true, customerCountry: "FR" })).toBe("fr_franchise");
    expect(suggestRegime({ sellerVatFranchise: false, customerCountry: "FR" })).toBe("fr_vat");
    expect(suggestRegime({ sellerVatFranchise: true, customerCountry: "US" })).toBe("non_eu_export");
    expect(suggestRegime({ sellerVatFranchise: true, customerCountry: "DE", customerVatNumber: "" })).toBe(
      "fr_franchise",
    );
  });

  it("only prints the mentions that apply", () => {
    const eu = resolveMentions(DEFAULT_MENTIONS, { regime: "eu_reverse_charge", b2b: true, language: "en" }).map(
      (m) => m.id,
    );
    expect(eu).toContain("reverse-charge");
    expect(eu).not.toContain("vat-franchise");
    expect(eu).toContain("recovery-fee");
    const fr = resolveMentions(DEFAULT_MENTIONS, { regime: "fr_franchise", b2b: true, language: "fr" });
    expect(fr.find((m) => m.id === "vat-franchise")?.text).toBe("TVA non applicable, art. 293 B du CGI.");
    expect(fr.map((m) => m.id)).not.toContain("reverse-charge");
  });
});
