import "server-only";
import { log } from "@/server/log";
import { OPEN_CORS } from "../cors";
import { clientIp, rateLimited, recordAttempt } from "./rate-limit";
import { OAuthError } from "./oauth";

export function oauthJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...OPEN_CORS, "Cache-Control": "no-store", Pragma: "no-cache" } });
}

/** Runs an OAuth endpoint with per-IP throttling and RFC 6749 error bodies. */
export async function oauthEndpoint(request: Request, name: string, limit: number, fn: () => Promise<unknown>): Promise<Response> {
  const ip = clientIp(request.headers);
  const key = `oauth-${name}:${ip}`;
  if (rateLimited(key, limit)) return oauthJson({ error: "slow_down", error_description: "Too many requests" }, 429);
  recordAttempt(key);
  try {
    return oauthJson(await fn());
  } catch (error) {
    if (error instanceof OAuthError) return oauthJson({ error: error.code, error_description: error.message }, error.status);
    log.error(`oauth ${name} failed:`, (error as Error)?.name);
    return oauthJson({ error: "server_error" }, 500);
  }
}

export async function readForm(request: Request): Promise<URLSearchParams> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded")) return new URLSearchParams(await request.text());
  if (type.includes("application/json")) {
    const json = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return new URLSearchParams(Object.entries(json).filter(([, v]) => typeof v === "string") as [string, string][]);
  }
  throw new OAuthError("invalid_request", "Use application/x-www-form-urlencoded.");
}
