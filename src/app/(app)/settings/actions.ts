"use server";

import { CLIENT_ID } from "@/server/auth/crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { attempt } from "@/server/actions";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/auth/password";
import { createSession, currentSessionId, generateApiToken, requireUser } from "@/server/auth/session";
import { disconnectClient } from "@/server/auth/oauth";
import { db } from "@/server/db/client";
import { API_SCOPES, sessions, users } from "@/server/db/schema";
import { createApiToken, revokeAllAgentAccess, revokeApiToken, revokeOtherSessions, revokeSession } from "@/server/services/workspace/security";
import { UserError } from "@/server/errors";
import { formBool, formFile, formObject } from "@/server/form-data";
import { audit } from "@/server/services/workspace/audit";
import { getPreferences, savePreferences, saveSeries, setLogo, updateBusinessProfile } from "@/server/services/workspace/settings";
import { ALLOWED_UPLOADS, saveFile, sniffContentType } from "@/server/storage";
import { businessInput, decimalString, seriesInput } from "@/server/validation";
import { TAX_REGIMES, type LegalMention } from "@/core/tax/regimes";
import { getI18n } from "@/i18n/server";

const BUSINESS_SECTIONS = {
  profile: businessInput.pick({
    legalName: true,
    legalStatus: true,
    tradeName: true,
    activity: true,
    siren: true,
    siret: true,
    ape: true,
    vatNumber: true,
    activityStartDate: true,
    addressLine1: true,
    addressLine2: true,
    postalCode: true,
    city: true,
    country: true,
    email: true,
    phone: true,
    website: true,
    bankBeneficiary: true,
    bankName: true,
    iban: true,
    bic: true,
  }),
  tax: businessInput.pick({ taxStatus: true, activityKind: true, vatFranchise: true, versementLiberatoire: true }),
  appearance: businessInput.pick({ accentColor: true, showWorkOrders: true, extraLegal: true }),
} as const;

/** Saves one section of the business profile; fields of other sections are left untouched. */
export async function saveBusinessSectionAction(section: keyof typeof BUSINESS_SECTIONS, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const schema = BUSINESS_SECTIONS[section];
    if (!schema) throw new UserError("errors-unknown-section");
    const input = schema.parse({
      ...formObject(form),
      vatFranchise: formBool(form, "vatFranchise"),
      versementLiberatoire: formBool(form, "versementLiberatoire"),
      showWorkOrders: formBool(form, "showWorkOrders"),
    });
    await updateBusinessProfile(db(), actor, input, { create: section === "profile" });
    if ("versementLiberatoire" in input) {
      // Keep the contribution estimate in line with the option: the VL rate applies only when it's chosen.
      const prefs = await getPreferences(db());
      const rates = prefs.contributionRates.map((r) => (r.id === "vl" ? { ...r, enabled: Boolean(input.versementLiberatoire) } : r));
      if (rates.some((r, i) => r.enabled !== prefs.contributionRates[i]!.enabled)) await savePreferences(db(), actor, { contributionRates: rates });
    }
  });
}

export async function uploadLogoAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const file = await formFile(form, "logo", 2 * 1024 * 1024);
    if (!file) throw new UserError("settings-error-logo-missing");
    const type = sniffContentType(file.data);
    if (!type || !ALLOWED_UPLOADS.logo!.includes(type)) throw new UserError("settings-error-logo-type");
    if (type === "image/svg+xml" && /<script|on\w+=|javascript:/i.test(Buffer.from(file.data).toString("utf8"))) {
      throw new UserError("settings-error-logo-script");
    }
    const stored = await saveFile(db(), { kind: "logo", filename: file.name, data: file.data, contentType: type });
    await setLogo(db(), actor, stored.id);
  });
}

export async function removeLogoAction() {
  const { actor } = await requireUser();
  return attempt(() => setLogo(db(), actor, null));
}

export async function saveSeriesAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = seriesInput.parse(formObject(form));
    await saveSeries(db(), actor, input);
  });
}

export async function savePreferencesAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = z
      .object({
        timezone: z.string().trim().min(1),
        defaultLanguage: z.enum(["en", "fr"]),
        defaultPaymentTermsDays: z.coerce.number().int().min(0).max(365),
      })
      .parse(formObject(form));
    await savePreferences(db(), actor, input);
  });
}

