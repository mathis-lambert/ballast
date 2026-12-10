/** Projects: what work is tracked against, and the work order of the invoice lines they become. */
import { and, asc, eq, isNull } from "drizzle-orm";
import type { DbOrTx } from "../../db/client";
import { projects } from "../../db/schema";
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
