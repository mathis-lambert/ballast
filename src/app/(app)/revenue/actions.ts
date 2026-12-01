"use server";

import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { audit } from "@/server/services/workspace/audit";
import { fileUrssafDeclaration, unfileUrssafDeclaration } from "@/server/services/compliance/revenue";
import { urssafFilingInput } from "@/server/validation";

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/);

export async function markUrssafAction(p: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const filing = urssafFilingInput.parse({
      paymentIds: form.getAll("payment"),
      revenueEur: form.get("revenueEur"),
      contributionsEur: form.get("contributionsEur") || null,
      filedAt: form.get("filedAt"),
    });
    const target = period.parse(p);
    await fileUrssafDeclaration(db(), target, filing);
    await audit(db(), actor, "urssaf_filed", "urssaf_declaration", target, { revenue: filing.revenueEur, receipts: filing.paymentIds.length });
  });
}

export async function unmarkUrssafAction(p: string) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const target = period.parse(p);
    await unfileUrssafDeclaration(db(), target);
    await audit(db(), actor, "urssaf_unfiled", "urssaf_declaration", target);
  });
}
