/**
 * Runs once when the server starts: applies database migrations and seeds defaults,
 * so a fresh `docker compose up` is ready to use.
 */
import { log } from "@/server/log";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SKIP_MIGRATIONS === "true") return;
  const { db } = await import("./server/db/client");
  const { runMigrations } = await import("./server/db/migrate");
  const { ensureDefaults } = await import("./server/services/workspace/bootstrap");
  await runMigrations(db());
  await ensureDefaults(db());
  log.info("database ready");
}
