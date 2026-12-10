import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { unbilledTime } from "@/server/services/time/reports";

/** Finished, billable sessions no invoice holds yet, per client. */
export const GET = api("read", async ({ request }) => {
  const q = z.object({ clientId: z.uuid().optional() }).parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await unbilledTime(db(), q) });
});
