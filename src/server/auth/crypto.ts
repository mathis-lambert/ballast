import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { BRAND } from "@/core/brand";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Prefixes of the secrets the app issues, recognisable in logs and by secret scanners. They are part
 * of every stored token and client id: changing BRAND.slug once tokens exist signs out every API token
 * and connected app.
 */
export const TOKEN_PREFIX = {
  apiToken: `${BRAND.slug}_pat`,
  accessToken: `${BRAND.slug}_oat`,
  refreshToken: `${BRAND.slug}_ort`,
  authCode: `${BRAND.slug}_oac`,
  client: `${BRAND.slug}_cli`,
} as const;

/** The session cookie (with the __Host- prefix on secure deployments, see auth/session.ts). */
export const SESSION_COOKIE = `${BRAND.slug}_session`;

/** An OAuth client id: the client prefix and 32 hex characters. */
export const CLIENT_ID = new RegExp(`^${TOKEN_PREFIX.client}_[a-f0-9]{32}$`);

/** URL-safe random token with a recognisable prefix (TOKEN_PREFIX). */
export function randomToken(prefix: string): string {
  return `${prefix}_${randomBytes(32).toString("base64url")}`;
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** PKCE S256: BASE64URL(SHA256(verifier)) === challenge. */
export function pkceS256(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}
