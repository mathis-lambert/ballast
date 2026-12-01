/**
 * ECB euro foreign exchange reference rates.
 *
 * Rule used for VAT/DES conversions: the last rate published by the ECB on or before the date
 * (weekends and TARGET holidays have no rate, so the previous publication applies).
 * Rates are cached forever: a published reference rate never changes.
 */
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { addDays } from "@/core/dates";
import type { DbOrTx } from "../../db/client";
import { fxRates } from "../../db/schema";

const ECB_URL = "https://data-api.ecb.europa.eu/service/data/EXR";
export const ECB_SOURCE = "ECB euro foreign exchange reference rate";

export interface Rate {
  currency: string;
  rate: string; // units per 1 EUR
  rateDate: string;
  source: string;
}

interface EcbJson {
  dataSets: { series: Record<string, { observations: Record<string, [number | string | null]> }> }[];
  structure: { dimensions: { observation: { values: { id: string }[] }[] } };
}

export class FxUnavailableError extends Error {}

export async function fetchEcbRates(currency: string, from: string, to: string): Promise<Rate[]> {
  const url = `${ECB_URL}/D.${currency}.EUR.SP00.A?startPeriod=${from}&endPeriod=${to}&format=jsondata`;
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    throw new FxUnavailableError(`The ECB service is unreachable (${(error as Error).message}).`);
  }
  if (response.status === 404) return []; // no data in range
  if (!response.ok) throw new FxUnavailableError(`The ECB service answered ${response.status}.`);
  const text = await response.text();
  if (!text.trim()) return [];
  // The ECB returns numbers as JSON numbers; read them from the raw text to avoid float rounding.
  const json = JSON.parse(text, (_key, value, context?: { source: string }) =>
    typeof value === "number" && context?.source ? context.source : value,
  ) as EcbJson;
  const dates = json.structure.dimensions.observation[0]?.values.map((v) => v.id) ?? [];
  const series = Object.values(json.dataSets[0]?.series ?? {})[0];
  if (!series) return [];
  return Object.entries(series.observations)
    .filter(([, [value]]) => value !== null)
    .map(([index, [value]]) => ({
      currency,
      rate: String(value),
      rateDate: dates[Number(index)]!,
      source: ECB_SOURCE,
    }));
}

/**
 * Answers already worked out in this process. A date more than two days old can't get a new
 * publication any more, so its answer is final; a recent one is kept for a few minutes only, so
 * pages don't ask the ECB again on every render while a publication may still be on its way.
 */
const memo = new Map<string, { rate: Rate; until: number }>();
const RECENT_TTL = 10 * 60_000;

function remember(key: string, date: string, rate: Rate): Rate {
  const settled = date < addDays(new Date().toISOString().slice(0, 10), -2);
  memo.set(key, { rate, until: settled ? Infinity : Date.now() + RECENT_TTL });
  return rate;
}

/** Returns the reference rate applicable on `date`, fetching and caching it if needed. */
export async function ecbRateOn(db: DbOrTx, currency: string, date: string): Promise<Rate> {
  if (currency === "EUR") return { currency, rate: "1", rateDate: date, source: "identity" };
  const key = `${currency}:${date}`;
  const hit = memo.get(key);
  if (hit && hit.until > Date.now()) return hit.rate;

  const lookup = async () => {
    const [row] = await db
      .select()
      .from(fxRates)
      .where(and(eq(fxRates.currency, currency), lte(fxRates.rateDate, date), gte(fxRates.rateDate, addDays(date, -10))))
      .orderBy(desc(fxRates.rateDate))
      .limit(1);
    return row ? { currency: row.currency, rate: row.rate, rateDate: row.rateDate, source: ECB_SOURCE } : null;
  };
  // A cached rate on the exact date is final. Otherwise a later publication may exist that the
  // cache never saw (it only knows what earlier lookups fetched), so ask the ECB again.
  const cached = await lookup();
  if (cached && cached.rateDate === date) return remember(key, date, cached);

  const fetched = await fetchEcbRates(currency, addDays(date, -10), date);
  if (fetched.length) {
    await db
      .insert(fxRates)
      .values(fetched.map((r) => ({ currency: r.currency, rateDate: r.rateDate, rate: r.rate, source: "ECB" })))
      .onConflictDoNothing();
  }
  const row = await lookup();
  if (!row) throw new FxUnavailableError(`No ECB rate for ${currency} around ${date}.`);
  return remember(key, date, row);
}

/** Rates for a whole range (used by charts and the revenue page). */
export async function cachedRates(db: DbOrTx, currency: string) {
  return db.select().from(fxRates).where(eq(fxRates.currency, currency)).orderBy(desc(fxRates.rateDate));
}
