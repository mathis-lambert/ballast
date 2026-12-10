import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { listContracts, setContract } from "@/server/services/time/contracts";
import { contractInput } from "@/server/validation";

export const GET = api("read", async ({ request }) => {
  const q = z.object({ clientId: z.uuid().optional() }).parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await listContracts(db(), q) });
});

/** New terms from a date; the contract they replace ends the day before. */
export const POST = api("write", async ({ request, actor }) => {
  return Response.json({ data: await setContract(db(), actor, contractInput.parse(await jsonBody(request))) }, { status: 201 });
});
