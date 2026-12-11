/**
 * Time entries and the timer. A session keeps the rate and currency in force when it was recorded
 * (the contract's, else the project's, else the client's). Writes can name the version they were
 * based on (offline clients): a stale one is refused, never silently merged. Deleting leaves a
 * tombstone for the change feed. Billed sessions are frozen by the database (0004_time_integrity).
 */
import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { dec } from "@/core/money";
import { todayIn } from "@/core/dates";
import { contractOn } from "@/core/time/contracts";
import type { Db, DbOrTx } from "../../db/client";
import { clients, projects, timeEntries } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { TimeEntryInput } from "../../validation";
import { getClient } from "../clients/clients";
import { audit, type Actor } from "../workspace/audit";
import { getPreferences } from "../workspace/settings";
import { contractTerms, listContracts } from "./contracts";
import { getProject } from "./projects";

export type TimeEntry = typeof timeEntries.$inferSelect;

/** The rate and currency a session of `projectId` gets on `day`: contract, then project, then client. */
export async function resolveRate(db: DbOrTx, projectId: string, day: string): Promise<{ hourlyRate: string; currency: string; billable: boolean }> {
  const project = await getProject(db, projectId);
  const [client, contracts] = await Promise.all([getClient(db, project.clientId), listContracts(db, { clientId: project.clientId, activeOn: day })]);
  const contract = contractOn(contracts.map(contractTerms), project.clientId, projectId, day);
  const pick =
    contract?.hourlyRate && contract.currency
      ? { rate: contract.hourlyRate, currency: contract.currency }
      : contract?.hourlyRate
        ? { rate: contract.hourlyRate, currency: project.currency ?? client.currency }
        : project.hourlyRate
          ? { rate: project.hourlyRate, currency: project.currency ?? client.currency }
          : { rate: client.hourlyRate ?? "0", currency: client.currency };
  return { hourlyRate: dec(pick.rate).toFixed(), currency: pick.currency, billable: project.billable };
}

export async function getEntry(db: DbOrTx, id: string): Promise<TimeEntry> {
  const [row] = await db.select().from(timeEntries).where(eq(timeEntries.id, id));
  if (!row || row.deletedAt) throw new NotFoundError("errors-time-entry-not-found");
  return row;
}

export async function runningEntry(db: DbOrTx): Promise<TimeEntry | null> {
  const [row] = await db
    .select()
    .from(timeEntries)
    .where(and(isNull(timeEntries.endedAt), isNull(timeEntries.deletedAt)));
  return row ?? null;
}

export interface EntryFilters {
  /** Sessions started at or after this instant. */
  from?: Date;
  /** Sessions started before this instant. */
  to?: Date;
  clientId?: string;
  projectId?: string;
  /** Finished, billable sessions no invoice holds yet. */
  unbilled?: boolean;
  limit?: number;
}

export async function listEntries(db: DbOrTx, filters: EntryFilters = {}) {
  return db
    .select({ entry: timeEntries, projectName: projects.name, projectColor: projects.color, clientId: projects.clientId, clientName: sql<string>`coalesce(${clients.displayName}, ${clients.legalName})` })
    .from(timeEntries)
    .innerJoin(projects, eq(projects.id, timeEntries.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(
      and(
        isNull(timeEntries.deletedAt),
        filters.from ? gte(timeEntries.startedAt, filters.from) : undefined,
        filters.to ? lt(timeEntries.startedAt, filters.to) : undefined,
        filters.clientId ? eq(projects.clientId, filters.clientId) : undefined,
        filters.projectId ? eq(timeEntries.projectId, filters.projectId) : undefined,
        filters.unbilled ? and(isNull(timeEntries.invoiceId), isNotNull(timeEntries.endedAt), eq(timeEntries.billable, true)) : undefined,
      ),
    )
    .orderBy(asc(timeEntries.startedAt))
    .limit(filters.limit ?? 5000);
}

async function valuesFor(db: DbOrTx, input: TimeEntryInput, current?: TimeEntry) {
  const project = await getProject(db, input.projectId);
  if (project.archivedAt && project.id !== current?.projectId) throw new UserError("errors-project-archived");
  // Same margin as the integrity trigger, said in the interface's words before it refuses.
  const limit = Date.now() + 5 * 60_000;
  if (input.startedAt.getTime() > limit || (input.endedAt && input.endedAt.getTime() > limit)) throw new UserError("errors-time-future");
  const prefs = await getPreferences(db);
  // A session keeps its rate unless it moves to another project or the client sends one.
  const keep = current && current.projectId === input.projectId;
  const resolved = keep ? null : await resolveRate(db, input.projectId, todayIn(prefs.timezone, input.startedAt));
  return {
    projectId: input.projectId,
    title: input.title,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    billable: input.billable ?? (keep ? current.billable : resolved!.billable),
    hourlyRate: input.hourlyRate ?? (keep ? current.hourlyRate : resolved!.hourlyRate),
    currency: input.currency ?? (keep ? current.currency : resolved!.currency),
  };
}

function checkVersion(current: TimeEntry, expected: number | undefined) {
  if (expected !== undefined && current.version !== expected) {
    throw new UserError("errors-time-version-conflict", { args: { version: current.version }, status: 409 });
  }
}

/**
 * A session that starts running hands over like a timer switch: the one already running stops
 * when this one starts. When the running one started later (two devices started a timer while
 * offline), the later start wins and this one ends where the other began.
 */
async function handOver<V extends { startedAt: Date; endedAt: Date | null }>(tx: DbOrTx, values: V, id?: string): Promise<V> {
  if (values.endedAt !== null) return values;
  const running = await lockRunning(tx);
  if (!running || running.id === id) return values;
  if (running.startedAt > values.startedAt) return { ...values, endedAt: running.startedAt };
  await stopRunning(tx, values.startedAt);
  return values;
}

/** Records a session; `id` may come from the client (created offline). */
export async function createEntry(db: Db, actor: Actor, input: TimeEntryInput, id?: string): Promise<TimeEntry> {
  return db.transaction(async (tx) => {
    const values = await handOver(tx, await valuesFor(tx, input), id);
    const [row] = await tx.insert(timeEntries).values({ ...values, ...(id && { id }) }).returning();
    await audit(tx, actor, "create", "time_entry", row!.id);
    return row!;
  });
}

export async function updateEntry(db: Db, actor: Actor, id: string, input: TimeEntryInput, expectedVersion?: number): Promise<TimeEntry> {
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(timeEntries).where(eq(timeEntries.id, id)).for("update");
    if (!current || current.deletedAt) throw new NotFoundError("errors-time-entry-not-found");
    checkVersion(current, expectedVersion);
    const values = await handOver(tx, await valuesFor(tx, input, current), id);
    const [row] = await tx.update(timeEntries).set(values).where(eq(timeEntries.id, id)).returning();
    await audit(tx, actor, "update", "time_entry", id);
    return row!;
  });
}

