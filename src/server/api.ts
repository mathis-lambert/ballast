/**
 * JSON API plumbing. Authenticated by bearer tokens with scopes; no cookies, so no CSRF surface.
 * Errors follow RFC 9457 (application/problem+json).
 */
import "server-only";
import { log } from "@/server/log";
import { authenticateBearer } from "./auth/bearer";
import { clearAttempts, clientIp, rateLimited, recordAttempt } from "./auth/rate-limit";
import type { ApiScope } from "./db/schema";
import { english, UserError } from "./errors";
import type { Actor } from "./services/workspace/audit";

export function problem(status: number, title: string, extra: Record<string, unknown> = {}) {
  return Response.json({ type: "about:blank", title, status, ...extra }, { status, headers: { "Content-Type": "application/problem+json" } });
}

export function api<C>(scope: ApiScope, handler: (ctx: { request: Request; actor: Actor; context: C }) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    const ip = clientIp(request.headers);
    const key = `api:${ip}`;
    if (rateLimited(key, 20)) return problem(429, english("errors-api-rate-limited"));
    const found = await authenticateBearer(request.headers.get("authorization"));
    // OAuth access tokens are audience-bound to the MCP endpoint; the REST API takes personal tokens.
    const auth = found?.via === "api_token" ? found : null;
    if (!auth) {
      recordAttempt(key);
      return problem(401, english("errors-api-unauthorized"));
    }
    clearAttempts(key);
    if (!auth.scopes.includes(scope)) return problem(403, english("errors-api-forbidden", { scope }));
    try {
      return await handler({ request, actor: auth.actor, context });
    } catch (error) {
      const known = UserError.from(error);
      if (known) {
        const { error: title, fields } = known.localize(english);
        return problem(known.status, title, fields ? { errors: fields } : {});
      }
      log.error("api error:", (error as Error)?.name);
      return problem(500, english("errors-unexpected"));
    }
  };
}

export async function jsonBody(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new UserError("errors-json-content-type", { status: 415 });
  try {
    return await request.json();
  } catch {
    throw new UserError("errors-json-malformed");
  }
}
