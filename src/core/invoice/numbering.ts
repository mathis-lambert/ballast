/**
 * Document number templates.
 *
 * Tokens:
 *   {YYYY} four-digit year of the issue date
 *   {YY}   two-digit year
 *   {MM}   two-digit month
 *   {SEQ}  sequence value, or {SEQ:n} zero-padded to n digits
 *
 * Example: "INV-{YYYY}-{SEQ:3}" → "INV-2026-001".
 *
 * French law requires a unique, chronological and continuous sequence. Series may restart
 * each year as long as the year is part of the number (so numbers never repeat).
 */

export type ResetPolicy = "never" | "yearly";

const TOKEN = /\{(YYYY|YY|MM|SEQ(?::(\d{1,2}))?)\}/g;

export interface TemplateError {
  message: string;
}

export function validateTemplate(template: string, reset: ResetPolicy): TemplateError | null {
  if (template.length === 0 || template.length > 64) return { message: "Use 1 to 64 characters." };
  const seqCount = [...template.matchAll(/\{SEQ(?::\d{1,2})?\}/g)].length;
  if (seqCount !== 1) return { message: "The template must contain exactly one {SEQ} or {SEQ:n} token." };
  const stripped = template.replace(TOKEN, "");
  if (/[{}]/.test(stripped)) return { message: "Unknown token. Use {YYYY}, {YY}, {MM}, {SEQ} or {SEQ:n}." };
  if (!/^[A-Za-z0-9\-_/.# ]*$/.test(stripped)) {
    return { message: "Only letters, digits, spaces and - _ / . # are allowed around tokens." };
  }
  if (reset === "yearly" && !/\{(YYYY|YY)\}/.test(template)) {
    return { message: "A yearly reset needs {YYYY} or {YY} in the number, otherwise numbers would repeat." };
  }
  return null;
}

export function periodKey(reset: ResetPolicy, issueDate: string): string {
  return reset === "yearly" ? issueDate.slice(0, 4) : "all";
}

export function formatNumber(template: string, seq: number, issueDate: string): string {
  if (!Number.isSafeInteger(seq) || seq < 1) throw new RangeError("Sequence must be a positive integer");
  const [yyyy, mm] = issueDate.split("-");
  if (!yyyy || !mm) throw new RangeError(`Invalid issue date: ${issueDate}`);
  return template.replace(TOKEN, (_m, token: string, pad?: string) => {
    if (token === "YYYY") return yyyy;
    if (token === "YY") return yyyy.slice(2);
    if (token === "MM") return mm;
    return pad ? String(seq).padStart(Number(pad), "0") : String(seq);
  });
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parses a number back into its sequence value for a template, used when recording an
 * invoice issued elsewhere (e.g. the last invoice made with another tool) to continue the same series.
 */
export function parseNumber(template: string, number: string): { seq: number; year?: string } | null {
  let pattern = "";
  let last = 0;
  const groups: string[] = [];
  for (const match of template.matchAll(TOKEN)) {
    pattern += escapeRegex(template.slice(last, match.index));
    const token = match[1]!;
    if (token === "YYYY") {
      pattern += "(\\d{4})";
      groups.push("YYYY");
    } else if (token === "YY") {
      pattern += "(\\d{2})";
      groups.push("YY");
    } else if (token === "MM") {
      pattern += "(\\d{2})";
      groups.push("MM");
    } else {
      pattern += "(\\d+)";
      groups.push("SEQ");
    }
    last = match.index! + match[0].length;
  }
  pattern += escapeRegex(template.slice(last));
  const m = new RegExp(`^${pattern}$`).exec(number);
  if (!m) return null;
  const result: { seq: number; year?: string } = { seq: 0 };
  groups.forEach((g, i) => {
    const v = m[i + 1]!;
    if (g === "SEQ") result.seq = Number.parseInt(v, 10);
    if (g === "YYYY") result.year = v;
    if (g === "YY") result.year = `20${v}`;
  });
  return result.seq > 0 ? result : null;
}