/** Sync write: creates the session under the client's id, or updates it (from the version the client had). */
export async function putEntry(db: Db, actor: Actor, id: string, input: TimeEntryInput, expectedVersion?: number): Promise<{ entry: TimeEntry; created: boolean }> {
  const [existing] = await db.select({ id: timeEntries.id }).from(timeEntries).where(eq(timeEntries.id, id));
  if (existing) return { entry: await updateEntry(db, actor, id, input, expectedVersion), created: false };
  return { entry: await createEntry(db, actor, input, id), created: true };
}

/** Deletes a session (a tombstone other devices receive). Billed sessions refuse it. */
export async function deleteEntry(db: Db, actor: Actor, id: string, expectedVersion?: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(timeEntries).where(eq(timeEntries.id, id)).for("update");
    if (!current) throw new NotFoundError("errors-time-entry-not-found");
    if (current.deletedAt) return; // already gone: deleting again is a no-op (retried request)
    checkVersion(current, expectedVersion);
    await tx.update(timeEntries).set({ deletedAt: new Date() }).where(eq(timeEntries.id, id));
    await audit(tx, actor, "delete", "time_entry", id);
  });
}

async function lockRunning(tx: DbOrTx): Promise<TimeEntry | null> {
  const [running] = await tx
    .select()
    .from(timeEntries)
    .where(and(isNull(timeEntries.endedAt), isNull(timeEntries.deletedAt)))
    .for("update");
  return running ?? null;
}

/** Ends the running session at `at` (no-op without one). A session can't end before it started. */
async function stopRunning(tx: DbOrTx, at: Date): Promise<TimeEntry | null> {
  const running = await lockRunning(tx);
  if (!running) return null;
  if (at <= running.startedAt) throw new UserError("errors-timer-switch-before-start");
  const [row] = await tx.update(timeEntries).set({ endedAt: at }).where(eq(timeEntries.id, running.id)).returning();
  return row!;
}

export async function startTimer(db: Db, actor: Actor, input: { projectId: string; title?: string; at?: Date; id?: string }): Promise<TimeEntry> {
  return createEntry(db, actor, { projectId: input.projectId, title: input.title ?? "", startedAt: input.at ?? new Date(), endedAt: null }, input.id);
}

export async function stopTimer(db: Db, actor: Actor, at: Date = new Date()): Promise<TimeEntry> {
  return db.transaction(async (tx) => {
    const stopped = await stopRunning(tx, at);
    if (!stopped) throw new UserError("errors-timer-not-running");
    await audit(tx, actor, "stop_timer", "time_entry", stopped.id);
    return stopped;
  });
}

/** Sessions by id, for linking them to an invoice. */
export async function entriesByIds(db: DbOrTx, ids: string[]) {
  if (ids.length === 0) return [];
  return db.select().from(timeEntries).where(and(inArray(timeEntries.id, ids), isNull(timeEntries.deletedAt)));
}
