import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { startTimer } from "@/server/services/time/entries";

const input = z.object({ projectId: z.uuid(), title: z.string().trim().max(300).optional(), at: z.coerce.date().optional(), id: z.uuid().optional() });

/** Starts the timer; the running session, if any, stops at the same instant. */
export const POST = api("write", async ({ request, actor }) => {
  const entry = await startTimer(db(), actor, input.parse(await jsonBody(request)));
  return Response.json({ data: entry }, { status: 201, headers: { ETag: `"${entry.version}"` } });
});
