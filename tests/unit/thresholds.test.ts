import { describe, expect, it } from "vitest";
import { evaluateThresholds, revenuePerRetirementQuarter, thresholdsFor, type BusinessStatus } from "@/core/compliance/thresholds";

const micro: BusinessStatus = { taxStatus: "micro", activityKind: "services_bnc", vatFranchise: true, versementLiberatoire: false };
const ids = (s: BusinessStatus, y = 2026) => thresholdsFor(s, y).items.map((t) => t.id);
const reading = (s: BusinessStatus, id: string, amount: string, previous = "0", year = 2026) =>
  evaluateThresholds(thresholdsFor(s, year), amount, previous).find((r) => r.id === id)!;

describe("thresholdsFor", () => {
  it("picks the thresholds of a micro-entrepreneur in liberal services", () => {
    expect(ids(micro)).toEqual(["micro_ceiling", "vat_franchise", "retirement_quarters", "dedicated_account", "cfe_exemption"]);
    const set = thresholdsFor(micro, 2026);
    expect(set.basis).toBe("received");
    expect(set.items.find((t) => t.id === "micro_ceiling")!.limit).toBe("83600");
    expect(set.items.find((t) => t.id === "vat_franchise")).toMatchObject({ limit: "37500", higher: "41250" });
  });

  it("uses the sales figures for a seller of goods", () => {
    const set = thresholdsFor({ ...micro, activityKind: "sales" }, 2026);
    expect(set.items.find((t) => t.id === "micro_ceiling")!.limit).toBe("203100");
    expect(set.items.find((t) => t.id === "vat_franchise")).toMatchObject({ limit: "85000", higher: "93500" });
  });

  it("follows the year: 2025 ceilings differ from 2026", () => {
    expect(thresholdsFor(micro, 2025).items.find((t) => t.id === "micro_ceiling")!.limit).toBe("77700");
  });

  it("adds the versement libératoire condition only when the option is on", () => {
    expect(ids({ ...micro, versementLiberatoire: true })).toContain("versement_liberatoire");
  });

  it("drops micro-only rules under the real regime and measures invoiced revenue", () => {
    const set = thresholdsFor({ ...micro, taxStatus: "real", vatFranchise: false }, 2026);
    expect(set.items.map((t) => t.id)).toEqual(["simplified_ceiling"]);
    expect(set.basis).toBe("invoiced");
  });

  it("flags a year the table doesn't cover and uses the closest one", () => {
    const set = thresholdsFor(micro, 2031);
    expect(set).toMatchObject({ stale: true, valuesYear: 2026 });
    expect(thresholdsFor(micro, 2026).stale).toBe(false);
  });
});

describe("evaluateThresholds", () => {
  it("reads the VAT franchise: under, near, over, over the higher threshold", () => {
    expect(reading(micro, "vat_franchise", "10000").state).toBe("ok");
    expect(reading(micro, "vat_franchise", "31000").state).toBe("near");
    expect(reading(micro, "vat_franchise", "38000").state).toBe("over");
    expect(reading(micro, "vat_franchise", "42000").state).toBe("critical");
  });

  it("only ends the micro regime after two years over the ceiling", () => {
    expect(reading(micro, "micro_ceiling", "90000", "50000").state).toBe("over");
    expect(reading(micro, "micro_ceiling", "90000", "85000").state).toBe("critical");
  });

  it("requires a dedicated account after two years over 10,000 EUR", () => {
    expect(reading(micro, "dedicated_account", "12000", "5000").state).toBe("info");
    expect(reading(micro, "dedicated_account", "12000", "11000").state).toBe("over");
  });

  it("counts retirement quarters from the revenue, capped at 4", () => {
    expect(revenuePerRetirementQuarter("1803", "services_bnc")).toBe("2732"); // 1803 / 0.66, rounded up
    expect(reading(micro, "retirement_quarters", "6000").quarters).toBe(2);
    expect(reading(micro, "retirement_quarters", "50000").quarters).toBe(4);
    expect(reading(micro, "retirement_quarters", "0").quarters).toBe(0);
  });

  it("reports the CFE exemption for revenue up to 5,000 EUR", () => {
    expect(reading(micro, "cfe_exemption", "5000").state).toBe("ok");
    expect(reading(micro, "cfe_exemption", "5000.01").state).toBe("info");
  });
});
