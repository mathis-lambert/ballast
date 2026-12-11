/** Projects: what work is tracked against, and the work order of the invoice lines they become. */
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import type { DbOrTx } from "../../db/client";
import { clients, projects, timeEntries } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { ProjectInput } from "../../validation";
import { getClient } from "../clients/clients";
import { audit, type Actor } from "../workspace/audit";

export type Project = typeof projects.$inferSelect;

export async function listProjects(db: DbOrTx, options: { clientId?: string; includeArchived?: boolean } = {}) {
  return db
    .select()
    .from(projects)
    .where(and(options.clientId ? eq(projects.clientId, options.clientId) : undefined, options.includeArchived ? undefined : isNull(projects.archivedAt)))
    .orderBy(asc(projects.name));
}

/**
 * Active projects with their client, the ones worked on most recently first: what the timer and
 * the session editor offer. Cached per request: the app layout and the Time page both read it.
 */
export const projectChoices = cache(async (db: DbOrTx) => {
  const lastUsed = sql<Date | null>`(select max(${timeEntries.startedAt}) from ${timeEntries} where ${timeEntries.projectId} = ${projects.id} and ${timeEntries.deletedAt} is null)`;
  return db
    .select({
      id: projects.id,
      name: projects.name,
      color: projects.color,
      clientId: projects.clientId,
      clientName: sql<string>`coalesce(${clients.displayName}, ${clients.legalName})`,
      lastUsed,
    })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(and(isNull(projects.archivedAt), isNull(clients.archivedAt)))
    .orderBy(sql`${lastUsed} desc nulls last`, asc(projects.name));
});
export type ProjectChoice = Awaited<ReturnType<typeof projectChoices>>[number];

/** Whether any project exists, archived ones included (the Time page's first-run state). */
export async function hasProjects(db: DbOrTx): Promise<boolean> {
  const [row] = await db.select({ id: projects.id }).from(projects).limit(1);
  return !!row;
}

export async function getProject(db: DbOrTx, id: string): Promise<Project> {
  const [row] = await db.select().from(projects).where(eq(projects.id, id));
  if (!row) throw new NotFoundError("errors-project-not-found");
  return row;
}

function columns(input: ProjectInput) {
  if (input.currency && !input.hourlyRate) {
    // A currency without a rate would bill the client's rate in another currency.
    throw new UserError("errors-project-currency-needs-rate", { fields: { hourlyRate: "errors-required" } });
  }
  const { archived, ...rest } = input;
  return { ...rest, archivedAt: archived ? new Date() : null };
}

export async function createProject(db: DbOrTx, actor: Actor, input: ProjectInput): Promise<Project> {
  await getClient(db, input.clientId);
  const [row] = await db.insert(projects).values(columns(input)).returning();
  await audit(db, actor, "create", "project", row!.id);
  return row!;
}

export async function updateProject(db: DbOrTx, actor: Actor, id: string, input: ProjectInput): Promise<Project> {
  const current = await getProject(db, id);
  if (current.clientId !== input.clientId) throw new UserError("errors-project-client-fixed");
  const values = columns(input);
  // Archiving twice keeps the first date.
  const [row] = await db
    .update(projects)
    .set({ ...values, archivedAt: input.archived ? (current.archivedAt ?? values.archivedAt) : null })
    .where(eq(projects.id, id))
    .returning();
  await audit(db, actor, "update", "project", id);
  return row!;
}
