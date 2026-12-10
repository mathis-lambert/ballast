import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { runningEntry } from "@/server/services/time/entries";

/** The running session, or null. */
export const GET = api("read", async () => Response.json({ data: await runningEntry(db()) }));
