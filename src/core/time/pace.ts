/**
 * Pace of a period in progress: working days elapsed and left, and where the hours and their value
 * land at the end of the period if work goes on at the same rhythm. Working days are Monday to
 * Friday, French public holidays excluded.
 */
import { addDays, isWorkingDay } from "../dates";
import { dec } from "../money";

export const isWeekday = (day: string): boolean => isWorkingDay(day, { excludeSaturday: true });

/** Working days from `from` to `to`, both included. */
export function workingDays(from: string, to: string): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (isWeekday(d)) n++;
  return n;
}

export interface Pace {
  /** Working days elapsed, today included. */
  elapsed: number;
  remaining: number;
  projectedSeconds: number;
  /** Projected value per currency (decimal strings). */
  projectedValue: Record<string, string>;
}

/**
 * Where the period ends at the current rhythm. Null outside the period, or before the first
 * working day has passed (no rhythm yet).
 */
export function paceOf(period: { from: string; to: string }, today: string, seconds: number, value: Record<string, string>): Pace | null {
  if (today < period.from || today > period.to) return null;
  const total = workingDays(period.from, period.to);
  const elapsed = workingDays(period.from, today);
  if (elapsed === 0 || total === 0) return null;
  const factor = dec(String(total)).div(String(elapsed));
  return {
    elapsed,
    remaining: total - elapsed,
    projectedSeconds: Math.round((seconds * total) / elapsed),
    projectedValue: Object.fromEntries(Object.entries(value).map(([c, v]) => [c, dec(v).times(factor).round(2, 1).toFixed(2)])),
  };
}
