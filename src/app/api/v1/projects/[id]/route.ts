import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { getProject, updateProject } from "@/server/services/time/projects";
import { projectInput } from "@/server/validation";

type Context = RouteContext<"/api/v1/projects/[id]">;

export const GET = api<Context>("read", async ({ context }) => {
  return Response.json({ data: await getProject(db(), z.uuid().parse((await context.params).id)) });
});

export const PUT = api<Context>("write", async ({ request, context, actor }) => {
  const id = z.uuid().parse((await context.params).id);
  return Response.json({ data: await updateProject(db(), actor, id, projectInput.parse(await jsonBody(request))) });
});
