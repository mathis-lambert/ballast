import "server-only";
import { log } from "@/server/log";
import { BRAND } from "@/core/brand";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { db } from "../db/client";
import { agentMessage, english, UserError } from "../errors";
import type { BearerPrincipal } from "../auth/bearer";
import { AGENT_GUIDE, toolsFor } from "./tools";

const VERSION = "1.0.0";

/** A failed tool call as an agent reads it: what went wrong if a person may know, else a pointer to the logs. */
export function toolErrorText(error: unknown): string {
  const known = UserError.from(error);
  if (known) return agentMessage(known);
  log.error("tool failed:", (error as Error)?.name);
  return english("errors-unexpected");
}

/**
 * One server per request (stateless Streamable HTTP): only the tools the token's scopes allow
 * are even listed. Each call re-checks the scope as defence in depth.
 */
export function createMcpServer(principal: BearerPrincipal, base: string): McpServer {
  const server = new McpServer(
    { name: BRAND.slug, title: BRAND.name, version: VERSION },
    { instructions: AGENT_GUIDE, capabilities: { tools: {} } },
  );
  for (const tool of toolsFor(principal.scopes)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.risk === "sensitive" ? `${tool.description} (Sensitive: confirm with the user first.)` : tool.description,
        inputSchema: tool.input,
        annotations: {
          title: tool.title,
          readOnlyHint: tool.risk === "read",
          destructiveHint: tool.risk === "sensitive",
          idempotentHint: tool.risk === "read",
          openWorldHint: tool.name === "check_vat_number",
        },
      },
      async (input: unknown) => {
        if (!principal.scopes.includes(tool.scope)) {
          return { isError: true, content: [{ type: "text" as const, text: `Missing permission: ${tool.scope}` }] };
        }
        try {
          const parsed = tool.input.parse(input ?? {});
          const result = await tool.run({ db: db(), actor: principal.actor, baseUrl: base }, parsed);
          return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
        } catch (error) {
          return { isError: true, content: [{ type: "text" as const, text: toolErrorText(error) }] };
        }
      },
    );
  }
  return server;
}
