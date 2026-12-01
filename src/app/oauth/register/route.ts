import { registerClient } from "@/server/auth/oauth";
import { oauthEndpoint } from "@/server/auth/oauth-http";
import { preflight } from "@/server/cors";

/** Dynamic client registration (RFC 7591). A client can't do anything until the owner approves it. */
export async function POST(request: Request) {
  return oauthEndpoint(request, "register", 20, async () => {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    return registerClient(body ?? {});
  }).then(async (r) => (r.status === 200 ? new Response(r.body, { status: 201, headers: r.headers }) : r));
}
export const OPTIONS = preflight;
