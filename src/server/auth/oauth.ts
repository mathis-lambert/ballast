/**
 * Minimal OAuth 2.1 authorization server for MCP clients.
 *
 * - Dynamic client registration (RFC 7591), public clients only (no client secrets).
 * - Authorization code + PKCE S256 (mandatory), exact redirect URI match.
 * - Resource indicators (RFC 8707): tokens are bound to the MCP endpoint.
 * - Opaque tokens stored as SHA-256 hashes. Access: 1 hour. Refresh: 30 days, rotated on use;
 *   replaying a rotated refresh token revokes the whole family.
 * - The owner approves every client on a consent screen and may narrow the scopes.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { and, count, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { db } from "../db/client";
import { API_SCOPES, oauthClients, oauthCodes, oauthTokens, type ApiScope } from "../db/schema";
import { audit } from "../services/workspace/audit";
import { pkceS256, randomToken, sha256, CLIENT_ID, TOKEN_PREFIX } from "./crypto";

export const ACCESS_TTL_S = 3600;
export const REFRESH_TTL_S = 30 * 86_400;
const CODE_TTL_S = 60;
const MAX_CLIENTS = 100;

export class OAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export function parseScopes(value: string | null | undefined): ApiScope[] {
  const requested = (value ?? "").split(/\s+/).filter(Boolean);
  if (requested.length === 0) return ["read"];
  const valid = requested.filter((s): s is ApiScope => (API_SCOPES as readonly string[]).includes(s));
  if (valid.length !== requested.length) throw new OAuthError("invalid_scope", `Supported scopes: ${API_SCOPES.join(" ")}`);
  return [...new Set(valid)];
}

/** https anywhere, http only on loopback, or a private-use scheme for native apps. */
export function isAllowedRedirectUri(uri: string): boolean {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  // Native apps (RFC 8252): reverse-domain or app schemes, never script-capable ones.
  return /^[a-z][a-z0-9+.-]*:$/.test(url.protocol) && !["javascript:", "data:", "file:", "vbscript:", "blob:", "about:"].includes(url.protocol);
}

export async function registerClient(input: { client_name?: unknown; redirect_uris?: unknown; client_uri?: unknown }) {
  const redirectUris = Array.isArray(input.redirect_uris) ? input.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  if (redirectUris.length === 0 || redirectUris.length > 10) throw new OAuthError("invalid_redirect_uri", "Provide 1 to 10 redirect_uris.");
  const bad = redirectUris.find((u) => u.length > 500 || !isAllowedRedirectUri(u));
  if (bad) throw new OAuthError("invalid_redirect_uri", `Redirect URI not allowed: ${bad.slice(0, 100)}`);
  const name = typeof input.client_name === "string" && input.client_name.trim() ? input.client_name.trim().slice(0, 80) : "Unnamed client";
  const uri = typeof input.client_uri === "string" && /^https:\/\//.test(input.client_uri) ? input.client_uri.slice(0, 200) : null;

  // Registration is open by design (MCP clients self-register); keep it bounded and tidy:
  // clients that never obtained a token are removed after a day.
  await db()
    .delete(oauthClients)
    .where(
      and(
        isNull(oauthClients.lastUsedAt),
        lt(oauthClients.createdAt, new Date(Date.now() - 86_400_000)),
        sql`NOT EXISTS (SELECT 1 FROM oauth_tokens t WHERE t.client_id = oauth_clients.id)`,
      ),
    );
  const [{ total }] = (await db().select({ total: count() }).from(oauthClients)) as [{ total: number }];
  if (total >= MAX_CLIENTS) {
    // Make room by evicting the oldest registrations that never obtained a token; clients the
    // owner approved are never evicted, so a registration flood can't lock them out.
    await db().execute(sql`
      DELETE FROM oauth_clients WHERE id IN (
        SELECT c.id FROM oauth_clients c
        WHERE NOT EXISTS (SELECT 1 FROM oauth_tokens t WHERE t.client_id = c.id)
        ORDER BY c.created_at ASC LIMIT ${total - MAX_CLIENTS + 1}
      )`);
    const [{ remaining }] = (await db().select({ remaining: count() }).from(oauthClients)) as [{ remaining: number }];
    if (remaining >= MAX_CLIENTS) throw new OAuthError("temporarily_unavailable", "Too many connected apps. Disconnect unused ones in Settings.", 503);
  }

  const [row] = await db()
    .insert(oauthClients)
    .values({ id: `${TOKEN_PREFIX.client}_${randomUUID().replace(/-/g, "")}`, name, redirectUris, uri })
    .returning();
  return {
    client_id: row!.id,
    client_name: row!.name,
    redirect_uris: row!.redirectUris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    client_id_issued_at: Math.floor(row!.createdAt.getTime() / 1000),
  };
}

