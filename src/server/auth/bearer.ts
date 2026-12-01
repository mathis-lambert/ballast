/**
 * Bearer authentication for machine clients: personal API tokens (ballast_pat_…) created in Settings and
 * OAuth access tokens (ballast_oat_…) issued to MCP clients. Only SHA-256 hashes are stored.
 */
import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { apiTokens, oauthClients, oauthTokens, type ApiScope } from "../db/schema";
import type { Actor } from "../services/workspace/audit";
import { sha256, TOKEN_PREFIX } from "./crypto";

export interface BearerPrincipal {
  actor: Actor;
  scopes: ApiScope[];
  via: "api_token" | "oauth";
  label: string;
}

const TOKEN = new RegExp(`^Bearer\\s+((?:${TOKEN_PREFIX.apiToken}|${TOKEN_PREFIX.accessToken})_[A-Za-z0-9_-]{20,100})$`);

function bearerToken(authorization: string | null): string | null {
  return TOKEN.exec(authorization?.trim() ?? "")?.[1] ?? null;
}

/**
 * @param resource For OAuth tokens: the protected resource they must have been issued for
 *                 (RFC 8707 audience binding). Personal API tokens are valid for the API and MCP.
 */
export async function authenticateBearer(authorization: string | null, resource?: string): Promise<BearerPrincipal | null> {
  const token = bearerToken(authorization);
  if (!token) return null;
  const hash = sha256(token);

  if (token.startsWith(`${TOKEN_PREFIX.apiToken}_`)) {
    const [row] = await db().select().from(apiTokens).where(and(eq(apiTokens.tokenHash, hash), isNull(apiTokens.revokedAt)));
    if (!row) return null;
    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
      await db().update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.id));
    }
    return { actor: { id: `token:${row.name}` }, scopes: row.scopes, via: "api_token", label: row.name };
  }

  const [row] = await db()
    .select({ token: oauthTokens, clientName: oauthClients.name })
    .from(oauthTokens)
    .innerJoin(oauthClients, eq(oauthClients.id, oauthTokens.clientId))
    .where(
      and(
        eq(oauthTokens.tokenHash, hash),
        eq(oauthTokens.kind, "access"),
        isNull(oauthTokens.revokedAt),
        gt(oauthTokens.expiresAt, new Date()),
      ),
    );
  if (!row) return null;
  if (resource && row.token.resource !== resource) return null;
  if (!row.token.lastUsedAt || Date.now() - row.token.lastUsedAt.getTime() > 60_000) {
    await db().update(oauthTokens).set({ lastUsedAt: new Date() }).where(eq(oauthTokens.id, row.token.id));
    await db().update(oauthClients).set({ lastUsedAt: new Date() }).where(eq(oauthClients.id, row.token.clientId));
  }
  return { actor: { id: `oauth:${row.clientName}` }, scopes: row.token.scopes, via: "oauth", label: row.clientName };
}
