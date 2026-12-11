/**
 * Database schema (PostgreSQL, Drizzle).
 *
 * Money is `numeric` (exact) and surfaces as strings. Dates that are civil dates use `date`
 * (strings in TS); instants use `timestamptz`.
 *
 * Integrity rules that must hold even if application code is wrong live in the database:
 * see drizzle/0001_integrity.sql (immutability triggers, append-only audit log).
 */
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { InvoiceDocument } from "@/core/document/types";
import type { LegalMention, TaxRegime, Language } from "@/core/tax/regimes";
import type { ContributionRate } from "@/core/compliance/urssaf";
import type { ActivityKind, TaxStatus } from "@/core/compliance/thresholds";
import type { DesSummary } from "@/core/compliance/des";

const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ auth */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the random token held in the cookie; the raw token is never stored. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const API_SCOPES = ["read", "write", "issue"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const apiTokens = pgTable("api_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** First characters, shown in the UI to recognise a token. */
  prefix: text("prefix").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  scopes: text("scopes").array().$type<ApiScope[]>().notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/* -------------------------------------------------------------- settings */

/** The business issuing invoices. One row (id = 1): an instance serves one business. */
export const businessProfile = pgTable(
  "business_profile",
  {
    id: integer("id").primaryKey().default(1),
    legalName: text("legal_name").notNull(),
    legalStatus: text("legal_status").notNull().default("EI"),
    tradeName: text("trade_name"),
    activity: text("activity"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    postalCode: text("postal_code").notNull(),
    city: text("city").notNull(),
    country: text("country").notNull().default("FR"),
    siren: text("siren"),
    siret: text("siret"),
    ape: text("ape"),
    vatNumber: text("vat_number"),
    vatFranchise: boolean("vat_franchise").notNull().default(true),
    /** Tax status: drives which legal thresholds are tracked (core/compliance/thresholds.ts). */
    taxStatus: text("tax_status").$type<TaxStatus>().notNull().default("micro"),
    activityKind: text("activity_kind").$type<ActivityKind>().notNull().default("services_bnc"),
    versementLiberatoire: boolean("versement_liberatoire").notNull().default(false),
    activityStartDate: date("activity_start_date"),
    email: text("email"),
    phone: text("phone"),
    website: text("website"),
    extraLegal: text("extra_legal"),
    bankBeneficiary: text("bank_beneficiary").notNull().default(""),
    bankName: text("bank_name").notNull().default(""),
    iban: text("iban").notNull().default(""),
    bic: text("bic").notNull().default(""),
    logoFileId: uuid("logo_file_id").references(() => files.id),
    accentColor: text("accent_color").notNull().default("#111111"),
    showWorkOrders: boolean("show_work_orders").notNull().default(true),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("business_profile_singleton", sql`${t.id} = 1`),
    check("business_profile_tax_status", sql`${t.taxStatus} in ('micro', 'real')`),
    check("business_profile_activity_kind", sql`${t.activityKind} in ('services_bnc', 'services_bic', 'sales')`),
  ],
);

/** Instance preferences and configurable compliance parameters. One row (id = 1). */
export const preferences = pgTable(
  "preferences",
  {
    id: integer("id").primaryKey().default(1),
    timezone: text("timezone").notNull().default("Europe/Paris"),
    baseCurrency: text("base_currency").notNull().default("EUR"),
    defaultLanguage: text("default_language").$type<Language>().notNull().default("en"),
    defaultPaymentTermsDays: integer("default_payment_terms_days").notNull().default(30),
    legalMentions: jsonb("legal_mentions").$type<LegalMention[]>().notNull(),
    contributionRates: jsonb("contribution_rates").$type<ContributionRate[]>().notNull(),
    urssafFrequency: text("urssaf_frequency").$type<"monthly" | "quarterly">().notNull().default("monthly"),
    /** Count Saturdays as working days for the DES deadline (stricter reading of "jour ouvrable"). */
    desSaturdayIsWorkingDay: boolean("des_saturday_is_working_day").notNull().default(true),
    emailSubjectTemplate: text("email_subject_template").notNull(),
    emailBodyTemplate: text("email_body_template").notNull(),
    /** How tracked hours become invoice quantities: exact, to the hundredth, or to the quarter hour. */
    timeRounding: text("time_rounding").$type<"exact" | "hundredth" | "quarter">().notNull().default("hundredth"),
    updatedAt: updatedAt(),
  },
  (t) => [check("preferences_singleton", sql`${t.id} = 1`)],
);

/* --------------------------------------------------------------- clients */

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legalName: text("legal_name").notNull(),
    displayName: text("display_name"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    postalCode: text("postal_code").notNull(),
    city: text("city").notNull(),
    region: text("region"),
    country: text("country").notNull(),
    registrationNumber: text("registration_number"),
    vatNumber: text("vat_number"),
    billingEmail: text("billing_email"),
    ccEmails: text("cc_emails").array().notNull().default(sql`'{}'::text[]`),
    currency: text("currency").notNull().default("EUR"),
    hourlyRate: numeric("hourly_rate", { precision: 18, scale: 4 }),
    defaultDescription: text("default_description"),
    paymentTermsDays: integer("payment_terms_days").notNull().default(30),
    language: text("language").$type<Language>().notNull().default("en"),
    taxRegime: text("tax_regime").$type<TaxRegime>().notNull(),
    vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).notNull().default("0"),
    emailSubjectTemplate: text("email_subject_template"),
    emailBodyTemplate: text("email_body_template"),
    notes: text("notes"),
    /** The client's site (https://…), where its logo is looked up when none is uploaded. */
    website: text("website"),
    /** Shown beside the client's name: uploaded, or the site's icon. */
    logoFileId: uuid("logo_file_id").references(() => files.id),
    logoSource: text("logo_source").$type<"upload" | "website">(),
    /** Default for new invoices: append the timesheet of the billed sessions. */
    timesheetAnnex: boolean("timesheet_annex").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("clients_name_idx").on(t.legalName),
    check("clients_logo_source", sql`(${t.logoFileId} is null and ${t.logoSource} is null) or ${t.logoSource} in ('upload', 'website')`),
  ],
);

/* ----------------------------------------------------------- time tracking */

/**
 * Orders every change to projects and time entries, for the sync feed (`/api/v1/time/changes`):
 * a client asks for what changed after the last sequence it saw. Set by triggers on insert and update.
 */
export const timeChangeSeq = pgSequence("time_change_seq");

import type { ProjectColor } from "../../core/time/entries";
export { PROJECT_COLORS, type ProjectColor } from "../../core/time/entries";

/** What work is tracked against, and the work order an invoice line carries. */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    name: text("name").notNull(),
    color: text("color").$type<ProjectColor>().notNull().default("blue"),
    billable: boolean("billable").notNull().default(true),
    /** Null: the client's rate and currency apply (or the contract's, when one fixes them). */
    hourlyRate: numeric("hourly_rate", { precision: 18, scale: 4 }),
    currency: text("currency"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    seq: bigint("seq", { mode: "number" }).notNull().default(sql`nextval('time_change_seq')`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("projects_client_idx").on(t.clientId),
    index("projects_seq_idx").on(t.seq),
    uniqueIndex("projects_client_name_unique").on(t.clientId, t.name),
  ],
);

export const CONTRACT_PERIODS = ["week", "month", "quarter"] as const;
export type ContractPeriod = (typeof CONTRACT_PERIODS)[number];
export const OVER_LIMIT_RULES = ["billable", "not_billable", "ask"] as const;
export type OverLimitRule = (typeof OVER_LIMIT_RULES)[number];

/**
 * Agreed volume with a client (or one of its projects): e.g. 40 hours a month. A change of
 * terms is a new row from a date; the previous one ends the day before. History is never edited.
 */
export const contracts = pgTable(
  "contracts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    /** Null: every project of the client counts towards the volume. */
    projectId: uuid("project_id").references(() => projects.id),
    hours: numeric("hours", { precision: 10, scale: 2 }).notNull(),
    period: text("period").$type<ContractPeriod>().notNull().default("month"),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    /** Null: the project's or client's rate applies. */
    hourlyRate: numeric("hourly_rate", { precision: 18, scale: 4 }),
    currency: text("currency"),
    overLimit: text("over_limit").$type<OverLimitRule>().notNull().default("ask"),
    /** Share of the volume at which a warning shows, in percent. */
    warnAtPercent: integer("warn_at_percent").notNull().default(80),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("contracts_client_idx").on(t.clientId, t.startsOn),
    check("contracts_hours_positive", sql`${t.hours} > 0`),
    check("contracts_dates", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`),
    check("contracts_warn_range", sql`${t.warnAtPercent} BETWEEN 1 AND 100`),
  ],
);

/* -------------------------------------------------------------- numbering */

export const documentSeries = pgTable("document_series", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").$type<"invoice" | "credit_note">().notNull().unique(),
  template: text("template").notNull(),
  resetPolicy: text("reset_policy").$type<"never" | "yearly">().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Next value per series and period ("all" or a year). Row-locked during issuance. */
export const seriesCounters = pgTable(
  "series_counters",
  {
    seriesId: uuid("series_id")
      .notNull()
      .references(() => documentSeries.id),
    periodKey: text("period_key").notNull(),
    nextValue: integer("next_value").notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.seriesId, t.periodKey] }), check("series_counters_positive", sql`${t.nextValue} > 0`)],
);

/* --------------------------------------------------------------- invoices */

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").$type<"invoice" | "credit_note">().notNull().default("invoice"),
    state: text("state").$type<"draft" | "issued">().notNull().default("draft"),
    /** Assigned only at issuance. */
    number: text("number"),
    sequence: integer("sequence"),
    seriesId: uuid("series_id").references(() => documentSeries.id),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    creditedInvoiceId: uuid("credited_invoice_id").references((): AnyPgColumn => invoices.id),
    language: text("language").$type<Language>().notNull(),
    issueDate: date("issue_date").notNull(),
    serviceDate: date("service_date"),
    periodStart: date("period_start"),
    periodEnd: date("period_end"),
    dueDate: date("due_date"),
    currency: text("currency").notNull(),
    reference: text("reference"),
    taxRegime: text("tax_regime").$type<TaxRegime>().notNull(),
    vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).notNull().default("0"),
    paymentTermsDays: integer("payment_terms_days").notNull(),
    paymentTerms: text("payment_terms"),
    notes: text("notes"),
    subtotal: money("subtotal").notNull().default("0"),
    vatAmount: money("vat_amount").notNull().default("0"),
    total: money("total").notNull().default("0"),
    /** Frozen render data. Set once at issuance, never modified (enforced by trigger). */
    snapshot: jsonb("snapshot").$type<InvoiceDocument>(),
    pdfFileId: uuid("pdf_file_id").references(() => files.id),
    /** "app" = issued here; "imported" = recorded from another tool to keep the sequence. */
    source: text("source").$type<"app" | "imported">().notNull().default("app"),
    /** Append the timesheet of the billed sessions (frozen with the document at issuance). */
    includeTimesheet: boolean("include_timesheet").notNull().default(false),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("invoices_number_unique").on(t.number),
    uniqueIndex("invoices_series_sequence_unique").on(t.seriesId, t.sequence),
    index("invoices_client_idx").on(t.clientId),
    index("invoices_issue_date_idx").on(t.issueDate),
    check(
      "invoices_state_consistency",
      sql`(${t.state} = 'draft' AND ${t.number} IS NULL AND ${t.snapshot} IS NULL)
       OR (${t.state} = 'issued' AND ${t.number} IS NOT NULL AND ${t.snapshot} IS NOT NULL AND ${t.issuedAt} IS NOT NULL)`,
    ),
    check(
      "invoices_credit_link",
      sql`(${t.kind} = 'invoice' AND ${t.creditedInvoiceId} IS NULL) OR (${t.kind} = 'credit_note' AND ${t.creditedInvoiceId} IS NOT NULL)`,
    ),
  ],
);

export const invoiceLines = pgTable(
  "invoice_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    description: text("description").notNull(),
    workOrder: text("work_order"),
    tasks: text("tasks").notNull().default(""),
    quantity: numeric("quantity", { precision: 14, scale: 4 }).notNull(),
    unit: text("unit").$type<"hour" | "day" | "unit">().notNull().default("hour"),
    unitPrice: numeric("unit_price", { precision: 18, scale: 4 }).notNull(),
    amount: money("amount").notNull(),
  },
  (t) => [index("invoice_lines_invoice_idx").on(t.invoiceId, t.position)],
);

/**
 * A session of work. Its rate and currency are those in force when it was recorded: changing a
 * project or contract never rewrites history. Once billed by an issued invoice it is frozen
 * (drizzle/0004_time_integrity.sql). Ids may come from the client (offline creation); deletion is a
 * tombstone so every device learns about it through the change feed.
 */
export const timeEntries = pgTable(
  "time_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id),
    title: text("title").notNull().default(""),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    /** Null while the timer runs. */
    endedAt: timestamp("ended_at", { withTimezone: true }),
    billable: boolean("billable").notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 18, scale: 4 }).notNull(),
    currency: text("currency").notNull(),
    /** The invoice that bills it: a draft reserves it, an issued invoice freezes it. */
    invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    /** Incremented on every change; writes may require the version they were based on. */
    version: integer("version").notNull().default(1),
    seq: bigint("seq", { mode: "number" }).notNull().default(sql`nextval('time_change_seq')`),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("time_entries_project_idx").on(t.projectId, t.startedAt),
    index("time_entries_started_idx").on(t.startedAt),
    index("time_entries_invoice_idx").on(t.invoiceId),
    index("time_entries_seq_idx").on(t.seq),
    check("time_entries_order", sql`${t.endedAt} IS NULL OR ${t.endedAt} > ${t.startedAt}`),
    check("time_entries_rate", sql`${t.hourlyRate} >= 0`),
  ],
);

/* --------------------------------------------------------------- payments */

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id),
    receivedOn: date("received_on").notNull(),
    /** Gross amount paid by the customer, in the invoice currency. */
    amount: money("amount").notNull(),
    currency: text("currency").notNull(),
    /** Gross counter-value in euros: the revenue declared to URSSAF. */
    amountEur: money("amount_eur").notNull(),
    /** How amountEur was obtained: the bank statement or an ECB rate. */
    eurSource: text("eur_source").$type<"bank" | "ecb" | "same_currency">().notNull(),
    ecbRate: numeric("ecb_rate", { precision: 18, scale: 6 }),
    ecbRateDate: date("ecb_rate_date"),
    /** Fees charged by banks/processors, tracked separately and never deducted from revenue. */
    feesEur: money("fees_eur").notNull().default("0"),
    method: text("method").$type<"bank_transfer" | "card" | "other">().notNull().default("bank_transfer"),
    bankReference: text("bank_reference"),
    notes: text("notes"),
    /**
     * The URSSAF declaration that included this receipt, once filed. Usually the period it was
     * received in, but a receipt can be declared with the period before (money credited on the 1st,
     * declared with the month just closed): it then no longer counts in its own period.
     */
    urssafPeriod: text("urssaf_period").references(() => urssafDeclarations.period),
    createdAt: createdAt(),
  },
  (t) => [
    index("payments_invoice_idx").on(t.invoiceId),
    index("payments_received_idx").on(t.receivedOn),
    index("payments_urssaf_period_idx").on(t.urssafPeriod),
    check("payments_positive", sql`${t.amount} > 0 AND ${t.amountEur} >= 0 AND ${t.feesEur} >= 0`),
  ],
);

/* ------------------------------------------------------------------ files */

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").$type<"invoice_pdf" | "original_pdf" | "receipt" | "logo" | "client_logo" | "attachment">().notNull(),
  storageKey: text("storage_key").notNull().unique(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  sha256: text("sha256").notNull(),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------ compliance */

export const fxRates = pgTable(
  "fx_rates",
  {
    currency: text("currency").notNull(),
    rateDate: date("rate_date").notNull(),
    /** Units of `currency` per 1 EUR (ECB convention). */
    rate: numeric("rate", { precision: 18, scale: 6 }).notNull(),
    source: text("source").notNull().default("ECB"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.currency, t.rateDate] })],
);

export const vatChecks = pgTable(
  "vat_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    vatNumber: text("vat_number").notNull(),
    status: text("status").$type<"valid" | "invalid" | "unavailable" | "error">().notNull(),
    name: text("name"),
    address: text("address"),
    requestIdentifier: text("request_identifier"),
    message: text("message"),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("vat_checks_number_idx").on(t.vatNumber, t.checkedAt)],
);

export const desDeclarations = pgTable("des_declarations", {
  period: text("period").primaryKey(), // YYYY-MM
  status: text("status").$type<"prepared" | "filed">().notNull().default("prepared"),
  /** Exact figures as declared, including rates used, frozen when marked as filed. */
  summary: jsonb("summary").$type<DesSummary>().notNull(),
  deadline: date("deadline").notNull(),
  filedAt: date("filed_at"),
  receiptFileId: uuid("receipt_file_id").references(() => files.id),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const urssafDeclarations = pgTable("urssaf_declarations", {
  period: text("period").primaryKey(), // YYYY-MM or YYYY-Qn
  /** Revenue as declared on the URSSAF site (whole euros); the receipts it covers point here. */
  revenueEur: money("revenue_eur").notNull(),
  /** Contributions as the URSSAF site computed them. */
  contributionsEur: money("contributions_eur"),
  filedAt: date("filed_at"),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ audit */

/** Append-only history of significant actions (enforced by trigger). */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    data: jsonb("data").$type<Record<string, unknown>>(),
  },
  (t) => [index("audit_entity_idx").on(t.entity, t.entityId), index("audit_at_idx").on(t.at)],
);

/* ------------------------------------------------------------------ OAuth */

/** Clients registered through OAuth dynamic client registration (RFC 7591). Public clients, PKCE only. */
export const oauthClients = pgTable("oauth_clients", {
  id: text("id").primaryKey(), // client_id
  name: text("name").notNull(),
  redirectUris: text("redirect_uris").array().notNull(),
  uri: text("uri"),
  createdAt: createdAt(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
});

/** Single-use authorization codes (stored hashed, 60-second lifetime). */
export const oauthCodes = pgTable("oauth_codes", {
  codeHash: text("code_hash").primaryKey(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClients.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  scopes: text("scopes").array().$type<ApiScope[]>().notNull(),
  resource: text("resource").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  /** Token family minted from this code: revoked if the code is ever replayed. */
  familyId: uuid("family_id"),
  createdAt: createdAt(),
});

/**
 * Access and refresh tokens (stored hashed). Refresh tokens rotate; `familyId` ties a chain
 * together so reusing an old refresh token revokes the whole family (theft detection).
 */
export const oauthTokens = pgTable(
  "oauth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").$type<"access" | "refresh">().notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    familyId: uuid("family_id").notNull(),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClients.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scopes: text("scopes").array().$type<ApiScope[]>().notNull(),
    resource: text("resource").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("oauth_tokens_family_idx").on(t.familyId), index("oauth_tokens_client_idx").on(t.clientId)],
);

/** Instance-level secrets generated on first start (e.g. the key signing assistant approvals). */
export const instanceSecrets = pgTable("instance_secrets", {
  name: text("name").primaryKey(),
  value: text("value").notNull(),
  createdAt: createdAt(),
});
