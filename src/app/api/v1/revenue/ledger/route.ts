import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { ledger } from "@/server/services/compliance/revenue";
import { isoDate } from "@/server/validation";

export const GET = api("read", async ({ request }) => {
  const q = z.object({ from: isoDate, to: isoDate }).parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await ledger(db(), q.from, q.to) });
});
