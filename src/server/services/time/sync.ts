/**
 * Change feed for clients that keep a local copy (the Mac app, offline): every project and
 * session changed after a cursor, deleted sessions included, in the order they changed. A client
 * stores the returned cursor and asks again from it; `more` says another page is waiting.
 */
import { asc, gt } from "drizzle-orm";
import type { DbOrTx } from "../../db/client";
import { projects, timeEntries } from "../../db/schema";

export async function changesSince(db: DbOrTx, cursor: number, limit = 500) {
  const [projectRows, entryRows] = await Promise.all([
    db.select().from(projects).where(gt(projects.seq, cursor)).orderBy(asc(projects.seq)).limit(limit + 1),
    db.select().from(timeEntries).where(gt(timeEntries.seq, cursor)).orderBy(asc(timeEntries.seq)).limit(limit + 1),
  ]);
  // Merge both tables in sequence order and cut at `limit`, so the cursor never skips a change.
  const merged = [...projectRows.map((row) => ({ kind: "project" as const, row })), ...entryRows.map((row) => ({ kind: "entry" as const, row }))].sort(
    (a, b) => a.row.seq - b.row.seq,
  );
  const page = merged.slice(0, limit);
  return {
    projects: page.filter((c) => c.kind === "project").map((c) => c.row as typeof projects.$inferSelect),
    entries: page.filter((c) => c.kind === "entry").map((c) => c.row as typeof timeEntries.$inferSelect),
    cursor: page.at(-1)?.row.seq ?? cursor,
    more: merged.length > limit,
  };
}
