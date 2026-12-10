import { z } from "zod";
import { api, ifMatchVersion, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { deleteEntry, getEntry, putEntry } from "@/server/services/time/entries";
import { timeEntryInput } from "@/server/validation";

type Context = RouteContext<"/api/v1/time/entries/[id]">;
const idOf = async (context: Context) => z.uuid().parse((await context.params).id);

export const GET = api<Context>("read", async ({ context }) => {
  const entry = await getEntry(db(), await idOf(context));
  return Response.json({ data: entry }, { headers: { ETag: `"${entry.version}"` } });
});

/**
 * Creates the session under this id or updates it: the sync write of offline clients. Send the
 * version you edited in If-Match; a newer one on the server answers 409 with nothing changed.
 */
export const PUT = api<Context>("write", async ({ request, context, actor }) => {
  const { entry, created } = await putEntry(db(), actor, await idOf(context), timeEntryInput.parse(await jsonBody(request)), ifMatchVersion(request));
  return Response.json({ data: entry }, { status: created ? 201 : 200, headers: { ETag: `"${entry.version}"` } });
});

/** Deletes the session (other devices receive the deletion through the change feed). */
export const DELETE = api<Context>("write", async ({ request, context, actor }) => {
  await deleteEntry(db(), actor, await idOf(context), ifMatchVersion(request));
  return new Response(null, { status: 204 });
});
