import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { createClient, listClients } from "@/server/services/clients/clients";
import { clientInput } from "@/server/validation";

export const GET = api("read", async () => Response.json({ data: await listClients(db()) }));

export const POST = api("write", async ({ request, actor }) => {
  const client = await createClient(db(), actor, clientInput.parse(await jsonBody(request)));
  return Response.json({ data: client }, { status: 201 });
});
