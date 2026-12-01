/**
 * Generative UI for the in-app assistant: one `show` tool whose input is a small catalog of
 * blocks. The model picks what to show and passes ids; every figure, name and status is read
 * from the database here, so the panel never displays a number the model typed itself.
 *
 * The same zod schema is the tool's JSON schema (what the model reads), the validation, and the
 * source of the client types (`ShowInput`, `ShowOutput`).
 */
import { z } from "zod";
import type { ThresholdState } from "@/core/compliance/thresholds";
import { estimateContributions } from "@/core/compliance/urssaf";
import { INVOICE_STATUSES, isOpen } from "@/core/invoice/status";
import { sum } from "@/core/money";
import { todayIn } from "@/core/dates";
import type { DbOrTx } from "../db/client";
import { clientLabel, clientStats, getClient } from "../services/clients/clients";
import { getInvoiceDetail, listInvoices, type InvoiceListItem } from "../services/invoicing/invoices";
import { monthlyFigures, upcomingDeadlines, urssafSummary } from "../services/compliance/revenue";
import { getPreferences } from "../services/workspace/settings";
import { thresholdReport } from "../services/compliance/thresholds";

const id = z.uuid();
const year = z.string().regex(/^\d{4}$/);
/** In-app links only: a path like /invoices/…, never another site. */
const appPath = z.string().max(200).regex(/^\/(?!\/)[\w\-./?=&%]*$/, "An app path, like /invoices");

const block = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("invoices"),
      ids: z.array(id).max(12).optional(),
      status: z.enum([...INVOICE_STATUSES, "open"]).optional(),
      clientId: id.optional(),
    })
    .describe("A list of invoices: give ids from a tool result, or a status (\"open\" = awaiting payment) and/or a clientId."),
  z.object({ type: z.literal("invoice"), id }).describe("One invoice or credit note with its lines, total and status."),
  z.object({ type: z.literal("client"), id }).describe("A client card: billing details, what they owe, how fast they pay."),
  z.object({ type: z.literal("figures"), year: year.optional() }).describe("Key figures of a year: received, invoiced, awaiting payment, contributions, VAT franchise."),
  z.object({ type: z.literal("months"), year: year.optional() }).describe("A month-by-month chart of invoiced and received revenue."),
  z
    .object({ type: z.literal("urssaf"), period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/) })
    .describe("An URSSAF declaration (YYYY-MM or YYYY-Qn): revenue to declare, contributions line by line, deadline, filed or not."),
  z.object({ type: z.literal("deadlines") }).describe("Upcoming declarations and due invoices."),
  z
    .object({ type: z.literal("note"), tone: z.enum(["info", "warn", "ok"]), text: z.string().min(1).max(280) })
    .describe("A short highlighted remark: a warning, a reminder. No figures that a block can show."),
  z
    .object({ type: z.literal("links"), items: z.array(z.object({ label: z.string().min(1).max(40), href: appPath })).min(1).max(4) })
    .describe("Buttons to pages of the app, e.g. the invoice to review or Settings."),
  z
    .object({ type: z.literal("replies"), items: z.array(z.string().min(1).max(80)).min(1).max(4) })
    .describe("Likely next requests the user can send with one click, written as the user would say them."),
]);

export const showInputSchema = z.object({ blocks: z.array(block).min(1).max(6) });
export type ShowInput = z.infer<typeof showInputSchema>;
type ShowBlock = ShowInput["blocks"][number];

export const SHOW_DESCRIPTION =
  "Show interface blocks under your written answer (lists, an invoice, a client, figures, a chart, an URSSAF declaration, deadlines, links, suggested replies). " +
  "Pass ids or periods; the app fills in all data. Call it at most once, after your text: blocks support the answer, they never replace it.";

type InvoiceRow = Pick<InvoiceListItem, "id" | "number" | "kind" | "status" | "clientName" | "issueDate" | "dueDate" | "currency" | "total" | "outstanding">;

export type ShownBlock =
  | { type: "invoices"; items: InvoiceRow[]; more: number }
  | {
      type: "invoice";
      invoice: InvoiceRow & {
        periodStart: string | null;
        periodEnd: string | null;
        lines: { description: string; quantity: string; unit: string; amount: string }[];
        extraLines: number;
      };
    }
  | {
      type: "client";
      client: {
        id: string;
        name: string;
        country: string;
        currency: string;
        hourlyRate: string | null;
        termsDays: number;
        outstanding: Record<string, string>;
        overdue: number;
        avgDaysToPay: number | null;
        invoices: number;
        lastInvoiceDate: string | null;
      };
    }
  | {
      type: "figures";
      year: string;
      received: string;
      invoiced: string;
      contributions: string;
      awaiting: Record<string, string>;
      franchise: { limit: string; share: number; state: ThresholdState } | null;
    }
  | { type: "months"; year: string; months: { month: string; invoiced: string; received: string }[] }
  | {
      type: "urssaf";
      period: string;
      revenue: string;
      revenueRounded: string;
      fees: string;
      items: { label: string; rate: string; amount: string }[];
      total: string;
      deadline: string;
      filedOn: string | null;
    }
  | { type: "deadlines"; items: { label: string; date: string; href: string; kind: string; detail?: string }[] }
  | Extract<ShowBlock, { type: "note" | "links" | "replies" }>;

export type ShowOutput = { blocks: ShownBlock[] } | { error: string };

