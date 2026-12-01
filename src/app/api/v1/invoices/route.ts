import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { createDraft, listInvoices } from "@/server/services/invoicing/invoices";
import { INVOICE_STATUSES } from "@/core/invoice/status";
import { draftInput } from "@/server/validation";

const filters = z.object({
  clientId: z.uuid().optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
  year: z.string().regex(/^\d{4}$/).optional(),
});

export const GET = api("read", async ({ request }) => {
  const params = filters.parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await listInvoices(db(), params) });
});

/** Creates a draft. Issuing is a separate, explicit call (POST /invoices/{id}/issue). */
export const POST = api("write", async ({ request, actor }) => {
  const draft = await createDraft(db(), actor, draftInput.parse(await jsonBody(request)));
  return Response.json({ data: draft }, { status: 201 });
});
