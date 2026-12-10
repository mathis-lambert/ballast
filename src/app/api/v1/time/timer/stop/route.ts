import { z } from "zod";
import { api, jsonBody } from "@/server/api";
import { db } from "@/server/db/client";
import { stopTimer } from "@/server/services/time/entries";

/** Stops the running session now, or at `at`. */
export const POST = api("write", async ({ request, actor }) => {
  const body = request.headers.get("content-length") === "0" ? {} : await jsonBody(request).catch(() => ({}));
  const { at } = z.object({ at: z.coerce.date().optional() }).parse(body);
  return Response.json({ data: await stopTimer(db(), actor, at) });
});
