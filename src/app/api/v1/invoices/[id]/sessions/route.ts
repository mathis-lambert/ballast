import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { attachSessions } from "@/server/services/time/billing";

/** Links sessions to an invoice that already bills them; they are then frozen with it. */
export const POST = api<RouteContext<"/api/v1/invoices/[id]/sessions">>("issue", async ({ request, context, actor }) => {
  const id = z.uuid().parse((await context.params).id);
  const { entryIds } = z.object({ entryIds: z.array(z.uuid()).min(1).max(5000) }).parse(await jsonBody(request));
  return Response.json({ data: { linked: await attachSessions(db(), actor, id, entryIds) } });
});
