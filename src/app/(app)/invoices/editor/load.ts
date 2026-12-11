import "server-only";
import { dec } from "@/core/money";
import { todayIn } from "@/core/dates";
import type { DbOrTx } from "@/server/db/client";
import { clientLabel, listClients, toClientProfile } from "@/server/services/clients/clients";
import { getBusinessProfile, getPreferences, toBusinessInput } from "@/server/services/workspace/settings";
import type { Invoice, InvoiceLine } from "@/server/services/invoicing/invoices";
import { unbilledTime, type UnbilledByClient } from "@/server/services/time/reports";
import type { EditorClient, EditorState } from "./invoice-editor";

/** Data the editor needs. `keepClientId` keeps a draft's client listed even if archived since. */
export async function editorContext(db: DbOrTx, keepClientId?: string) {
  const [all, business, prefs, unbilled] = await Promise.all([listClients(db, { includeArchived: true }), getBusinessProfile(db), getPreferences(db), unbilledTime(db)]);
  const clients = all.filter((c) => !c.archivedAt || c.id === keepClientId);
  return {
    clients: clients.map<EditorClient>((c) => ({
      id: c.id,
      name: clientLabel(c),
      profile: toClientProfile(c),
      currency: c.currency,
      hourlyRate: c.hourlyRate ? dec(c.hourlyRate).toFixed() : null,
      language: c.language,
      taxRegime: c.taxRegime,
      vatRate: dec(c.vatRate).toFixed(),
      paymentTermsDays: c.paymentTermsDays,
      defaultDescription: c.defaultDescription,
      timesheetAnnex: c.timesheetAnnex,
      unbilled: pickUnbilled(unbilled.find((u) => u.clientId === c.id)),
    })),
    business: business ? toBusinessInput(business) : null,
    mentions: prefs.legalMentions,
    today: todayIn(prefs.timezone),
  };
}

function pickUnbilled(u: UnbilledByClient | undefined) {
  return u ? { hours: u.hours, from: u.from, to: u.to } : null;
}

let k = 0;
export function stateFromInvoice(inv: Invoice, lines: InvoiceLine[]): EditorState {
  return {
    clientId: inv.clientId,
    language: inv.language,
    issueDate: inv.issueDate,
    serviceDate: inv.serviceDate ?? "",
    periodStart: inv.periodStart ?? "",
    periodEnd: inv.periodEnd ?? "",
    dueDate: inv.dueDate ?? "",
    currency: inv.currency,
    reference: inv.reference ?? "",
    taxRegime: inv.taxRegime,
    vatRate: dec(inv.vatRate).toFixed(),
    paymentTermsDays: inv.paymentTermsDays,
    paymentTerms: inv.paymentTerms ?? "",
    notes: inv.notes ?? "",
    includeTimesheet: inv.includeTimesheet,
    lines: lines.map((l) => ({
      key: `s${++k}`,
      description: l.description,
      workOrder: l.workOrder ?? "",
      tasks: l.tasks,
      quantity: dec(l.quantity).toFixed(),
      unit: l.unit,
      unitPrice: dec(l.unitPrice).toFixed(),
    })),
  };
}

export function stateFromDefaults(d: {
  clientId: string;
  language: "en" | "fr";
  issueDate: string;
  serviceDate: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  currency: string;
  taxRegime: EditorState["taxRegime"];
  vatRate: string;
  paymentTermsDays: number;
  lines: { description: string; quantity: string; unit: "hour" | "day" | "unit"; unitPrice: string }[];
}): EditorState {
  return {
    ...d,
    vatRate: dec(d.vatRate).toFixed(),
    reference: "",
    paymentTerms: "",
    notes: "",
    includeTimesheet: false,
    lines: d.lines.map((l) => ({ ...l, key: `s${++k}`, workOrder: "", tasks: "" })),
  };
}
