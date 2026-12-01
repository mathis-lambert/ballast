"use server";

import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { env } from "@/server/env";
import { safeEqual } from "@/server/auth/crypto";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/auth/password";
import { clearAttempts, clientIp, rateLimited, recordAttempt } from "@/server/auth/rate-limit";
import { safeNext } from "@/server/safe-redirect";
import { createSession, destroySession, hasAnyUser } from "@/server/auth/session";
import { audit } from "@/server/services/workspace/audit";
import { getI18n } from "@/i18n/server";

export type AuthState = { error?: string } | undefined;

async function clientKey(): Promise<string> {
  const h = await headers();
  return clientIp(h);
}

// Hash of a random password, verified when the email is unknown so timing doesn't reveal accounts.
const DUMMY_HASH = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getI18n();
  const key = `login:${await clientKey()}`;
  // Per-IP limit, plus a global one that IP rotation can't get around (single account).
  if (rateLimited(key) || rateLimited("login:global", 30)) return { error: t("auth-too-many-attempts") };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const [user] = await db().select().from(users).where(eq(users.email, email));
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    recordAttempt(key);
    recordAttempt("login:global");
    return { error: t("auth-login-failed") };
  }
  clearAttempts(key);
  await createSession(user.id);
  await audit(db(), { id: `user:${user.id}` }, "login", "user", user.id);
  redirect(safeNext(form.get("next")) ?? "/");
}


export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}

const setupSchema = z.object({
  token: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  password: z.string(),
});

/** Creates the single admin account. Requires SETUP_TOKEN and only works while no user exists. */
export async function setup(_: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await getI18n();
  const key = `setup:${await clientKey()}`;
  if (rateLimited(key, 5)) return { error: t("auth-too-many-attempts") };
  if (await hasAnyUser()) redirect("/login");
  const expected = env().SETUP_TOKEN;
  if (!expected) return { error: t("auth-setup-token-missing") };
  const parsed = setupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: t("auth-setup-invalid") };
  if (!safeEqual(parsed.data.token, expected)) {
    recordAttempt(key);
    return { error: t("auth-setup-token-mismatch") };
  }
  const problem = passwordProblem(parsed.data.password);
  if (problem) return { error: t(problem) };
  const passwordHash = await hashPassword(parsed.data.password);
  // Table lock: two simultaneous setups can't both create an admin.
  const user = await db().transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE users IN EXCLUSIVE MODE`);
    const [existing] = await tx.select({ id: users.id }).from(users).limit(1);
    if (existing) return null;
    const [created] = await tx
      .insert(users)
      .values({ name: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash })
      .returning();
    return created!;
  });
  if (!user) redirect("/login");
  await audit(db(), { id: `user:${user.id}` }, "setup", "user", user.id);
  await createSession(user.id);
  redirect("/settings?welcome=1");
}
