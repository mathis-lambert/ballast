import { authorizationServerMetadata } from "@/server/auth/oauth-metadata";
import { OPEN_CORS, preflight } from "@/server/cors";

export function GET(request: Request) {
  return Response.json(authorizationServerMetadata(request), { headers: { ...OPEN_CORS, "Cache-Control": process.env.APP_URL ? "public, max-age=3600" : "no-store" } });
}
export const OPTIONS = preflight;