const row = (i: InvoiceRow): InvoiceRow => ({
  id: i.id,
  number: i.number,
  kind: i.kind,
  status: i.status,
  clientName: i.clientName,
  issueDate: i.issueDate,
  dueDate: i.dueDate,
  currency: i.currency,
  total: i.total,
  outstanding: i.outstanding,
});

/** What the blocks of one `show` call share: read once, whatever the number of blocks. */
interface Shared {
  thisYear: string;
  prefs: Awaited<ReturnType<typeof getPreferences>>;
  invoices: () => Promise<InvoiceListItem[]>;
}

async function resolve(db: DbOrTx, b: ShowBlock, { thisYear, prefs, invoices }: Shared): Promise<ShownBlock | null> {
  switch (b.type) {
    case "invoices": {
      const all = (await invoices()).filter((i) => !b.clientId || i.clientId === b.clientId);
      const picked = b.ids?.length
        ? b.ids.map((x) => all.find((i) => i.id === x)).filter((i): i is InvoiceListItem => Boolean(i))
        : all.filter((i) => (b.status === "open" ? i.kind === "invoice" && isOpen(i.status) : !b.status || i.status === b.status));
      return picked.length ? { type: "invoices", items: picked.slice(0, 8).map(row), more: Math.max(0, picked.length - 8) } : null;
    }
    case "invoice": {
      const d = await getInvoiceDetail(db, b.id).catch(() => null);
      if (!d) return null;
      const lines = d.lines.map((l) => ({ description: l.workOrder || l.description, quantity: l.quantity, unit: l.unit, amount: l.amount }));
      return {
        type: "invoice",
        invoice: {
          ...row({ ...d.invoice, status: d.status, clientName: clientLabel(d.client), outstanding: d.outstanding }),
          periodStart: d.invoice.periodStart,
          periodEnd: d.invoice.periodEnd,
          lines: lines.slice(0, 5),
          extraLines: Math.max(0, lines.length - 5),
        },
      };
    }
    case "client": {
      const [c, stats] = await Promise.all([getClient(db, b.id).catch(() => null), clientStats(db, thisYear, b.id)]);
      const s = stats.get(b.id);
      if (!c || !s) return null;
      return {
        type: "client",
        client: {
          id: c.id,
          name: clientLabel(c),
          country: c.country,
          currency: c.currency,
          hourlyRate: c.hourlyRate,
          termsDays: c.paymentTermsDays,
          outstanding: s.outstanding,
          overdue: s.overdue,
          avgDaysToPay: s.avgDaysToPay,
          invoices: s.invoices,
          lastInvoiceDate: s.lastInvoiceDate,
        },
      };
    }
    case "figures": {
      const y = b.year ?? thisYear;
      const [figures, all] = await Promise.all([monthlyFigures(db, y), invoices()]);
      const received = sum(figures.map((f) => f.receivedEur)).toFixed(2);
      const invoiced = sum(figures.map((f) => f.invoicedEur)).toFixed(2);
      const report = await thresholdReport(db, Number(y), { received, invoiced });
      const awaiting: Record<string, string> = {};
      for (const i of all.filter((x) => x.kind === "invoice" && isOpen(x.status))) awaiting[i.currency] = sum([awaiting[i.currency] ?? "0", i.outstanding]).toFixed(2);
      const vat = report?.readings.find((r) => r.id === "vat_franchise");
      return {
        type: "figures",
        year: y,
        received,
        invoiced,
        contributions: estimateContributions(received, prefs.contributionRates).total,
        awaiting,
        franchise: vat?.limit ? { limit: vat.limit, share: vat.share, state: vat.state } : null,
      };
    }
    case "months": {
      const y = b.year ?? thisYear;
      const figures = await monthlyFigures(db, y);
      return { type: "months", year: y, months: figures.map((f) => ({ month: f.month, invoiced: f.invoicedEur, received: f.receivedEur })) };
    }
    case "urssaf": {
      const u = await urssafSummary(db, b.period);
      return {
        type: "urssaf",
        period: u.period,
        revenue: u.revenueEur,
        revenueRounded: u.revenueRounded,
        fees: u.feesEur,
        items: u.estimate.items.map(({ label, rate, amount }) => ({ label, rate, amount })),
        total: u.estimate.total,
        deadline: u.deadline,
        filedOn: u.declared?.filedAt ?? null,
      };
    }
    case "deadlines": {
      const items = (await upcomingDeadlines(db)).filter((d) => !d.done).slice(0, 6);
      return items.length ? { type: "deadlines", items: items.map((d) => ({ label: d.label, date: d.date, href: d.href, kind: d.kind, detail: d.detail })) } : null;
    }
    default:
      return b;
  }
}

/** Fills the blocks with data; blocks pointing at nothing (unknown ids, empty lists) are dropped. */
export async function resolveShow(db: DbOrTx, input: ShowInput): Promise<ShowOutput> {
  const prefs = await getPreferences(db);
  let all: Promise<InvoiceListItem[]> | undefined;
  const shared: Shared = { thisYear: todayIn(prefs.timezone).slice(0, 4), prefs, invoices: () => (all ??= listInvoices(db)) };
  const blocks = (await Promise.all(input.blocks.map((b) => resolve(db, b, shared)))).filter((b): b is ShownBlock => b !== null);
  return blocks.length ? { blocks } : { error: "Nothing to show: the ids matched nothing. Answer in words instead." };
}
