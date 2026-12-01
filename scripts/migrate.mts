/** Applies migrations and defaults outside the server (CI, first deploy, restores). */
import { createDb } from "../src/server/db/client";
import { runMigrations } from "../src/server/db/migrate";
import { ensureDefaults } from "../src/server/services/workspace/bootstrap";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const { db, sql } = createDb(url, { max: 1 });
await runMigrations(db);
await ensureDefaults(db);
await sql.end();
console.info("Migrations applied.");
