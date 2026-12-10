import "server-only";
import { env } from "./env";

/**
 * Public base URL. APP_URL is authoritative in production (OAuth issuer and token audience must
 * not depend on request headers an attacker controls); the request origin is a development fallback.
 */
export function baseUrl(request?: Request): string {
  const configured = env().APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (request) return new URL(request.url).origin;
  return "http://localhost:3000";
}

export function mcpResource(request?: Request): string {
  return `${baseUrl(request)}/api/mcp`;
}

/** The REST API as an OAuth resource (native apps sign in for it, e.g. Ballast for Mac). */
export function apiResource(request?: Request): string {
  return `${baseUrl(request)}/api/v1`;
}
