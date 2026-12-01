import { exchangeCode, OAuthError, refresh } from "@/server/auth/oauth";
import { oauthEndpoint, readForm } from "@/server/auth/oauth-http";
import { preflight } from "@/server/cors";

export async function POST(request: Request) {
  return oauthEndpoint(request, "token", 60, async () => {
    const form = await readForm(request);
    const grant = form.get("grant_type");
    if (grant === "authorization_code") return exchangeCode(form);
    if (grant === "refresh_token") return refresh(form);
    throw new OAuthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
  });
}
export const OPTIONS = preflight;
