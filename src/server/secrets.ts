import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./db/client";
import { instanceSecrets } from "./db/schema";

const cache = new Map<string, string>();

/**
 * A stable random secret for this instance, created on first use and kept in the database
 * (so it survives restarts and is included in backups). Used to sign assistant approvals.
 */
export async function instanceSecret(name: string): Promise<string> {
  const cached = cache.get(name);
  if (cached) return cached;
  await db()
    .insert(instanceSecrets)
    .values({ name, value: randomBytes(32).toString("base64url") })
    .onConflictDoNothing();
  const [row] = await db().select().from(instanceSecrets).where(eq(instanceSecrets.name, name));
  cache.set(name, row!.value);
  return row!.value;
}
