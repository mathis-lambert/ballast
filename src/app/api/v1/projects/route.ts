import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { createProject, listProjects } from "@/server/services/time/projects";
import { projectInput } from "@/server/validation";

const filters = z.object({ clientId: z.uuid().optional(), includeArchived: z.enum(["true", "false"]).optional() });

export const GET = api("read", async ({ request }) => {
  const q = filters.parse(Object.fromEntries(new URL(request.url).searchParams));
  return Response.json({ data: await listProjects(db(), { clientId: q.clientId, includeArchived: q.includeArchived === "true" }) });
});

export const POST = api("write", async ({ request, actor }) => {
  return Response.json({ data: await createProject(db(), actor, projectInput.parse(await jsonBody(request))) }, { status: 201 });
});
