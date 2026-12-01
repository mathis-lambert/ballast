/**
 * Exact decimal arithmetic for money and quantities.
 *
 * All amounts travel as decimal strings ("15984.00") between layers and are
 * computed with big.js. Binary floating point is never used for money.
 */
import Big from "big.js";

// Strict mode: constructing a Big from a JS number throws, so floats can't leak in.
const B = Big();
B.strict = true;
B.DP = 20;
B.RM = Big.roundHalfUp;

export type Decimal = InstanceType<typeof B>;
export type DecimalInput = string | Decimal;

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

/** Parses a user or database decimal. Accepts "26,64" (French comma) and spaces. */
export function dec(value: DecimalInput): Decimal {
  if (value instanceof B) return value;
  if (typeof value !== "string") throw new TypeError("Decimals must be strings, never numbers");
  const normalized = value.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!DECIMAL_PATTERN.test(normalized)) {
    throw new TypeError(`Invalid decimal: "${value}"`);
  }
  return new B(normalized);
}

export function isDecimal(value: string): boolean {
  const normalized = value.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  return DECIMAL_PATTERN.test(normalized);
}

export const ZERO = new B("0");

/** ISO 4217 minor units for the currencies we expect. Unknown codes default to 2. */
const MINOR_UNITS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  ISK: 0,
  HUF: 2,
  BHD: 3,
  KWD: 3,
  TND: 3,
};

function minorUnits(currency: string): number {
  return MINOR_UNITS[currency.toUpperCase()] ?? 2;
}

/** Rounds half away from zero to the currency's minor unit (commercial rounding). */
export function roundMoney(value: DecimalInput, currency: string): Decimal {
  return dec(value).round(minorUnits(currency), Big.roundHalfUp);
}

export function toMoneyString(value: DecimalInput, currency: string): string {
  return roundMoney(value, currency).toFixed(minorUnits(currency));
}

export function sum(values: DecimalInput[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(dec(v)), ZERO);
}

export function multiply(a: DecimalInput, b: DecimalInput): Decimal {
  return dec(a).times(dec(b));
}

/** Rounds to whole units (used for declarations rounded to the euro). */
export function roundToUnit(value: DecimalInput): Decimal {
  return dec(value).round(0, Big.roundHalfUp);
}

export function compare(a: DecimalInput, b: DecimalInput): -1 | 0 | 1 {
  return dec(a).cmp(dec(b));
}

/** Normalizes a quantity/rate to a canonical string without trailing zeros noise. */
export function normalizeDecimal(value: DecimalInput, maxDp = 4): string {
  const d = dec(value).round(maxDp, Big.roundHalfUp);
  return d.toFixed();
}

export function formatDecimal(value: DecimalInput, dp: number, locale = "en-GB"): string {
  const fixed = dec(value).toFixed(dp);
  // Format the integer part with grouping without going through Number for large values.
  const negative = fixed.startsWith("-");
  const [intPart, fracPart] = (negative ? fixed.slice(1) : fixed).split(".");
  const groupSep = locale.startsWith("fr") ? "\u202f" : ",";
  const decimalSep = locale.startsWith("fr") ? "," : ".";
  const grouped = (intPart ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, groupSep);
  return `${negative ? "-" : ""}${grouped}${fracPart ? decimalSep + fracPart : ""}`;
}

export function formatMoney(value: DecimalInput, currency: string, locale = "en-GB"): string {
  const formatted = formatDecimal(roundMoney(value, currency), minorUnits(currency), locale);
  if (currency === "EUR" && locale.startsWith("fr")) return `${formatted}\u00a0€`;
  return `${formatted}\u00a0${currency}`;
}

/** Like formatMoney, without the decimals when the amount is whole (37,500 EUR, 1,234.50 EUR). For headings and figures, not documents. */
export function formatMoneyCompact(value: DecimalInput, currency: string, locale = "en-GB"): string {
  return formatMoney(value, currency, locale).replace(/[.,]00(?=\s)/, "");
}

/** Display a quantity with at least `minDp` and up to 4 decimals (26.64, 1.5 → 1.50). */
export function formatQuantity(value: DecimalInput, minDp = 2, locale = "en-GB"): string {
  const d = dec(value);
  const raw = d.toFixed();
  const decimals = raw.includes(".") ? raw.split(".")[1]!.length : 0;
  return formatDecimal(d, Math.min(4, Math.max(minDp, decimals)), locale);
}
