/**
 * Input schemas shared by server actions (UI) and the JSON API.
 * Everything that reaches a service has gone through one of these.
 */
import { z } from "zod";
import { isIsoDate } from "@/core/dates";
import { isDecimal, normalizeDecimal } from "@/core/money";
import { TAX_REGIMES } from "@/core/tax/regimes";
import { ACTIVITY_KINDS, TAX_STATUSES } from "@/core/compliance/thresholds";
import { validateTemplate } from "@/core/invoice/numbering";
import { HOUR_ROUNDINGS, PROJECT_COLORS } from "@/core/time/entries";
import type { Translate, TranslateArgs } from "@/i18n/translate";

const trimmed = (max = 500) => z.string().trim().max(max);
const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const isoDate = z.string().trim().refine(isIsoDate, "errors-date");
const optionalDate = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isIsoDate(v), "errors-date");

export const decimalString = (opts: { min?: string; allowNegative?: boolean; maxDp?: number } = {}) =>
  z
    .string()
    .trim()
    .refine(isDecimal, "errors-number")
    .transform((v) => normalizeDecimal(v, opts.maxDp ?? 4))
    .refine((v) => opts.allowNegative || !v.startsWith("-"), "errors-negative");

const currency = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "errors-currency");
const country = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, "errors-country");
const language = z.enum(["en", "fr"]);
const email = z
  .string()
  .trim()
  .max(254)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.email().safeParse(v).success, "errors-email");

/** "acme.com" or "https://acme.com/fr" → "https://acme.com/fr": a public web address. */
const website = z
  .string()
  .trim()
  .max(300)
  .nullish()
  .transform((v, ctx) => {
    if (!v) return null;
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `https://${v}`);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
      if (!url.hostname.includes(".")) throw new Error();
      url.protocol = "https:";
      url.hash = "";
      return url.href.replace(/\/$/, "");
    } catch {
      ctx.addIssue({ code: "custom", message: "errors-website" });
      return z.NEVER;
    }
  });

export const clientInput = z.object({
  legalName: trimmed(200).min(1, "errors-required"),
  displayName: optionalText(200),
  addressLine1: trimmed(200).min(1, "errors-required"),
  addressLine2: optionalText(200),
  postalCode: trimmed(20).min(1, "errors-required"),
  city: trimmed(100).min(1, "errors-required"),
  region: optionalText(100),
  country,
  registrationNumber: optionalText(50),
  vatNumber: optionalText(20).transform((v) => (v ? v.replace(/[\s.\-]/g, "").toUpperCase() : null)),
  billingEmail: email,
  ccEmails: z
    .array(z.string().trim().max(254))
    .default([])
    .transform((list) => list.filter(Boolean))
    .refine((list) => list.every((e) => z.email().safeParse(e).success), "errors-cc"),
  currency,
  hourlyRate: decimalString().nullish().transform((v) => v ?? null),
  defaultDescription: optionalText(200),
  paymentTermsDays: z.coerce.number().int().min(0).max(365),
  language,
  taxRegime: z.enum(TAX_REGIMES),
  vatRate: decimalString({ maxDp: 2 }).default("0"),
  emailSubjectTemplate: optionalText(300),
  emailBodyTemplate: optionalText(5000),
  notes: optionalText(5000),
  website,
  /** Omitted: unchanged (new clients: off). */
  timesheetAnnex: z.boolean().optional(),
});
export type ClientInput = z.infer<typeof clientInput>;

export const lineInput = z.object({
  description: trimmed(300).min(1, "errors-describe-service"),
  workOrder: optionalText(120),
  tasks: z.string().max(10_000).default(""),
  quantity: decimalString().refine((v) => v !== "0", "errors-quantity-zero"),
  unit: z.enum(["hour", "day", "unit"]).default("hour"),
  unitPrice: decimalString(),
});

