import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateBearer } from "@/server/auth/bearer";
import { clientIp, rateLimited, recordAttempt } from "@/server/auth/rate-limit";
import { createMcpServer } from "@/server/agent/mcp";
import { baseUrl, mcpResource } from "@/server/base-url";
import { preflight, withCors } from "@/server/cors";
import { english } from "@/server/errors";

/**
 * MCP endpoint (Streamable HTTP, stateless, JSON responses). Authenticates with a personal API
 * token or an OAuth access token issued for this resource; a 401 points clients to the OAuth
 * metadata (RFC 9728) so Claude, ChatGPT or Cursor can sign in by themselves.
 */
async function handle(request: Request): Promise<Response> {
  const ip = clientIp(request.headers);
  if (rateLimited(`mcp-auth:${ip}`, 30)) return withCors(new Response(english("errors-api-rate-limited"), { status: 429 }));

  const principal = await authenticateBearer(request.headers.get("authorization"), mcpResource(request));
  if (!principal) {
    recordAttempt(`mcp-auth:${ip}`);
    const metadata = `${baseUrl(request)}/.well-known/oauth-protected-resource/api/mcp`;
    return withCors(
      Response.json(
        { jsonrpc: "2.0", error: { code: -32001, message: "Authentication required" }, id: null },
        {
          status: 401,
          headers: {
            "WWW-Authenticate": `Bearer resource_metadata="${metadata}", error="invalid_token"`,
          },
        },
      ),
    );
  }

  // Per-principal throughput limit (agents can loop).
  const key = `mcp-calls:${principal.actor.id}`;
  if (rateLimited(key, 240, 60_000)) return withCors(new Response("Rate limit exceeded", { status: 429, headers: { "Retry-After": "60" } }));
  recordAttempt(key);

  const server = createMcpServer(principal, baseUrl(request));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return withCors(await transport.handleRequest(request));
  } finally {
    void server.close();
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
export const OPTIONS = preflight;
