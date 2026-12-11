"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { dec } from "@/core/money";
import { UserError } from "@/server/errors";
import { formBool, formFile, formList, formObject } from "@/server/form-data";
import { createClient, getClient, setClientArchived, updateClient, type Client } from "@/server/services/clients/clients";
import { logoFromWebsite, removeClientLogo, uploadClientLogo } from "@/server/services/clients/logo";
import { getBusinessProfile } from "@/server/services/workspace/settings";
import { checkVatNumber } from "@/server/services/clients/vies";
import { clientInput } from "@/server/validation";

/**
 * The client a form describes. The client's tabs each edit part of it: fields a form doesn't send
 * keep their current value.
 */
function parse(form: FormData, current?: Client) {
  const raw = formObject(form);
  const base: Record<string, unknown> = current
    ? { ...current, hourlyRate: current.hourlyRate && dec(current.hourlyRate).toFixed(), vatRate: dec(current.vatRate).toFixed() }
    : {};
  return clientInput.parse({
    ...base,
    ...raw,
    ccEmails: form.has("ccEmails") ? formList(form, "ccEmails") : base.ccEmails,
    hourlyRate: "hourlyRate" in raw ? raw.hourlyRate || null : base.hourlyRate,
    // Only forms that show the checkbox set it (an unticked box sends nothing).
    timesheetAnnex: form.has("timesheetAnnexField") ? formBool(form, "timesheetAnnex") : undefined,
  });
}

export async function createClientAction(form: FormData) {
  const { actor } = await requireUser();
  const result = await attempt(async () => {
    const client = await createClient(db(), actor, parse(form));
    if (client.website) await logoFromWebsite(db(), client.id);
    return client.id;
  });
  // Next: the client's projects, where time gets tracked.
  if (result.ok) redirect(`/clients/${result.data}?tab=projects`);
  return result;
}

export async function updateClientAction(id: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const current = await getClient(db(), z.uuid().parse(id));
    const client = await updateClient(db(), actor, id, parse(form, current));
    if (client.website !== current.website) await logoFromWebsite(db(), id);
  });
}

export async function uploadClientLogoAction(id: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const file = await formFile(form, "logo", 2 * 1024 * 1024);
    if (!file) throw new UserError("settings-error-logo-missing");
    await uploadClientLogo(db(), actor, z.uuid().parse(id), file);
  });
}

export async function removeClientLogoAction(id: string) {
  const { actor } = await requireUser();
  return attempt(() => removeClientLogo(db(), actor, z.uuid().parse(id)));
}

export async function archiveClientAction(id: string, archived: boolean) {
  const { actor } = await requireUser();
  return attempt(() => setClientArchived(db(), actor, z.uuid().parse(id), archived));
}

export async function checkVatAction(clientId: string, vatNumber: string) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const profile = await getBusinessProfile(db());
    const row = await checkVatNumber(db(), actor, { vatNumber, clientId: z.uuid().parse(clientId), requester: profile?.vatNumber });
    return { status: row.status, name: row.name, message: row.message };
  });
}