export async function getClientById(clientId: string) {
  if (!CLIENT_ID.test(clientId)) return null;
  const [row] = await db().select().from(oauthClients).where(eq(oauthClients.id, clientId));
  return row ?? null;
}

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: ApiScope[];
  state: string | null;
  resource: string;
}

/**
 * Validates an authorization request. Errors before the redirect URI is trusted must not redirect.
 * A token is for one resource: the MCP endpoint (the default, also when the client names the
 * site itself) or the REST API (`<base>/api/v1`, for native apps).
 */
export async function validateAuthorizeRequest(params: URLSearchParams, base: string): Promise<{ request: AuthorizeRequest; clientName: string }> {
  const client = await getClientById(params.get("client_id") ?? "");
  if (!client) throw new OAuthError("invalid_client", "Unknown client. Register it again from your AI app.");
  const redirectUri = params.get("redirect_uri") ?? "";
  if (!client.redirectUris.includes(redirectUri)) throw new OAuthError("invalid_request", "This redirect URI isn't registered for the client.");
  if (params.get("response_type") !== "code") throw new OAuthError("unsupported_response_type", "Only response_type=code is supported.");
  const codeChallenge = params.get("code_challenge") ?? "";
  if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
    throw new OAuthError("invalid_request", "PKCE with S256 is required.");
  }
  const requested = params.get("resource") ?? `${base}/api/mcp`;
  const resource = requested === base ? `${base}/api/mcp` : requested;
  if (resource !== `${base}/api/mcp` && resource !== `${base}/api/v1`) throw new OAuthError("invalid_target", "Unknown resource.");
  return {
    clientName: client.name,
    request: {
      clientId: client.id,
      redirectUri,
      codeChallenge,
      scopes: parseScopes(params.get("scope")),
      state: params.get("state"),
      resource,
    },
  };
}

export async function issueCode(userId: string, request: AuthorizeRequest): Promise<string> {
  const code = randomToken(TOKEN_PREFIX.authCode);
  await db()
    .insert(oauthCodes)
    .values({
      codeHash: sha256(code),
      clientId: request.clientId,
      userId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      scopes: request.scopes,
      resource: request.resource,
      expiresAt: new Date(Date.now() + CODE_TTL_S * 1000),
    });
  await audit(db(), { id: `user:${userId}` }, "oauth_consent", "oauth_client", request.clientId, { scopes: request.scopes });
  return code;
}

async function mintTokens(input: { clientId: string; userId: string; scopes: ApiScope[]; resource: string; familyId: string }) {
  const access = randomToken(TOKEN_PREFIX.accessToken);
  const refresh = randomToken(TOKEN_PREFIX.refreshToken);
  const now = Date.now();
  await db()
    .insert(oauthTokens)
    .values([
      { kind: "access", tokenHash: sha256(access), ...input, expiresAt: new Date(now + ACCESS_TTL_S * 1000) },
      { kind: "refresh", tokenHash: sha256(refresh), ...input, expiresAt: new Date(now + REFRESH_TTL_S * 1000) },
    ]);
  return {
    access_token: access,
    token_type: "Bearer",
    expires_in: ACCESS_TTL_S,
    refresh_token: refresh,
    scope: input.scopes.join(" "),
  };
}

export async function exchangeCode(form: URLSearchParams) {
  const code = form.get("code") ?? "";
  const clientId = form.get("client_id") ?? "";
  const verifier = form.get("code_verifier") ?? "";
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) throw new OAuthError("invalid_grant", "Invalid code_verifier.");
  // Atomically consume the code: a second use finds nothing.
  const [row] = await db()
    .update(oauthCodes)
    .set({ usedAt: new Date() })
    .where(and(eq(oauthCodes.codeHash, sha256(code)), isNull(oauthCodes.usedAt), gt(oauthCodes.expiresAt, new Date())))
    .returning();
  if (!row) {
    // Replay of a used code: revoke whatever was minted from it (OAuth 2.1 §4.1.3).
    const [used] = await db().select({ familyId: oauthCodes.familyId }).from(oauthCodes).where(eq(oauthCodes.codeHash, sha256(code)));
    if (used?.familyId) await revokeFamily(used.familyId);
    throw new OAuthError("invalid_grant", "The code is invalid, expired or already used.");
  }
  if (row.clientId !== clientId) throw new OAuthError("invalid_grant", "The code was issued to another client.");
  if (row.redirectUri !== (form.get("redirect_uri") ?? "")) throw new OAuthError("invalid_grant", "redirect_uri mismatch.");
  if (pkceS256(verifier) !== row.codeChallenge) throw new OAuthError("invalid_grant", "PKCE verification failed.");
  const resource = form.get("resource");
  if (resource && resource !== row.resource && resource !== row.resource.replace(/\/api\/mcp$/, "")) {
    throw new OAuthError("invalid_target", "Resource mismatch.");
  }
  await db().delete(oauthCodes).where(lt(oauthCodes.expiresAt, new Date(Date.now() - 3_600_000)));
  const familyId = randomUUID();
  await db().update(oauthCodes).set({ familyId }).where(eq(oauthCodes.codeHash, row.codeHash));
  return mintTokens({ clientId: row.clientId, userId: row.userId, scopes: row.scopes, resource: row.resource, familyId });
}

