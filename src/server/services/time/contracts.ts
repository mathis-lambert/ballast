/**
 * Contract volumes. New terms are a new row from a date; the contract they replace ends the day
 * before, so past periods keep the terms they had.
 */
import { and, asc, eq, gte, isNull, lt, or } from "drizzle-orm";
import { addDays } from "@/core/dates";
import type { ContractTerms } from "@/core/time/contracts";
import type { Db, DbOrTx } from "../../db/client";
import { contracts } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { ContractInput } from "../../validation";
import { getClient } from "../clients/clients";
import { audit, type Actor } from "../workspace/audit";
import { getProject } from "./projects";

export type Contract = typeof contracts.$inferSelect;

export function contractTerms(c: Contract): ContractTerms {
  return {
    id: c.id,
    clientId: c.clientId,
    projectId: c.projectId,
    hours: c.hours,
    period: c.period,
    startsOn: c.startsOn,
    endsOn: c.endsOn,
    hourlyRate: c.hourlyRate,
    currency: c.currency,
    overLimit: c.overLimit,
    warnAtPercent: c.warnAtPercent,
  };
}

export async function listContracts(db: DbOrTx, options: { clientId?: string; activeOn?: string } = {}) {
  return db
    .select()
    .from(contracts)
    .where(
      and(
        options.clientId ? eq(contracts.clientId, options.clientId) : undefined,
        options.activeOn ? and(lt(contracts.startsOn, addDays(options.activeOn, 1)), or(isNull(contracts.endsOn), gte(contracts.endsOn, options.activeOn))) : undefined,
      ),
    )
    .orderBy(asc(contracts.clientId), asc(contracts.startsOn));
}

/** Sets the terms from `startsOn`, ending the contract they replace (same client and project) the day before. */
export async function setContract(db: Db, actor: Actor, input: ContractInput): Promise<Contract> {
  await getClient(db, input.clientId);
  if (input.projectId && (await getProject(db, input.projectId)).clientId !== input.clientId) throw new UserError("errors-contract-project-client");
  if (input.currency && !input.hourlyRate) {
    throw new UserError("errors-project-currency-needs-rate", { fields: { hourlyRate: "errors-required" } });
  }
  return db.transaction(async (tx) => {
    const scope = and(eq(contracts.clientId, input.clientId), input.projectId ? eq(contracts.projectId, input.projectId) : isNull(contracts.projectId));
    const current = await tx.select().from(contracts).where(and(scope, isNull(contracts.endsOn)));
    for (const c of current) {
      if (c.startsOn >= input.startsOn) throw new UserError("errors-contract-starts-before", { args: { date: c.startsOn } });
      await tx.update(contracts).set({ endsOn: addDays(input.startsOn, -1) }).where(eq(contracts.id, c.id));
    }
    const [row] = await tx.insert(contracts).values(input).returning();
    await audit(tx, actor, "create", "contract", row!.id, { hours: input.hours, period: input.period, startsOn: input.startsOn });
    return row!;
  });
}

/** Ends a contract on a date (the client stopped, the volume no longer applies). */
export async function endContract(db: DbOrTx, actor: Actor, id: string, endsOn: string): Promise<void> {
  const [row] = await db.select().from(contracts).where(eq(contracts.id, id));
  if (!row) throw new NotFoundError("errors-contract-not-found");
  if (endsOn < row.startsOn) throw new UserError("errors-contract-end-before-start");
  await db.update(contracts).set({ endsOn }).where(eq(contracts.id, id));
  await audit(db, actor, "end", "contract", id, { endsOn });
}
