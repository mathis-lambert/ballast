"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { formList, formObject } from "@/server/form-data";
import { createClient, setClientArchived, updateClient } from "@/server/services/clients/clients";
import { getBusinessProfile } from "@/server/services/workspace/settings";
import { checkVatNumber } from "@/server/services/clients/vies";
import { clientInput } from "@/server/validation";

function parse(form: FormData) {
  const raw = formObject(form);
  return clientInput.parse({ ...raw, ccEmails: formList(form, "ccEmails"), hourlyRate: raw.hourlyRate || null });
}

export async function createClientAction(form: FormData) {
  const { actor } = await requireUser();
  const result = await attempt(async () => (await createClient(db(), actor, parse(form))).id);
  if (result.ok) redirect(`/clients/${result.data}?created=1`);
  return result;
}

export async function updateClientAction(id: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    await updateClient(db(), actor, z.uuid().parse(id), parse(form));
  });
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
