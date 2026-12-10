import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { changesSince } from "@/server/services/time/sync";

const query = z.object({ since: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(1000).default(500) });

/**
 * Projects and sessions changed after `since` (deleted sessions included), in order. Store the
 * returned cursor and ask again from it; fetch the next page right away while `more` is true.
 */
export const GET = api("read", async ({ request }) => {
  const q = query.parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await changesSince(db(), q.since, q.limit) });
});
