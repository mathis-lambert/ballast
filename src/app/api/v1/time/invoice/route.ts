import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { invoiceFromTime } from "@/server/services/time/billing";
import { invoiceFromTimeInput } from "@/server/validation";

/** Drafts the invoice of a client's unbilled sessions between two days. Issuing stays explicit. */
export const POST = api("write", async ({ request, actor }) => {
  const { invoice, report } = await invoiceFromTime(db(), actor, invoiceFromTimeInput.parse(await jsonBody(request)));
  return Response.json({ data: { invoice, report } }, { status: 201 });
});