export const draftInput = z
  .object({
    clientId: z.uuid(),
    language,
    issueDate: isoDate,
    serviceDate: optionalDate,
    periodStart: optionalDate,
    periodEnd: optionalDate,
    dueDate: optionalDate,
    currency,
    reference: optionalText(120),
    taxRegime: z.enum(TAX_REGIMES),
    vatRate: decimalString({ maxDp: 2 }).default("0"),
    paymentTermsDays: z.coerce.number().int().min(0).max(365),
    paymentTerms: optionalText(1000),
    notes: optionalText(5000),
    /** Append the timesheet of the billed sessions. Omitted: the client's default. */
    includeTimesheet: z.boolean().optional(),
    lines: z.array(lineInput).max(200),
  })
  .superRefine((v, ctx) => {
    if ((v.periodStart === null) !== (v.periodEnd === null)) {
      ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "errors-period-both" });
    }
    if (v.periodStart && v.periodEnd && v.periodStart > v.periodEnd) {
      ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "errors-period-order" });
    }
    if (v.dueDate && v.dueDate < v.issueDate) {
      ctx.addIssue({ code: "custom", path: ["dueDate"], message: "errors-due-before-issue" });
    }
  });
export type DraftInputData = z.infer<typeof draftInput>;

export const businessInput = z.object({
  legalName: trimmed(200).min(1, "errors-required"),
  legalStatus: trimmed(40),
  tradeName: optionalText(200),
  activity: optionalText(200),
  addressLine1: trimmed(200).min(1, "errors-required"),
  addressLine2: optionalText(200),
  postalCode: trimmed(20).min(1, "errors-required"),
  city: trimmed(100).min(1, "errors-required"),
  country,
  siren: optionalText(20).refine((v) => v === null || /^\d{9}$/.test(v.replace(/\s/g, "")), "SIREN has 9 digits"),
  siret: optionalText(20).refine((v) => v === null || /^\d{14}$/.test(v.replace(/\s/g, "")), "SIRET has 14 digits"),
  ape: optionalText(10),
  vatNumber: optionalText(20).transform((v) => (v ? v.replace(/[\s.\-]/g, "").toUpperCase() : null)),
  vatFranchise: z.boolean(),
  taxStatus: z.enum(TAX_STATUSES).default("micro"),
  activityKind: z.enum(ACTIVITY_KINDS).default("services_bnc"),
  versementLiberatoire: z.boolean().default(false),
  activityStartDate: optionalDate,
  email,
  phone: optionalText(40),
  website: optionalText(200),
  extraLegal: optionalText(1000),
  bankBeneficiary: trimmed(200),
  bankName: trimmed(200),
  iban: trimmed(40)
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .refine((v) => v === "" || isValidIban(v), "errors-iban"),
  bic: trimmed(11)
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .refine((v) => v === "" || /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v), "errors-bic"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "errors-color"),
  showWorkOrders: z.boolean(),
});
export type BusinessInput = z.infer<typeof businessInput>;

export const seriesInput = z
  .object({
    kind: z.enum(["invoice", "credit_note"]),
    template: trimmed(64),
    resetPolicy: z.enum(["never", "yearly"]),
    nextValue: z.coerce.number().int().min(1).max(1_000_000),
    periodKey: z.string().regex(/^(all|\d{4})$/),
  })
  .superRefine((v, ctx) => {
    const error = validateTemplate(v.template, v.resetPolicy);
    if (error) ctx.addIssue({ code: "custom", path: ["template"], message: "errors-template", params: { detail: error.message } });
  });

export const paymentInput = z.object({
  receivedOn: isoDate,
  amount: decimalString({ maxDp: 2 }).refine((v) => v !== "0", "errors-amount-zero"),
  /** Euros actually credited (gross, before fees). Empty = use the ECB rate. */
  amountEur: decimalString({ maxDp: 2 }).nullish().transform((v) => v ?? null),
  feesEur: decimalString({ maxDp: 2 }).default("0"),
  method: z.enum(["bank_transfer", "card", "other"]),
  bankReference: optionalText(200),
  notes: optionalText(1000),
});
export type PaymentInputData = z.infer<typeof paymentInput>;

/** A URSSAF declaration as filed: what it included and the figures the URSSAF site showed. */
export const urssafFilingInput = z.object({
  paymentIds: z.array(z.uuid()).default([]),
  revenueEur: decimalString({ maxDp: 0 }),
  contributionsEur: decimalString({ maxDp: 2 }).nullish().transform((v) => v ?? null),
  filedAt: isoDate,
});

