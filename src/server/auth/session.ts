/**
 * Server-side sessions. The cookie holds a random 256-bit token; the database stores only its
 * SHA-256, so a database leak doesn't leak usable sessions. Cookies are HttpOnly, SameSite=Lax,
 * Secure in production and use the __Host- prefix (no Domain, Path=/).
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "../db/client";
import { sessions, users } from "../db/schema";
import { cookieSecure, env } from "../env";
import type { Actor } from "../services/workspace/audit";
import { randomToken, SESSION_COOKIE, sha256, TOKEN_PREFIX } from "./crypto";

/** Secure deployments use the __Host- prefix (HTTPS only, this host only, path /). */
export function sessionCookieName(): string {
  return cookieSecure() ? `__Host-${SESSION_COOKIE}` : SESSION_COOKIE;
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const days = env().SESSION_DAYS;
  const expiresAt = new Date(Date.now() + days * 86_400_000);
  const userAgent = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await db().insert(sessions).values({ id: sha256(token), userId, expiresAt, userAgent });
  // Opportunistic cleanup of expired sessions.
  await db().delete(sessions).where(lt(sessions.expiresAt, new Date()));
  (await cookies()).set(sessionCookieName(), token, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(sessionCookieName())?.value;
  if (token) await db().delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(sessionCookieName());
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
}

/** Reads and validates the session once per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(sessionCookieName())?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db()
    .select({ id: users.id, email: users.email, name: users.name, sessionId: sessions.id, lastSeenAt: sessions.lastSeenAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())));
  if (!row) return null;
  if (Date.now() - row.lastSeenAt.getTime() > 3_600_000) {
    await db().update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.sessionId));
  }
  return { id: row.id, email: row.email, name: row.name };
});

/** Hash of the current session cookie (to tell "this device" apart in the sessions list). */
export async function currentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(sessionCookieName())?.value;
  return token ? sha256(token) : null;
}

/** Data Access Layer guard: every page and action that touches data calls this. */
export async function requireUser(): Promise<CurrentUser & { actor: Actor }> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return { ...user, actor: { id: `user:${user.id}` } };
}

export async function hasAnyUser(): Promise<boolean> {
  const [row] = await db().select({ id: users.id }).from(users).limit(1);
  return Boolean(row);
}

/* ---------------------------------------------------------- API tokens */

export function generateApiToken(): { token: string; prefix: string; hash: string } {
  const token = randomToken(TOKEN_PREFIX.apiToken);
  // Shown in Settings to tell tokens apart: the prefix and the first characters of the secret.
  return { token, prefix: token.slice(0, TOKEN_PREFIX.apiToken.length + 7), hash: sha256(token) };
}
