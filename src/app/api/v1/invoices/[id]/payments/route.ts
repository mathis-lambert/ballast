import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { recordPayment } from "@/server/services/invoicing/payments";
import { paymentInput } from "@/server/validation";

export const POST = api<RouteContext<"/api/v1/invoices/[id]/payments">>("write", async ({ request, context, actor }) => {
  const id = z.uuid().parse((await context.params).id);
  const payment = await recordPayment(db(), actor, id, paymentInput.parse(await jsonBody(request)));
  return Response.json({ data: payment }, { status: 201 });
});
