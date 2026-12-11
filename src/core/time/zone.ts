/**
 * Wall-clock time in an IANA time zone, for the calendar: where an instant falls (day and minute
 * of the day) and which instant a day and minute name. The browser's own zone never matters:
 * sessions are shown and edited in the business time zone.
 */
import { addDays } from "../dates";
import { periodBounds } from "./contracts";

const formats = new Map<string, Intl.DateTimeFormat>();

function parts(at: Date, timeZone: string) {
  let f = formats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    formats.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) };
}

/** The day and minute of the day (0–1439) at which `at` falls in `timeZone`. */
export function wallClock(at: Date, timeZone: string): { day: string; minutes: number } {
  const p = parts(at, timeZone);
  return { day: p.day, minutes: p.hour * 60 + p.minute + p.second / 60 };
}

/**
 * A working day runs from 05:00 to 05:00: a session started after midnight belongs to the evening
 * before. Every view, report and invoice dates sessions this way.
 */
export const DAY_START = 5 * 60;

/** Working day and minutes since its midnight (past 1440 after midnight) of `at`. */
export function workClock(at: Date, timeZone: string): { day: string; minutes: number } {
  const c = wallClock(at, timeZone);
  return c.minutes < DAY_START ? { day: addDays(c.day, -1), minutes: c.minutes + 1440 } : c;
}

/** Minutes the zone is ahead of UTC at `at` (Paris: 60 in winter, 120 in summer). */
export function offsetMinutes(at: Date, timeZone: string): number {
  const p = parts(at, timeZone);
  const asUtc = Date.UTC(Number(p.day.slice(0, 4)), Number(p.day.slice(5, 7)) - 1, Number(p.day.slice(8, 10)), p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/**
 * The instant that `day` at `minutes` past midnight names in `timeZone`. In the hour skipped when
 * clocks go forward it lands just after the jump; in the repeated hour, on its first occurrence.
 */
export function fromWallClock(day: string, minutes: number, timeZone: string): Date {
  const guess = Date.parse(`${day}T00:00:00Z`) + Math.round(minutes * 60_000);
  // The offsets in force half a day before and after: they differ only around a clock change.
  const before = guess - offsetMinutes(new Date(guess - 43_200_000), timeZone) * 60_000;
  const after = guess - offsetMinutes(new Date(guess + 43_200_000), timeZone) * 60_000;
  const matches = (t: number) => {
    const w = wallClock(new Date(t), timeZone);
    return w.day === day && Math.abs(w.minutes - minutes) < 1 / 120;
  };
  const valid = [before, after].filter(matches);
  // Repeated hour: the first occurrence. Skipped hour: shifted past the jump (the earlier offset).
  return new Date(valid.length ? Math.min(...valid) : before);
}

/**
 * The instants a session drawn on the calendar covers: `day` from `from` to `to` minutes past
 * midnight. Minutes past 1440 run into the next day (a late night drawn on its evening), and an
 * end at or before the start means the next day (22:00 → 01:00). Calendar days, so DST-safe.
 */
export function spanFromWallClock(day: string, from: number, to: number, timeZone: string): { startedAt: Date; endedAt: Date } {
  const at = (minutes: number) => fromWallClock(addDays(day, Math.floor(minutes / 1440)), minutes % 1440, timeZone);
  return { startedAt: at(from), endedAt: at(to > from ? to : to + 1440) };
}

/** Monday to Sunday of the week containing `day`. */
export function weekOf(day: string): string[] {
  const { from } = periodBounds("week", day);
  return Array.from({ length: 7 }, (_, i) => addDays(from, i));
}
