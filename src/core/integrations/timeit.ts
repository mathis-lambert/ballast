/**
 * Import from Timeit (https://github.com/mathis-lambert/timeit) "Tableur CSV" exports.
 *
 * Billable sessions are grouped by project; each project becomes one invoice line whose
 * Work Order is the project name and whose task list is the distinct session titles.
 * Durations use the export's "seconds in period" column, so sessions crossing the period
 * boundary are already clipped by Timeit.
 */
import { dec, sum } from "../money";

export interface TimeitSession {
  client: string;
  project: string;
  title: string;
  start: string;
  end: string;
  seconds: number;
  billable: boolean;
  currency: string;
  hourlyRate: string;
}

export interface TimeitGroup {
  client: string;
  project: string;
  hours: string; // rounded to 2 decimals
  exactHours: string;
  sessions: number;
  tasks: string[];
  currency: string;
  hourlyRate: string;
  from: string;
  to: string;
}

/** Minimal RFC 4180 parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^﻿/, "");
  for (let i = 0; i < input.length; i++) {
    const c = input[i]!;
    if (quoted) {
      if (c === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

const COLUMNS = {
  client: ["Client"],
  project: ["Projet", "Project"],
  title: ["Activité", "Activity", "Title"],
  start: ["Début ISO 8601", "Start ISO 8601"],
  end: ["Fin ISO 8601", "End ISO 8601"],
  seconds: ["Secondes dans la période", "Seconds in period"],
  billable: ["Facturable", "Billable"],
  currency: ["Devise d’origine", "Devise d'origine", "Currency"],
  rate: ["Tarif horaire", "Hourly rate"],
} as const;

/** Timeit prefixes cells starting with = + - @ with a quote to defuse spreadsheet formulas. */
function unsafe(text: string): string {
  return /^'[=+\-@\t\r]/.test(text) ? text.slice(1) : text;
}

/** A file that can't be read as a Timeit export; `id` is the message to show (errors.ftl). */
export class TimeitError extends Error {
  constructor(
    readonly id: "errors-timeit-empty" | "errors-timeit-columns",
    message: string,
  ) {
    super(message);
    this.name = "TimeitError";
  }
}

export function parseTimeitCsv(text: string): TimeitSession[] {
  const rows = parseCsv(text);
  const header = rows[0];
  if (!header) throw new TimeitError("errors-timeit-empty", "The file is empty.");
  const index = (names: readonly string[]) => header.findIndex((h) => names.includes(h.trim()));
  const idx = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, index(names)])) as Record<
    keyof typeof COLUMNS,
    number
  >;
  for (const key of ["project", "seconds", "billable"] as const) {
    if (idx[key] < 0) throw new TimeitError("errors-timeit-columns", "This doesn't look like a Timeit CSV export (missing columns).");
  }
  const get = (r: string[], k: keyof typeof COLUMNS) => (idx[k] >= 0 ? unsafe((r[idx[k]] ?? "").trim()) : "");
  return rows.slice(1).map((r) => ({
    client: get(r, "client"),
    project: get(r, "project"),
    title: get(r, "title"),
    start: get(r, "start"),
    end: get(r, "end"),
    seconds: Number.parseInt(get(r, "seconds") || "0", 10) || 0,
    billable: ["oui", "yes", "true", "1"].includes(get(r, "billable").toLowerCase()),
    currency: get(r, "currency").toUpperCase(),
    hourlyRate: get(r, "rate"),
  }));
}

export function groupTimeitSessions(sessions: TimeitSession[], options: { client?: string } = {}): TimeitGroup[] {
  const groups = new Map<string, TimeitSession[]>();
  for (const s of sessions) {
    if (!s.billable || s.seconds <= 0) continue;
    if (options.client && s.client !== options.client) continue;
    const key = `${s.client}\u0000${s.project}\u0000${s.currency}\u0000${s.hourlyRate}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.values()].map((list) => {
    const seconds = sum(list.map((s) => String(s.seconds)));
    const exact = seconds.div("3600");
    const tasks = [...new Set(list.map((s) => s.title).filter(Boolean))];
    const starts = list.map((s) => s.start).filter(Boolean).sort();
    const ends = list.map((s) => s.end).filter(Boolean).sort();
    return {
      client: list[0]!.client,
      project: list[0]!.project,
      hours: exact.round(2, 1).toFixed(2),
      exactHours: exact.toFixed(6),
      sessions: list.length,
      tasks,
      currency: list[0]!.currency,
      hourlyRate: list[0]!.hourlyRate && /^\d+([.,]\d+)?$/.test(list[0]!.hourlyRate) ? dec(list[0]!.hourlyRate).toFixed() : "",
      from: starts[0]?.slice(0, 10) ?? "",
      to: ends[ends.length - 1]?.slice(0, 10) ?? "",
    };
  });
}
