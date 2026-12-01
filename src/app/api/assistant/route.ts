import { getCurrentUser } from "@/server/auth/session";
import { rateLimited, recordAttempt } from "@/server/auth/rate-limit";
import { assistantConfig, runAssistant } from "@/server/agent/assistant";
import { baseUrl } from "@/server/base-url";
import { getI18n } from "@/i18n/server";

export const maxDuration = 120;

function sameOrigin(request: Request): boolean {
  // Route handlers don't get Next's server-action CSRF check: require a same-origin caller.
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host || origin === baseUrl(request);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  const { t, locale } = await getI18n();
  if (!assistantConfig().enabled) return new Response(t("assistant-not-configured-error"), { status: 503 });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return new Response("Unsupported", { status: 415 });

  const key = `assistant:${user.id}`;
  if (rateLimited(key, 40, 60_000)) return new Response(t("assistant-rate-limited"), { status: 429, headers: { "Retry-After": "30" } });
  recordAttempt(key);

  const body = (await request.json().catch(() => null)) as { messages?: unknown; page?: unknown } | null;
  if (!body || !Array.isArray(body.messages) || body.messages.length > 200) return new Response("Bad request", { status: 400 });

  const page = typeof body.page === "string" ? body.page : undefined;
  return runAssistant({ messages: body.messages, actor: { id: `assistant:user:${user.id}` }, baseUrl: baseUrl(request), page, locale, signal: request.signal });
}