export async function refresh(form: URLSearchParams) {
  const token = form.get("refresh_token") ?? "";
  const clientId = form.get("client_id") ?? "";
  const [row] = await db().select().from(oauthTokens).where(and(eq(oauthTokens.tokenHash, sha256(token)), eq(oauthTokens.kind, "refresh")));
  if (!row || row.clientId !== clientId || row.revokedAt || row.expiresAt < new Date()) {
    throw new OAuthError("invalid_grant", "The refresh token is invalid or expired.");
  }
  // Validate the requested scopes before consuming the token, so a bad request can't burn it.
  const requested = form.get("scope") ? parseScopes(form.get("scope")) : row.scopes;
  if (requested.some((s) => !row.scopes.includes(s))) throw new OAuthError("invalid_scope", "Can't widen scopes on refresh.");
  // Rotation with reuse detection: claim the token atomically.
  const [claimed] = await db()
    .update(oauthTokens)
    .set({ rotatedAt: new Date() })
    .where(and(eq(oauthTokens.id, row.id), isNull(oauthTokens.rotatedAt)))
    .returning();
  if (!claimed) {
    await revokeFamily(row.familyId);
    await audit(db(), { id: `oauth:${clientId}` }, "oauth_refresh_reuse", "oauth_client", clientId);
    throw new OAuthError("invalid_grant", "Refresh token reuse detected: the session was revoked.");
  }
  // Old access tokens of the family stop working once a new pair is issued.
  await db()
    .update(oauthTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(oauthTokens.familyId, row.familyId), eq(oauthTokens.kind, "access"), isNull(oauthTokens.revokedAt)));
  return mintTokens({ clientId: row.clientId, userId: row.userId, scopes: requested, resource: row.resource, familyId: row.familyId });
}

export async function revokeFamily(familyId: string) {
  await db().update(oauthTokens).set({ revokedAt: new Date() }).where(and(eq(oauthTokens.familyId, familyId), isNull(oauthTokens.revokedAt)));
}

/** RFC 7009: always succeeds from the client's point of view. */
export async function revokeToken(token: string) {
  const [row] = await db().select({ familyId: oauthTokens.familyId }).from(oauthTokens).where(eq(oauthTokens.tokenHash, sha256(token)));
  if (row) await revokeFamily(row.familyId);
}

/** Disconnects an app: revokes all its tokens and deletes the client registration. */
export async function disconnectClient(clientId: string) {
  await db().update(oauthTokens).set({ revokedAt: new Date() }).where(and(eq(oauthTokens.clientId, clientId), isNull(oauthTokens.revokedAt)));
  await db().delete(oauthClients).where(eq(oauthClients.id, clientId));
}

export async function connectedClients() {
  const rows = await db()
    .select({
      id: oauthClients.id,
      name: oauthClients.name,
      redirectUris: oauthClients.redirectUris,
      createdAt: oauthClients.createdAt,
      lastUsedAt: oauthClients.lastUsedAt,
      activeTokens: sql<number>`(SELECT count(*)::int FROM oauth_tokens t WHERE t.client_id = oauth_clients.id AND t.kind = 'refresh' AND t.revoked_at IS NULL AND t.rotated_at IS NULL AND t.expires_at > now())`,
      scopes: sql<string[] | null>`(SELECT t.scopes FROM oauth_tokens t WHERE t.client_id = oauth_clients.id AND t.revoked_at IS NULL ORDER BY t.created_at DESC LIMIT 1)`,
    })
    .from(oauthClients)
    .orderBy(sql`${oauthClients.lastUsedAt} DESC NULLS LAST`);
  return rows;
}
