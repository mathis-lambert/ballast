/**
 * One-time import of a Timeit workspace (the macOS time tracker Ballast replaces), through the
 * REST API of a Ballast instance. Safe to run again: sessions keep their Timeit ids, unchanged ones
 * are skipped and billed ones are never touched.
 *
 *   BALLAST_URL=https://ballast.example.com BALLAST_TOKEN=ballast_pat_… npm run import:timeit -- [--dry-run]
 *     [--db <timeit.sqlite>] [--link-invoices] [--contract-hours 40 --contract-from 2026-10-01 --contract-over ask]
 *
 * The token needs read and write (and issue with --link-invoices). Timeit clients are matched to
 * Ballast clients by name; a missing one stops the import. With --link-invoices, finished billable
 * sessions whose day falls in the service period of an issued invoice of their client are linked
 * to it, so they are never billed twice.
 */
import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    db: { type: "string", default: `${homedir()}/Library/Application Support/Timeit/timeit.sqlite` },
    "link-invoices": { type: "boolean", default: false },
    "contract-hours": { type: "string" },
    "contract-from": { type: "string" },
    "contract-over": { type: "string", default: "ask" },
  },
});
const BASE = process.env.BALLAST_URL?.replace(/\/+$/, "");
const TOKEN = process.env.BALLAST_TOKEN;
if (!BASE || !TOKEN) throw new Error("Set BALLAST_URL and BALLAST_TOKEN.");
const dry = args["dry-run"];

interface TimeitWorkspace {
  profile: { timezone: string };
  clients: { id: string; name: string }[];
  projects: { id: string; clientID: string; name: string; color: string; currency: string; hourlyRate: string; billable: boolean; archived: boolean }[];
  entries: { id: string; projectID: string; title: string; start: string; end: string | null; currency: string; hourlyRate: string; billable: boolean }[];
}

async function call<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, ...(body !== undefined && { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text).data : undefined) as T;
}

const raw = new DatabaseSync(args.db, { readOnly: true }).prepare("select document from workspace").get() as { document: Uint8Array | string };
const workspace = JSON.parse(typeof raw.document === "string" ? raw.document : Buffer.from(raw.document).toString("utf8")) as TimeitWorkspace;
const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: workspace.profile.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
/** "600.0000" and "600" are the same rate: compare decimals without trailing zeros. */
const plain = (v: string) => (v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v);
const colors: Record<string, string> = { coral: "coral", blue: "blue", green: "green", purple: "purple", gold: "gold" };

const clients = await call<{ id: string; legalName: string; displayName: string | null; currency: string; hourlyRate: string | null }[]>("GET", "/clients");
const clientFor = new Map<string, (typeof clients)[number]>();
for (const c of workspace.clients) {
  const match = clients.find((b) => [b.legalName, b.displayName].some((n) => n && n.toLowerCase().startsWith(c.name.toLowerCase())));
  if (!match) throw new Error(`No Ballast client named like "${c.name}". Create it first.`);
  clientFor.set(c.id, match);
  console.log(`client  ${c.name} → ${match.displayName ?? match.legalName}`);
}

// Projects: matched by name within the client, created when missing.
const projectFor = new Map<string, string>();
for (const p of workspace.projects) {
  const client = clientFor.get(p.clientID)!;
  const existing = (await call<{ id: string; name: string }[]>("GET", `/projects?clientId=${client.id}&includeArchived=true`)).find((x) => x.name === p.name);
  const sameRate = client.currency === p.currency && client.hourlyRate !== null && plain(client.hourlyRate) === plain(p.hourlyRate);
  const input = {
    clientId: client.id,
    name: p.name,
    color: colors[p.color] ?? "blue",
    billable: p.billable,
    hourlyRate: sameRate ? null : p.hourlyRate,
    currency: sameRate ? null : p.currency,
    archived: p.archived,
  };
  if (existing) projectFor.set(p.id, existing.id);
  else if (dry) projectFor.set(p.id, `new:${p.name}`);
  else projectFor.set(p.id, (await call<{ id: string }>("POST", "/projects", input)).id);
  console.log(`project ${p.name} ${existing ? "(exists)" : dry ? "(would create)" : "(created)"}`);
}

// Sessions: keep their Timeit id and frozen rate; skip unchanged and billed ones.
const known = new Map<string, { version: number; invoiceId: string | null; title: string; startedAt: string; endedAt: string | null }>();
for (const client of new Set(clientFor.values())) {
  for (const e of await call<{ id: string; version: number; invoiceId: string | null; title: string; startedAt: string; endedAt: string | null }[]>(
    "GET",
    `/time/entries?clientId=${client.id}`,
  )) {
    known.set(e.id.toLowerCase(), e);
  }
}
const counts = { created: 0, updated: 0, unchanged: 0, billed: 0 };
for (const e of [...workspace.entries].sort((a, b) => a.start.localeCompare(b.start))) {
  const id = e.id.toLowerCase();
  const current = known.get(id);
  const body = { projectId: projectFor.get(e.projectID), title: e.title, startedAt: e.start, endedAt: e.end, billable: e.billable, hourlyRate: e.hourlyRate, currency: e.currency };
  if (current?.invoiceId) {
    counts.billed++;
    continue;
  }
  const same = current && current.title === e.title && Date.parse(current.startedAt) === Date.parse(e.start) && (current.endedAt ? Date.parse(current.endedAt) : null) === (e.end ? Date.parse(e.end) : null);
  if (same) {
    counts.unchanged++;
    continue;
  }
  if (!dry) await call("PUT", `/time/entries/${id}`, body, current ? { "If-Match": `"${current.version}"` } : {});
  counts[current ? "updated" : "created"]++;
}
console.log(`sessions ${JSON.stringify(counts)}${dry ? " (dry run: nothing written)" : ""}`);

if (args["contract-hours"]) {
  if (!args["contract-from"]) throw new Error("--contract-from is required with --contract-hours.");
  for (const client of new Set(clientFor.values())) {
    const input = { clientId: client.id, hours: args["contract-hours"], period: "month", startsOn: args["contract-from"], overLimit: args["contract-over"] };
    if (!dry) await call("POST", "/contracts", input);
    console.log(`contract ${args["contract-hours"]} h/month from ${args["contract-from"]} for ${client.displayName ?? client.legalName}${dry ? " (would set)" : ""}`);
  }
}

if (args["link-invoices"]) {
  for (const client of new Set(clientFor.values())) {
    const invoices = await call<{ id: string; number: string | null; kind: string; status: string; periodStart: string | null; periodEnd: string | null }[]>("GET", `/invoices?clientId=${client.id}`);
    const unbilled = await call<{ id: string; startedAt: string }[]>("GET", `/time/entries?clientId=${client.id}&unbilled=true`);
    for (const invoice of invoices.filter((i) => i.kind === "invoice" && i.status !== "draft" && i.periodStart && i.periodEnd)) {
      const ids = unbilled.filter((e) => day(e.startedAt) >= invoice.periodStart! && day(e.startedAt) <= invoice.periodEnd!).map((e) => e.id);
      if (ids.length === 0) continue;
      if (!dry) await call("POST", `/invoices/${invoice.id}/sessions`, { entryIds: ids });
      console.log(`link    ${ids.length} sessions → ${invoice.number} (${invoice.periodStart} to ${invoice.periodEnd})${dry ? " (would link)" : ""}`);
    }
  }
}