export async function saveDeclarationsAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const { urssafFrequency } = z.object({ urssafFrequency: z.enum(["monthly", "quarterly"]) }).parse(formObject(form));
    await savePreferences(db(), actor, { urssafFrequency, desSaturdayIsWorkingDay: formBool(form, "desSaturdayIsWorkingDay") });
  });
}

export async function saveContributionRatesAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const prefs = await getPreferences(db());
    const rates = prefs.contributionRates.map((r) => ({
      ...r,
      rate: decimalString({ maxDp: 3 }).parse(String(form.get(`rate.${r.id}`) ?? r.rate)),
      enabled: formBool(form, `enabled.${r.id}`),
    }));
    await savePreferences(db(), actor, { contributionRates: rates });
  });
}

export async function saveMentionsAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const prefs = await getPreferences(db());
    const mentions: LegalMention[] = prefs.legalMentions.map((m) => ({
      ...m,
      enabled: formBool(form, `enabled.${m.id}`),
      text: {
        en: z.string().trim().min(1).max(600).parse(String(form.get(`en.${m.id}`) ?? m.text.en)),
        fr: z.string().trim().min(1).max(600).parse(String(form.get(`fr.${m.id}`) ?? m.text.fr)),
      },
      regimes: TAX_REGIMES.filter((r) => formBool(form, `regime.${m.id}.${r}`)),
    }));
    await savePreferences(db(), actor, { legalMentions: mentions });
  });
}

export async function saveEmailTemplateAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = z
      .object({ emailSubjectTemplate: z.string().trim().min(1).max(300), emailBodyTemplate: z.string().trim().min(1).max(5000) })
      .parse(formObject(form));
    await savePreferences(db(), actor, input);
  });
}

export async function createTokenAction(form: FormData) {
  const { actor } = await requireUser();
  const { t } = await getI18n();
  return attempt(async () => {
    const name = z.string().trim().min(1, t("settings-error-token-name")).max(60).parse(form.get("name"));
    const scopes = API_SCOPES.filter((s) => formBool(form, `scope.${s}`));
    if (scopes.length === 0) throw new UserError("settings-error-token-scopes");
    const { token, prefix, hash } = generateApiToken();
    await createApiToken(db(), actor, { name, prefix, tokenHash: hash, scopes });
    return { token };
  });
}

export async function revokeTokenAction(id: string) {
  const { actor } = await requireUser();
  return attempt(async () => {
    await revokeApiToken(db(), actor, z.uuid().parse(id));
  });
}

export async function changePasswordAction(form: FormData) {
  const user = await requireUser();
  return attempt(async () => {
    const current = String(form.get("current") ?? "");
    const next = String(form.get("next") ?? "");
    const [row] = await db().select().from(users).where(eq(users.id, user.id));
    if (!row || !(await verifyPassword(current, row.passwordHash))) {
      throw new UserError("settings-error-password-incorrect", { fields: { current: "settings-error-password-incorrect-field" } });
    }
    const problem = passwordProblem(next);
    if (problem) throw new UserError(problem, { fields: { next: problem } });
    await db().update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
    // Sign out other devices.
    await db().delete(sessions).where(eq(sessions.userId, user.id));
    if (formBool(form, "revokeAgents")) await revokeAllAgentAccess(db(), user.actor);
    await createSession(user.id);
    await audit(db(), user.actor, "change_password", "user", user.id);
  });
}

export async function disconnectAppAction(clientId: string) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const id = z.string().regex(CLIENT_ID).parse(clientId);
    await disconnectClient(id);
    await audit(db(), actor, "oauth_disconnect", "oauth_client", id);
  });
}

export async function revokeSessionAction(sessionId: string) {
  const user = await requireUser();
  return attempt(async () => {
    await revokeSession(db(), user.actor, user.id, z.string().regex(/^[a-f0-9]{64}$/).parse(sessionId));
  });
}

export async function revokeOtherSessionsAction() {
  const user = await requireUser();
  return attempt(async () => {
    await revokeOtherSessions(db(), user.actor, user.id, await currentSessionId());
  });
}
