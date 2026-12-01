import type { DbOrTx } from "../../db/client";
import { auditLog } from "../../db/schema";

export interface Actor {
  /** "user:<id>" or "token:<name>" — never personal data beyond the account id. */
  id: string;
}

export const SYSTEM: Actor = { id: "system" };

export async function audit(
  tx: DbOrTx,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | null,
  data?: Record<string, unknown>,
): Promise<void> {
  await tx.insert(auditLog).values({ actor: actor.id, action, entity, entityId, data: data ?? null });
}
