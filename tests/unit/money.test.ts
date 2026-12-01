import { describe, expect, it } from "vitest";
import { dec, formatMoney, formatQuantity, roundMoney, sum, toMoneyString } from "@/core/money";
import { calculateTotals } from "@/core/invoice/calculate";

describe("money", () => {
  it("parses French decimal commas and spaces", () => {
    expect(dec("26,64").toFixed()).toBe("26.64");
    expect(dec("15 984,00").toFixed(2)).toBe("15984.00");
  });

  it("rejects non-decimal input and binary floats", () => {
    expect(() => dec("12a")).toThrow();
    expect(() => dec("1e5")).toThrow();
    // @ts-expect-error numbers are not accepted on purpose
    expect(() => dec(0.1)).toThrow();
  });

  it("is exact where floats are not", () => {
    expect(sum(["0.1", "0.2"]).toFixed()).toBe("0.3");
    expect(dec("26.64").times(dec("600")).toFixed(2)).toBe("15984.00");
  });

  it("rounds half away from zero to the currency minor unit", () => {
    expect(toMoneyString("1.005", "EUR")).toBe("1.01");
    expect(toMoneyString("-1.005", "EUR")).toBe("-1.01");
    expect(toMoneyString("100.5", "JPY")).toBe("101");
    expect(roundMoney("2.675", "DKK").toFixed(2)).toBe("2.68");
  });

  it("formats amounts for display", () => {
    expect(formatMoney("15984", "DKK")).toBe("15,984.00 DKK");
    expect(formatMoney("2138.76", "EUR", "fr-FR")).toBe("2 138,76 €");
    expect(formatMoney("-1234567.5", "EUR")).toBe("-1,234,567.50 EUR");
    expect(formatQuantity("26.64")).toBe("26.64");
    expect(formatQuantity("1.5")).toBe("1.50");
    expect(formatQuantity("1.125")).toBe("1.125");
  });
});

describe("calculateTotals", () => {
  it("reproduces the October 2026 invoice", () => {
    const totals = calculateTotals([{ quantity: "26.64", unitPrice: "600" }], { currency: "DKK", vatRate: "0" });
    expect(totals).toEqual({ lines: ["15984.00"], subtotal: "15984.00", vatAmount: "0.00", total: "15984.00" });
  });

  it("rounds each line, then sums, then applies VAT once", () => {
    const totals = calculateTotals(
      [
        { quantity: "1.333", unitPrice: "10.01" }, // 13.34333 → 13.34
        { quantity: "2.5", unitPrice: "99.99" }, // 249.975 → 249.98
      ],
      { currency: "EUR", vatRate: "20" },
    );
    expect(totals.lines).toEqual(["13.34", "249.98"]);
    expect(totals.subtotal).toBe("263.32");
    expect(totals.vatAmount).toBe("52.66"); // 52.664
    expect(totals.total).toBe("315.98");
  });

  it("produces negative totals for credit notes", () => {
    const totals = calculateTotals([{ quantity: "26.64", unitPrice: "600" }], { currency: "DKK", vatRate: "0", sign: -1 });
    expect(totals.total).toBe("-15984.00");
  });

  it("handles an empty invoice", () => {
    expect(calculateTotals([], { currency: "EUR", vatRate: "20" }).total).toBe("0.00");
  });
});
