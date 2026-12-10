import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { budgetUsages } from "@/server/services/time/reports";
import { isoDate } from "@/server/validation";

/** Contract volumes in force on `day` (default today) and how much of the current period they used. */
export const GET = api("read", async ({ request }) => {
  const q = z.object({ clientId: z.uuid().optional(), day: isoDate.optional() }).parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await budgetUsages(db(), q) });
});
