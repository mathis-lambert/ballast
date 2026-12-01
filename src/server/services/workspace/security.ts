import { and, count, desc, eq, gt, isNull, like, ne } from "drizzle-orm";
import type { DbOrTx } from "../../db/client";
import { apiTokens, auditLog, oauthTokens, sessions, type ApiScope } from "../../db/schema";
import { audit, type Actor } from "./audit";

export async function listApiTokens(db: DbOrTx) {
  return db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      scopes: apiTokens.scopes,
      lastUsedAt: apiTokens.lastUsedAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .orderBy(desc(apiTokens.createdAt));
}

export async function listSessions(db: DbOrTx, userId: string) {
  return db
    .select({ id: sessions.id, userAgent: sessions.userAgent, lastSeenAt: sessions.lastSeenAt, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.lastSeenAt));
}

export async function recentActivity(db: DbOrTx, limit = 40) {
  return db.select().from(auditLog).orderBy(desc(auditLog.at)).limit(limit);
}

export const ACTOR_KINDS = ["user", "assistant", "oauth", "token"] as const;
export type ActorKind = (typeof ACTOR_KINDS)[number];

/** One page of the audit log, newest first, optionally for one kind of actor. */
export async function activityLog(db: DbOrTx, options: { actor?: ActorKind; page?: number; perPage?: number } = {}) {
  const perPage = options.perPage ?? 50;
  const page = Math.max(1, options.page ?? 1);
  const where = options.actor ? like(auditLog.actor, `${options.actor}:%`) : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(auditLog)
      .where(where)
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(perPage)
      .offset((page - 1) * perPage),
    db.select({ n: count() }).from(auditLog).where(where),
  ]);
  return { rows, page, perPage, total: total?.n ?? 0, pages: Math.max(1, Math.ceil((total?.n ?? 0) / perPage)) };
}

export async function createApiToken(db: DbOrTx, actor: Actor, input: { name: string; scopes: ApiScope[]; tokenHash: string; prefix: string }) {
  const [row] = await db.insert(apiTokens).values(input).returning({ id: apiTokens.id });
  await audit(db, actor, "create_token", "api_token", row!.id, { name: input.name, scopes: input.scopes });
}

export async function revokeApiToken(db: DbOrTx, actor: Actor, id: string) {
  await db.update(apiTokens).set({ revokedAt: new Date() }).where(eq(apiTokens.id, id));
  await audit(db, actor, "revoke_token", "api_token", id);
}

export async function revokeSession(db: DbOrTx, actor: Actor, userId: string, sessionId: string) {
  await db.delete(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  await audit(db, actor, "revoke_session", "session", sessionId.slice(0, 8));
}

export async function revokeOtherSessions(db: DbOrTx, actor: Actor, userId: string, keep: string | null) {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), keep ? ne(sessions.id, keep) : undefined));
  await audit(db, actor, "revoke_other_sessions", "session", null);
}

/** After a suspected compromise: every personal token and OAuth grant stops working. */
export async function revokeAllAgentAccess(db: DbOrTx, actor: Actor) {
  const now = new Date();
  await db.update(apiTokens).set({ revokedAt: now }).where(isNull(apiTokens.revokedAt));
  await db.update(oauthTokens).set({ revokedAt: now }).where(isNull(oauthTokens.revokedAt));
  await audit(db, actor, "revoke_all_agent_access", "security", null);
}
