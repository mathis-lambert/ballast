"use server";

import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { UserError } from "@/server/errors";
import { formFile } from "@/server/form-data";
import { attachDesReceipt, markDesFiled } from "@/server/services/compliance/des";
import { getBusinessProfile } from "@/server/services/workspace/settings";
import { checkVatNumber } from "@/server/services/clients/vies";
import { saveFile, sniffContentType } from "@/server/storage";
import { isoDate } from "@/server/validation";

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

async function receiptFrom(form: FormData) {
  const file = await formFile(form, "receipt");
  if (!file) return null;
  const type = sniffContentType(file.data);
  if (!type || !["application/pdf", "image/png", "image/jpeg"].includes(type)) throw new UserError("compliance-error-receipt-type");
  return (await saveFile(db(), { kind: "receipt", filename: file.name, data: file.data, contentType: type })).id;
}

export async function markDesFiledAction(p: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    await markDesFiled(db(), actor, {
      period: period.parse(p),
      filedAt: isoDate.parse(form.get("filedAt")),
      receiptFileId: await receiptFrom(form),
      notes: (String(form.get("notes") ?? "").trim() || null),
    });
  });
}

export async function attachDesReceiptAction(p: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const id = await receiptFrom(form);
    if (!id) throw new UserError("compliance-error-receipt-missing");
    await attachDesReceipt(db(), actor, period.parse(p), id);
  });
}

export async function checkVatNumberAction(form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const vat = z.string().trim().min(4).max(20).parse(form.get("vatNumber"));
    const profile = await getBusinessProfile(db());
    const row = await checkVatNumber(db(), actor, { vatNumber: vat, requester: profile?.vatNumber });
    return { status: row.status };
  });
}
