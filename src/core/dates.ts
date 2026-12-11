/**
 * Calendar-date helpers on ISO strings (YYYY-MM-DD). Invoices deal in civil dates, not instants,
 * so everything here is time-zone free; "today" is computed once in the business time zone.
 */

type IsoDate = string;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function toUtc(date: IsoDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

function fromUtc(d: Date): IsoDate {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

function dayOfWeek(date: IsoDate): number {
  return toUtc(date).getUTCDay(); // 0 = Sunday
}

export function startOfMonth(date: IsoDate): IsoDate {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: IsoDate): IsoDate {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return fromUtc(new Date(Date.UTC(y, m, 0)));
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

type DateLocale = "en" | "fr";

const formatters = new Map<string, Intl.DateTimeFormat>();

/** One formatter per language and options, reused: building them is the costly part. Civil dates read in UTC. */
function formatter(locale: DateLocale, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formatters.get(key);
  if (!f) formatters.set(key, (f = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { timeZone: "UTC", ...options })));
  return f;
}

/** "2026-10" → "October 2026". */
export function monthLabel(month: string, locale: DateLocale = "en"): string {
  return formatter(locale, { month: "long", year: "numeric" }).format(toUtc(`${month}-01`));
}

/** "2026-10" → "Oct" / "oct." (short) or "O" (narrow): a month on an axis or in a row of its year. */
export function monthName(month: string, locale: DateLocale = "en", width: "short" | "narrow" = "short"): string {
  return formatter(locale, { month: width }).format(toUtc(`${month}-01`));
}

export function formatDate(date: IsoDate, locale: DateLocale = "en"): string {
  return formatter(locale, { day: "numeric", month: "long", year: "numeric" }).format(toUtc(date));
}

export function formatDateShort(date: IsoDate, locale: DateLocale = "en"): string {
  return formatter(locale, { day: "2-digit", month: "short", year: "numeric" }).format(toUtc(date));
}

/** "05 Nov": a date within a year already on screen. */
export function formatDayMonth(date: IsoDate, locale: DateLocale = "en"): string {
  return formatter(locale, { day: "2-digit", month: "short" }).format(toUtc(date));
}

/** A moment (sent, checked, last used) as the date it was in the business time zone, like every other date on screen. */
export function formatInstantDate(at: Date, timeZone: string, locale: DateLocale = "en"): string {
  return formatDateShort(todayIn(timeZone, at), locale);
}

/** Today's civil date in an IANA time zone. */
const dayFormats = new Map<string, Intl.DateTimeFormat>();
export function todayIn(timeZone: string, now = new Date()): IsoDate {
  // One formatter per zone: this runs once per tracked session when reading periods.
  let f = dayFormats.get(timeZone);
  if (!f) dayFormats.set(timeZone, (f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })));
  const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Easter Sunday (Anonymous Gregorian algorithm). */
function easter(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** French public holidays (metropolitan France). */
export function frenchHolidays(year: number): Set<IsoDate> {
  const e = easter(year);
  const fixed = ["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"].map((md) => `${year}-${md}`);
  return new Set([...fixed, addDays(e, 1), addDays(e, 39), addDays(e, 50)]);
}

/** A working day ("jour ouvrable" in the customs sense excludes Sundays and public holidays). */
export function isWorkingDay(date: IsoDate, options: { excludeSaturday: boolean }): boolean {
  const dow = dayOfWeek(date);
  if (dow === 0) return false;
  if (options.excludeSaturday && dow === 6) return false;
  return !frenchHolidays(Number(date.slice(0, 4))).has(date);
}

/** The nth working day of a month ("2026-11", 10). */
export function nthWorkingDay(month: string, n: number, options: { excludeSaturday: boolean }): IsoDate {
  let date = `${month}-01`;
  let count = 0;
  for (;;) {
    if (isWorkingDay(date, options)) count += 1;
    if (count === n) return date;
    date = addDays(date, 1);
  }
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/** The period an invoice covers: "November 2026", a date range, else its service or issue date. */
export function periodLabel(i: { periodStart: string | null; periodEnd: string | null; issueDate: string; serviceDate?: string | null }, locale: "en" | "fr" = "en"): string {
  if (i.periodStart && i.periodEnd && i.periodStart.slice(0, 7) === i.periodEnd.slice(0, 7)) return monthLabel(i.periodStart.slice(0, 7), locale);
  if (i.periodStart && i.periodEnd) return `${formatDateShort(i.periodStart, locale)} – ${formatDateShort(i.periodEnd, locale)}`;
  return formatDateShort(i.serviceDate ?? i.issueDate, locale);
}
