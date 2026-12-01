import "server-only";
import { BRAND } from "@/core/brand";
import { API_SCOPES } from "../db/schema";
import { baseUrl, mcpResource } from "../base-url";

/** RFC 9728 protected resource metadata for the MCP endpoint. */
export function protectedResourceMetadata(request: Request) {
  return {
    resource: mcpResource(request),
    authorization_servers: [baseUrl(request)],
    scopes_supported: [...API_SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: BRAND.name,
  };
}

/** RFC 8414 authorization server metadata. */
export function authorizationServerMetadata(request: Request) {
  const base = baseUrl(request);
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    revocation_endpoint: `${base}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...API_SCOPES],
    authorization_response_iss_parameter_supported: true,
  };
}
