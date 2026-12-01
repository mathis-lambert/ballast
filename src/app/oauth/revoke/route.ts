import { revokeToken } from "@/server/auth/oauth";
import { oauthEndpoint, readForm } from "@/server/auth/oauth-http";
import { preflight } from "@/server/cors";

export async function POST(request: Request) {
  return oauthEndpoint(request, "revoke", 60, async () => {
    const form = await readForm(request);
    const token = form.get("token");
    if (token) await revokeToken(token);
    return {};
  });
}
export const OPTIONS = preflight;
