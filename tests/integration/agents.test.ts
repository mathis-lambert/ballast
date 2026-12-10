import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { TEST_URL, createTestDb, seedBasics, type TestDb } from "../support/db";
import { users } from "@/server/db/schema";

const BASE = "http://localhost:3000";
const RESOURCE = `${BASE}/api/mcp`;

describe.skipIf(!TEST_URL)("agents: OAuth and MCP (PostgreSQL)", () => {
  let t: TestDb;
  let userId: string;
  let clientId: string;
  let oauth: typeof import("@/server/auth/oauth");
  let bearer: typeof import("@/server/auth/bearer");

  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  beforeAll(async () => {
    t = await createTestDb();
    process.env.DATABASE_URL = t.url;
    await seedBasics(t.db);
    const [u] = await t.db.insert(users).values({ email: "owner@example.test", name: "Owner", passwordHash: "x" }).returning();
    userId = u!.id;
    oauth = await import("@/server/auth/oauth");
    bearer = await import("@/server/auth/bearer");
  });
  afterAll(async () => {
    const { db } = await import("@/server/db/client");
    await (db() as unknown as { $client: { end: () => Promise<void> } }).$client?.end?.();
    await t?.drop();
  });

  it("validates redirect URIs", () => {
    expect(oauth.isAllowedRedirectUri("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(oauth.isAllowedRedirectUri("http://127.0.0.1:33418/callback")).toBe(true);
    expect(oauth.isAllowedRedirectUri("cursor://anysphere.cursor-mcp/oauth/callback")).toBe(true);
    expect(oauth.isAllowedRedirectUri("http://evil.example/callback")).toBe(false);
    expect(oauth.isAllowedRedirectUri("javascript:alert(1)")).toBe(false);
    expect(oauth.isAllowedRedirectUri("https://x.example/cb#frag")).toBe(false);
  });

  it("registers a public client", async () => {
    const reg = await oauth.registerClient({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] });
    clientId = reg.client_id;
    expect(reg.token_endpoint_auth_method).toBe("none");
    await expect(oauth.registerClient({ redirect_uris: ["http://evil.example/cb"] })).rejects.toThrow(/not allowed/);
  });

  it("requires PKCE S256 and a registered redirect URI", async () => {
    const base = {
      client_id: clientId,
      redirect_uri: "https://claude.ai/api/mcp/auth_callback",
      response_type: "code",
      code_challenge: challenge,
      code_challenge_method: "S256",
      scope: "read write",
    };
    await expect(oauth.validateAuthorizeRequest(new URLSearchParams({ ...base, code_challenge_method: "plain" }), BASE)).rejects.toThrow(/PKCE/);
    await expect(oauth.validateAuthorizeRequest(new URLSearchParams({ ...base, redirect_uri: "https://claude.ai/other" }), BASE)).rejects.toThrow(
      /redirect URI/,
    );
    await expect(oauth.validateAuthorizeRequest(new URLSearchParams({ ...base, scope: "admin" }), BASE)).rejects.toThrow(/scopes/);
    const ok = await oauth.validateAuthorizeRequest(new URLSearchParams(base), BASE);
    expect(ok.request.scopes).toEqual(["read", "write"]);
    expect(ok.request.resource).toBe(RESOURCE);
    // A native app signs in for the REST API; any other resource is refused.
    const api = await oauth.validateAuthorizeRequest(new URLSearchParams({ ...base, resource: `${BASE}/api/v1` }), BASE);
    expect(api.request.resource).toBe(`${BASE}/api/v1`);
    await expect(oauth.validateAuthorizeRequest(new URLSearchParams({ ...base, resource: "https://other.example/api/v1" }), BASE)).rejects.toThrow(/resource/);
  });

  let refreshToken = "";
  let accessToken = "";

  it("exchanges a single-use code with the right verifier", async () => {
    const code = await oauth.issueCode(userId, {
      clientId,
      redirectUri: "https://claude.ai/api/mcp/auth_callback",
      codeChallenge: challenge,
      scopes: ["read"],
      state: null,
      resource: RESOURCE,
    });
    const form = (v: string) =>
      new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_verifier: v });
    await expect(oauth.exchangeCode(form(randomBytes(32).toString("base64url")))).rejects.toThrow(/PKCE/);
    // The failed attempt consumed the code: a correct retry is refused too.
    await expect(oauth.exchangeCode(form(verifier))).rejects.toThrow(/already used/);

    const code2 = await oauth.issueCode(userId, {
      clientId,
      redirectUri: "https://claude.ai/api/mcp/auth_callback",
      codeChallenge: challenge,
      scopes: ["read"],
      state: null,
      resource: RESOURCE,
    });
    const tokens = await oauth.exchangeCode(
      new URLSearchParams({ grant_type: "authorization_code", code: code2, client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_verifier: verifier }),
    );
    expect(tokens.access_token).toMatch(/^ballast_oat_/);
    expect(tokens.scope).toBe("read");
    accessToken = tokens.access_token;
    refreshToken = tokens.refresh_token;
  });

  it("binds access tokens to the MCP resource", async () => {
    const ok = await bearer.authenticateBearer(`Bearer ${accessToken}`, RESOURCE);
    expect(ok?.scopes).toEqual(["read"]);
    expect(await bearer.authenticateBearer(`Bearer ${accessToken}`, "https://other.example/api/mcp")).toBeNull();
    expect(await bearer.authenticateBearer("Bearer ballast_oat_notarealtokenatallxxxxxxxx", RESOURCE)).toBeNull();
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const next = await oauth.refresh(new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId }));
    expect(await bearer.authenticateBearer(`Bearer ${accessToken}`, RESOURCE)).toBeNull(); // old access revoked
    expect(await bearer.authenticateBearer(`Bearer ${next.access_token}`, RESOURCE)).not.toBeNull();
    await expect(oauth.refresh(new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: clientId }))).rejects.toThrow(/reuse/);
    expect(await bearer.authenticateBearer(`Bearer ${next.access_token}`, RESOURCE)).toBeNull(); // whole family revoked
    await expect(
      oauth.refresh(new URLSearchParams({ grant_type: "refresh_token", refresh_token: next.refresh_token, client_id: clientId, scope: "read issue" })),
    ).rejects.toThrow();
  });

  it("revokes tokens minted from a code that is replayed", async () => {
    const issue = () =>
      oauth.issueCode(userId, { clientId, redirectUri: "https://claude.ai/api/mcp/auth_callback", codeChallenge: challenge, scopes: ["read"], state: null, resource: RESOURCE });
    const code = await issue();
    const form = new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_verifier: verifier });
    const tokens = await oauth.exchangeCode(form);
    expect(await bearer.authenticateBearer(`Bearer ${tokens.access_token}`, RESOURCE)).not.toBeNull();
    await expect(oauth.exchangeCode(form)).rejects.toThrow(/already used/);
    expect(await bearer.authenticateBearer(`Bearer ${tokens.access_token}`, RESOURCE)).toBeNull();
  });

  it("doesn't burn a refresh token on an invalid scope request", async () => {
    const code = await oauth.issueCode(userId, { clientId, redirectUri: "https://claude.ai/api/mcp/auth_callback", codeChallenge: challenge, scopes: ["read"], state: null, resource: RESOURCE });
    const tokens = await oauth.exchangeCode(
      new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", code_verifier: verifier }),
    );
    await expect(oauth.refresh(new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId, scope: "issue" }))).rejects.toThrow(/widen/);
    const ok = await oauth.refresh(new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId }));
    expect(ok.access_token).toMatch(/^ballast_oat_/);
  });

  it("asks for approval in the assistant before changing existing data", async () => {
    const { APPROVAL_REQUIRED } = await import("@/server/agent/assistant");
    expect(Object.keys(APPROVAL_REQUIRED).sort()).toEqual(
      [
        "attach_sessions_to_invoice",
        "delete_invoice_draft",
        "file_urssaf_declaration",
        "issue_invoice",
        "mark_invoice_sent",
        "record_existing_invoice",
        "record_payment",
        "update_business_profile",
        "update_client",
        "update_invoice_draft",
        "update_settings",
      ].sort(),
    );
  });

  it("lists connected apps and disconnects them", async () => {
    const apps = await oauth.connectedClients();
    const app = apps.find((a) => a.id === clientId)!;
    expect(app.name).toBe("Claude");
    await oauth.disconnectClient(clientId);
    expect((await oauth.connectedClients()).some((a) => a.id === clientId)).toBe(false);
  });

  it("lists only the tools a token's scopes allow, and runs them", async () => {
    const { createMcpServer } = await import("@/server/agent/mcp");
    const connect = async (scopes: ("read" | "write" | "issue")[]) => {
      const server = createMcpServer({ actor: { id: "test" }, scopes, via: "api_token", label: "test" }, "http://localhost:3000");
      const [a, b] = InMemoryTransport.createLinkedPair();
      const client = new Client({ name: "test", version: "1" });
      await Promise.all([server.connect(a), client.connect(b)]);
      return client;
    };
    const reader = await connect(["read"]);
    const names = (await reader.listTools()).tools.map((x) => x.name);
    expect(names).toContain("list_invoices");
    expect(names).not.toContain("prepare_monthly_invoice");
    expect(names).not.toContain("issue_invoice");

    const writer = await connect(["read", "write"]);
    const clients = await writer.callTool({ name: "list_clients", arguments: {} });
    const [client] = JSON.parse((clients.content as { text: string }[])[0]!.text) as { id: string }[];
    const draft = await writer.callTool({
      name: "prepare_monthly_invoice",
      arguments: { clientId: client!.id, month: "2026-11", lines: [{ workOrder: "Ellie", hours: "34.11", tasks: ["Router"] }] },
    });
    expect(draft.isError).toBeFalsy();
    const parsed = JSON.parse((draft.content as { text: string }[])[0]!.text);
    expect(parsed.state).toBe("draft");
    expect(parsed.totals.total).toBe("20466.00");

    const bad = await writer.callTool({ name: "get_invoice", arguments: { invoiceId: "not-a-uuid" } });
    expect(bad.isError).toBe(true);
  });
});
