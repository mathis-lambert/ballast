/**
 * Loads a private JSON file into a fresh instance: business profile, clients and numbering.
 * Keep your real file outside Git (seed/*.local.json is ignored). See seed/example.json.
 *
 *   DATABASE_URL=… npm run seed -- seed/me.local.json
 */
import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { createDb } from "../src/server/db/client";
import { runMigrations } from "../src/server/db/migrate";
import { clients } from "../src/server/db/schema";
import { ensureDefaults } from "../src/server/services/workspace/bootstrap";
import { createClient } from "../src/server/services/clients/clients";
import { saveBusinessProfile, saveSeries } from "../src/server/services/workspace/settings";
import { businessInput, clientInput, seriesInput } from "../src/server/validation";

const file = process.argv[2];
if (!file) throw new Error("Usage: npm run seed -- <file.json>");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const data = JSON.parse(await readFile(file, "utf8")) as {
  business?: unknown;
  clients?: unknown[];
  series?: unknown[];
};
const actor = { id: "seed" };
const { db, sql } = createDb(url, { max: 1 });
await runMigrations(db);
await ensureDefaults(db);

if (data.business) {
  await saveBusinessProfile(db, actor, businessInput.parse(data.business));
  console.info("Business profile saved.");
}
for (const raw of data.clients ?? []) {
  const input = clientInput.parse(raw);
  const [existing] = await db.select({ id: clients.id }).from(clients).where(eq(clients.legalName, input.legalName));
  if (existing) {
    console.info(`Client exists, skipped: ${input.legalName}`);
    continue;
  }
  await createClient(db, actor, input);
  console.info(`Client created: ${input.legalName}`);
}
for (const raw of data.series ?? []) {
  await saveSeries(db, actor, seriesInput.parse(raw));
  console.info("Numbering updated.");
}
await sql.end();
