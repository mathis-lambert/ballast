import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";
import type { BusinessProfileInput } from "@/core/document/build";
import type { LegalMention } from "@/core/tax/regimes";
import type { ContributionRate } from "@/core/compliance/urssaf";
import type { DbOrTx } from "../../db/client";
import { businessProfile, documentSeries, invoices, preferences, seriesCounters } from "../../db/schema";
import { UserError } from "../../errors";
import type { BusinessInput } from "../../validation";
import { audit, type Actor } from "./audit";

export type BusinessProfile = typeof businessProfile.$inferSelect;
export type Preferences = typeof preferences.$inferSelect;

/** Read once per server render (React `cache`); outside a render it is a plain query. */
export const getBusinessProfile = cache(async (db: DbOrTx): Promise<BusinessProfile | null> => {
  const [row] = await db.select().from(businessProfile).where(eq(businessProfile.id, 1));
  return row ?? null;
});

export async function requireBusinessProfile(db: DbOrTx): Promise<BusinessProfile> {
  const profile = await getBusinessProfile(db);
  if (!profile) throw new UserError("errors-business-incomplete");
  return profile;
}

export function toBusinessInput(p: BusinessProfile): BusinessProfileInput {
  return {
    legalName: p.legalName,
    legalStatus: p.legalStatus,
    tradeName: p.tradeName,
    addressLine1: p.addressLine1,
    addressLine2: p.addressLine2,
    postalCode: p.postalCode,
    city: p.city,
    country: p.country,
    siren: p.siren,
    siret: p.siret,
    ape: p.ape,
    vatNumber: p.vatNumber,
    email: p.email,
    phone: p.phone,
    website: p.website,
    extraLegal: p.extraLegal,
    bankBeneficiary: p.bankBeneficiary,
    bankName: p.bankName,
    iban: p.iban,
    bic: p.bic,
    accentColor: p.accentColor,
    showWorkOrders: p.showWorkOrders,
  };
}

export async function saveBusinessProfile(db: DbOrTx, actor: Actor, input: BusinessInput): Promise<void> {
  const values = {
    ...input,
    siren: input.siren?.replace(/\s/g, "") ?? null,
    siret: input.siret?.replace(/\s/g, "") ?? null,
  };
  await db
    .insert(businessProfile)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: businessProfile.id, set: values });
  await audit(db, actor, "update", "business_profile", "1");
}

/**
 * Updates part of the business profile (one settings section). Creating the profile needs the
 * identity section first: it holds the required fields.
 */
export async function updateBusinessProfile(db: DbOrTx, actor: Actor, input: Partial<BusinessInput>, options: { create?: boolean } = {}): Promise<void> {
  const values = {
    ...input,
    ...("siren" in input && { siren: input.siren?.replace(/\s/g, "") ?? null }),
    ...("siret" in input && { siret: input.siret?.replace(/\s/g, "") ?? null }),
  };
  const existing = await getBusinessProfile(db);
  if (existing) await db.update(businessProfile).set(values).where(eq(businessProfile.id, 1));
  else if (options.create) await db.insert(businessProfile).values({ id: 1, ...(values as BusinessInput) });
  else throw new UserError("errors-business-save-first");
  await audit(db, actor, "update", "business_profile", "1", { fields: Object.keys(input) });
}

export async function setLogo(db: DbOrTx, actor: Actor, fileId: string | null): Promise<void> {
  await db.update(businessProfile).set({ logoFileId: fileId }).where(eq(businessProfile.id, 1));
  await audit(db, actor, fileId ? "set_logo" : "remove_logo", "business_profile", "1");
}

/** Read once per server render (React `cache`): most services need it, often several times per page. */
export const getPreferences = cache(async (db: DbOrTx): Promise<Preferences> => {
  const [row] = await db.select().from(preferences).where(eq(preferences.id, 1));
  if (!row) throw new Error("Preferences missing: the bootstrap did not run");
  return row;
});

export async function savePreferences(
  db: DbOrTx,
  actor: Actor,
  input: Partial<{
    timezone: string;
    defaultLanguage: "en" | "fr";
    defaultPaymentTermsDays: number;
    legalMentions: LegalMention[];
    contributionRates: ContributionRate[];
    urssafFrequency: "monthly" | "quarterly";
    desSaturdayIsWorkingDay: boolean;
    emailSubjectTemplate: string;
    emailBodyTemplate: string;
  }>,
): Promise<void> {
  if (input.timezone) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: input.timezone });
    } catch {
      throw new UserError("errors-timezone", { fields: { timezone: "errors-timezone-field" } });
    }
  }
  await db.update(preferences).set(input).where(eq(preferences.id, 1));
  await audit(db, actor, "update", "preferences", "1", { fields: Object.keys(input) });
}

export async function listSeries(db: DbOrTx) {
  // Invoices first: the series people look for.
  const series = await db.select().from(documentSeries).orderBy(desc(documentSeries.kind));
  const counters = await db.select().from(seriesCounters);
  return series.map((s) => ({ ...s, counters: counters.filter((c) => c.seriesId === s.id) }));
}

/**
 * Changes a series template and/or sets the next number of a period (e.g. to continue after the
 * last invoice issued with another tool). Refuses values that would reuse an issued number.
 */
export async function saveSeries(
  db: DbOrTx,
  actor: Actor,
  input: { kind: "invoice" | "credit_note"; template: string; resetPolicy: "never" | "yearly"; nextValue: number; periodKey: string },
): Promise<void> {
  const [series] = await db.select().from(documentSeries).where(eq(documentSeries.kind, input.kind));
  if (!series) throw new UserError("errors-series-unknown");

  // Highest sequence already used in the target period (issued or imported documents).
  const used = await db
    .select({ seq: invoices.sequence, issueDate: invoices.issueDate })
    .from(invoices)
    .where(and(eq(invoices.seriesId, series.id), eq(invoices.state, "issued")));
  const maxInPeriod = used
    .filter((r) => r.seq !== null && (input.periodKey === "all" || r.issueDate.startsWith(input.periodKey)))
    .reduce((m, r) => Math.max(m, r.seq ?? 0), 0);
  if (input.nextValue <= maxInPeriod) {
    throw new UserError("errors-series-number-used", { args: { max: maxInPeriod, next: maxInPeriod + 1 }, fields: { nextValue: "errors-series-number-field" } });
  }

  await db
    .update(documentSeries)
    .set({ template: input.template, resetPolicy: input.resetPolicy })
    .where(eq(documentSeries.id, series.id));
  await db
    .insert(seriesCounters)
    .values({ seriesId: series.id, periodKey: input.periodKey, nextValue: input.nextValue })
    .onConflictDoUpdate({
      target: [seriesCounters.seriesId, seriesCounters.periodKey],
      set: { nextValue: input.nextValue },
    });
  await audit(db, actor, "update", "document_series", series.id, input);
}
