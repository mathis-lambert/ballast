/**
 * Time entries as numbers and days: how long a session lasted, which day it belongs to in the
 * business time zone, and how hours are rounded for an invoice. Pure, like the rest of src/core.
 */
import { dec, type Decimal } from "../money";
import { todayIn } from "../dates";

export interface TimedEntry {
  startedAt: Date;
  /** Null while the timer runs. */
  endedAt: Date | null;
}

/** Elapsed seconds, measured from the stored instants (a running session counts up to `now`). */
export function entrySeconds(entry: TimedEntry, now = new Date()): number {
  return Math.max(0, Math.round(((entry.endedAt ?? now).getTime() - entry.startedAt.getTime()) / 1000));
}

/** The civil day a session belongs to: the day it started, in the business time zone. */
export function entryDay(entry: Pick<TimedEntry, "startedAt">, timeZone: string): string {
  return todayIn(timeZone, entry.startedAt);
}

export function hoursOf(seconds: number | Decimal): Decimal {
  return dec(typeof seconds === "number" ? String(seconds) : seconds).div("3600");
}

export const HOUR_ROUNDINGS = ["exact", "hundredth", "quarter"] as const;
export type HourRounding = (typeof HOUR_ROUNDINGS)[number];

/**
 * Hours as an invoice quantity: exact (to the second, 4 decimals as stored), to the hundredth of
 * an hour, or to the nearest quarter hour. Halves round up. Applied to a line's total, never per
 * session, so rounding never adds up.
 */
export function roundHours(seconds: number | Decimal, rounding: HourRounding): string {
  const hours = hoursOf(seconds);
  if (rounding === "quarter") return hours.times("4").round(0, 1).div("4").toFixed(2);
  if (rounding === "hundredth") return hours.round(2, 1).toFixed(2);
  return hours.round(4, 1).toFixed();
}
