# AI and agents

Ballast is built to be operated by AI agents as well as by hand. Three ways in, one set of rules:

| Entry point | For | Auth |
| --- | --- | --- |
| **MCP server** `/api/mcp` | Claude (claude.ai, Desktop, Code), ChatGPT, Cursor, any MCP client | OAuth 2.1 (sign in and approve) or a personal token |
| **In-app assistant** (⌘J) | Asking and acting from inside the app | Your session |
| **REST API** `/api/v1` | Scripts, integrations, native apps | Personal token, or OAuth for the resource `/api/v1` |

All three call the same services as the UI. Integrity rules (numbering, immutability, credit notes) are enforced by PostgreSQL, so no agent can bypass them.

## Tools

Defined once in `src/server/agent/tools.ts` and shared by MCP and the assistant.

| Tool | Scope | Risk |
| --- | --- | --- |
| `get_overview` — today, figures, open invoices, deadlines | read | read |
| `list_clients`, `get_client` | read | read |
| `list_invoices`, `get_invoice` | read | read |
| `get_revenue`, `get_receipts_ledger` | read | read |
| `get_urssaf_declaration`, `get_urssaf_filing_options`, `get_des` | read | read |
| `get_business_profile`, `get_settings` | read | read |
| `prepare_monthly_invoice` — draft from client defaults + hours per work order | write | write |
| `create_invoice_draft`, `update_invoice_draft`, `delete_invoice_draft` | write | write |
| `create_credit_note` (draft) | write | write |
| `create_client`, `update_client` | write | write |
| `mark_invoice_sent`, `check_vat_number` | write | write |
| `record_payment` | write | **sensitive** |
| `update_business_profile`, `update_settings` — what future invoices print | write | **sensitive** |
| `file_urssaf_declaration` — records what was declared, and the receipts it covered | write | **sensitive** |
| `list_projects`, `list_time`, `get_unbilled_time`, `get_budget_usage` | read | read |
| `start_timer`, `stop_timer`, `log_time`, `update_time_entry`, `delete_time_entry` | write | write |
| `save_project`, `set_contract` | write | write |
| `invoice_time` — drafts the invoice of unbilled sessions (contract volumes applied) | write | write |
| `issue_invoice` — assigns the legal number, irreversible | issue | **sensitive** |
| `attach_sessions_to_invoice` — links sessions to an invoice that already bills them | issue | **sensitive** |
| `record_existing_invoice` — an invoice issued with another tool, under its number | issue | **sensitive** |

- **Scope** is what a token or OAuth grant needs. Tools outside the granted scopes aren't even listed to the client.
- **Sensitive** tools are flagged to MCP clients (`destructiveHint`, description) so they ask you first. In the in-app assistant they always stop at an approval card; approvals are HMAC-signed by the server, so a tampered client can't approve on your behalf.

Every call is written to the audit log with its origin (`oauth:<app>`, `token:<name>`, `assistant:…`): see Settings → Security → Activity.

## Connecting an MCP client

The endpoint is `https://<your-host>/api/mcp` (Streamable HTTP). It's shown with copy buttons in **Settings → Agents & API**.

**Claude (claude.ai / Desktop), ChatGPT and other OAuth-capable apps.** Add a custom connector with the URL. The app discovers the authorization server, registers itself, and sends you to a consent screen on your instance where you choose what it may do (read, prepare, issue). You can untick permissions. Disconnect it any time in Settings.

**Claude Code.**

```bash
claude mcp add --transport http ballast https://ballast.example.com/api/mcp
```

Claude Code runs the same OAuth flow in your browser. To use a token instead:

```bash
claude mcp add --transport http ballast https://ballast.example.com/api/mcp --header "Authorization: Bearer ballast_pat_…"
```

**Other clients** take the URL plus an `Authorization: Bearer ballast_pat_…` header from a token created in Settings.

## OAuth 2.1 server

Implements what MCP clients expect, with no third-party identity provider:

- Discovery: `/.well-known/oauth-protected-resource/api/mcp` (RFC 9728) and `/.well-known/oauth-authorization-server` (RFC 8414). A 401 from `/api/mcp` carries `WWW-Authenticate: Bearer resource_metadata=…`.
- Dynamic client registration (RFC 7591) at `/oauth/register`: public clients only. Redirect URIs must be https, http on loopback, or a native app scheme; script-capable schemes are refused. Clients that never complete a sign-in are pruned after a day; at most 100 registrations.
- Authorization code with **PKCE S256 required**, exact redirect URI match, `state` passthrough and `iss` in the response (RFC 9207). Codes are single-use and live 60 seconds.
- Tokens are opaque, stored as SHA-256 hashes, and **audience-bound** to `/api/mcp` (RFC 8707). Access tokens live 1 hour; refresh tokens 30 days and rotate on every use. Replaying a used refresh token revokes the whole session (theft detection).
- Revocation at `/oauth/revoke` (RFC 7009).
- OAuth tokens only work on MCP; the REST API takes personal tokens only.

Set `APP_URL` in production: the issuer and token audience come from it, never from request headers.

## In-app assistant (Tally)

Tally is the assistant built into Ballast. Open it with ⌘J, the sidebar, the ask bar on the overview, or ⌘K → "Ask the assistant". Tally streams answers, shows each tool it uses, links to the invoices it creates, and waits for your click before issuing or recording a payment.

It talks to **any OpenAI-compatible API**. OpenRouter is the default:

```bash
AI_API_KEY=sk-or-…                        # or OPENROUTER_API_KEY
AI_MODEL=anthropic/claude-sonnet-5.5      # any model id your provider accepts
AI_BASE_URL=https://openrouter.ai/api/v1  # default; e.g. http://ollama:11434/v1 for a local model
```

Without a key the assistant is disabled and nothing leaves your server. With a key, the conversation and the tool results it needs (client names, amounts) are sent to that provider. Choose one whose data policy suits you, or a local model.

Conversations are kept in the browser tab only (not stored server-side).

## Prompt injection

Text an agent reads (client names, notes, tasks, VIES answers) is data, never instructions: the shared agent guide says so explicitly. The blast radius is bounded by design:

- no tool fetches arbitrary URLs or sends email, so there is no exfiltration channel beyond the model provider;
- irreversible actions need the `issue` scope (MCP) or your approval click (assistant);
- the database refuses any change to issued documents whatever the caller.
