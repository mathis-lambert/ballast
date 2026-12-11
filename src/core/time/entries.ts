/**
 * Time entries as numbers and days: how long a session lasted, which day it belongs to in the
 * business time zone, and how hours are rounded for an invoice. Pure, like the rest of src/core.
 */
import { dec, type Decimal } from "../money";
import { workClock } from "./zone";

export interface TimedEntry {
  startedAt: Date;
  /** Null while the timer runs. */
  endedAt: Date | null;
}

/** Elapsed seconds, measured from the stored instants (a running session counts up to `now`). */
export function entrySeconds(entry: TimedEntry, now = new Date()): number {
  return Math.max(0, Math.round(((entry.endedAt ?? now).getTime() - entry.startedAt.getTime()) / 1000));
}

/**
 * The working day a session belongs to: the day it started in the business time zone, the evening
 * before when it started between midnight and 05:00 (DAY_START).
 */
export function entryDay(entry: Pick<TimedEntry, "startedAt">, timeZone: string): string {
  return workClock(entry.startedAt, timeZone).day;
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

/** Colours a project can take (tokens `--project-<colour>` in the interface). */
export const PROJECT_COLORS = ["coral", "orange", "gold", "lime", "green", "teal", "cyan", "blue", "indigo", "purple", "pink", "slate"] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

/** A running clock: 3725 s → "1:02:05"; under an hour "2:05". */
export function clockLabel(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** A length to the minute, never read as a clock time: 5400 s → "1 h 30", 2700 s → "45 min". */
export function durationLabel(seconds: number): string {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}
