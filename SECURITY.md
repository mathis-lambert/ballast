# Security policy

Ballast stores invoices, client details, bank details and API credentials. Vulnerability reports are welcome and taken seriously.

## Supported versions

Only the latest release (and the `main` branch) receives security fixes. Upgrade before reporting if you can.

| Version | Supported |
| --- | --- |
| Latest release | Yes |
| Older releases | No |

## Reporting a vulnerability

Report privately through GitHub: open the repository's **Security** tab and click **Report a vulnerability** (private security advisory). Do not open a public issue, discussion or pull request for a vulnerability.

Please include:

- what an attacker can do, and under which conditions (authenticated or not, network position, configuration);
- steps or a proof of concept, against a local instance with demo data (`npm run seed:demo`), never someone else's server;
- the version or commit you tested.

You can expect an acknowledgement within a few days, and updates as the fix progresses. Once a fix is released, the advisory is published with credit to you unless you prefer otherwise.

## Scope

In scope: authentication and sessions, OAuth and MCP authorization, API tokens and scopes, the assistant's tool approvals and prompt-injection boundaries, invoice immutability and numbering integrity, file access, and anything that leaks personal or financial data.

Out of scope: vulnerabilities that need a compromised server or database, missing hardening on deployments that ignore [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (for example exposing the app without HTTPS), and reports from automated scanners without a demonstrated impact.

The security model of the AI features is described in [docs/AI.md](docs/AI.md).
