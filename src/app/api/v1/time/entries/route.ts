import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { createEntry, listEntries } from "@/server/services/time/entries";
import { timeEntryInput } from "@/server/validation";

const filters = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  clientId: z.uuid().optional(),
  projectId: z.uuid().optional(),
  unbilled: z.enum(["true", "false"]).optional(),
});

/** Sessions started in [from, to), oldest first. */
export const GET = api("read", async ({ request }) => {
  const q = filters.parse(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await listEntries(db(), { ...q, unbilled: q.unbilled === "true" });
  return Response.json({ data: rows.map((r) => ({ ...r.entry, projectName: r.projectName, clientId: r.clientId, clientName: r.clientName })) });
});

/** Records a session. Clients that create sessions offline use PUT /time/entries/{id} instead. */
export const POST = api("write", async ({ request, actor }) => {
  const entry = await createEntry(db(), actor, timeEntryInput.parse(await jsonBody(request)));
  return Response.json({ data: entry }, { status: 201, headers: { ETag: `"${entry.version}"` } });
});