export function isValidIban(iban: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const chunk of digits.match(/.{1,7}/g) ?? []) remainder = Number(String(remainder) + chunk) % 97;
  return remainder === 1;
}

/** A form error: a message id (errors.ftl) and its variables, said in the reader's language. */
export interface FieldIssue {
  id: string;
  args?: TranslateArgs;
}

/**
 * Flattens zod issues to `{ field: issue }`. Our schemas give message ids; zod's own checks (types,
 * lengths, bounds) are mapped by kind.
 */
export function fieldErrors(error: z.ZodError): Record<string, FieldIssue> {
  const out: Record<string, FieldIssue> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = fieldIssue(issue);
  }
  return out;
}

function fieldIssue(issue: z.core.$ZodIssue): FieldIssue {
  if (issue.message.startsWith("errors-")) return { id: issue.message, args: (issue as { params?: TranslateArgs }).params };
  switch (issue.code) {
    case "too_small":
      return issue.origin === "string" && Number(issue.minimum) === 1 ? { id: "errors-required" } : { id: "errors-too-small", args: { min: Number(issue.minimum) } };
    case "too_big":
      return { id: issue.origin === "string" ? "errors-too-long" : "errors-too-big", args: { max: Number(issue.maximum) } };
    case "invalid_type":
      return /received (undefined|null)/.test(issue.message) ? { id: "errors-required" } : { id: "errors-invalid" };
    default:
      return { id: "errors-invalid" };
  }
}

/** Field errors in the language of `t`. */
export function sayFields(fields: Record<string, FieldIssue>, t: Translate): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).map(([field, issue]) => [field, t(issue.id, issue.args)]));
}

/* ------------------------------------------------------------ time tracking */

const instant = z.coerce.date({ error: "errors-date" });
const rate = decimalString({ maxDp: 4 });

export const projectInput = z.object({
  clientId: z.uuid(),
  name: trimmed(120).min(1, "errors-required"),
  color: z.enum(PROJECT_COLORS).default("blue"),
  billable: z.boolean().default(true),
  /** Empty: the client's rate and currency (or the contract's). */
  hourlyRate: rate.nullish().transform((v) => v ?? null),
  currency: currency.nullish().transform((v) => v ?? null),
  archived: z.boolean().default(false),
});
export type ProjectInput = z.infer<typeof projectInput>;

export const contractInput = z.object({
  clientId: z.uuid(),
  projectId: z.uuid().nullish().transform((v) => v ?? null),
  hours: decimalString({ maxDp: 2 }).refine((v) => v !== "0", "errors-amount-zero"),
  period: z.enum(["week", "month", "quarter"]).default("month"),
  startsOn: isoDate,
  hourlyRate: rate.nullish().transform((v) => v ?? null),
  currency: currency.nullish().transform((v) => v ?? null),
  overLimit: z.enum(["billable", "not_billable", "ask"]).default("ask"),
  warnAtPercent: z.coerce.number().int().min(1).max(100).default(80),
  notes: optionalText(1000),
});
export type ContractInput = z.infer<typeof contractInput>;

/** A session as a client sends it. Rate and currency are resolved by the server when omitted. */
export const timeEntryInput = z
  .object({
    projectId: z.uuid(),
    title: z.string().trim().max(300).default(""),
    startedAt: instant,
    endedAt: instant.nullish().transform((v) => v ?? null),
    billable: z.boolean().optional(),
    hourlyRate: rate.optional(),
    currency: currency.optional(),
  })
  .refine((v) => v.endedAt === null || v.endedAt > v.startedAt, { path: ["endedAt"], message: "errors-time-order" });
export type TimeEntryInput = z.infer<typeof timeEntryInput>;

export const invoiceFromTimeInput = z.object({
  clientId: z.uuid(),
  from: isoDate,
  to: isoDate,
  rounding: z.enum(HOUR_ROUNDINGS).optional(),
  /** For contracts whose over-limit rule is "ask". */
  overLimit: z.enum(["include", "exclude"]).optional(),
  issueDate: isoDate.optional(),
  includeTimesheet: z.boolean().optional(),
});
export type InvoiceFromTimeInput = z.infer<typeof invoiceFromTimeInput>;
