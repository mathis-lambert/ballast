import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

/** Liveness for Docker/Traefik: the app runs and the database answers. Reveals nothing else. */
export async function GET() {
  await connection();
  try {
    await db().execute(sql`select 1`);
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ status: "database unavailable" }, { status: 503 });
  }
}
