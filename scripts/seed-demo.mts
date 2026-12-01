/**
 * Fills a fresh database with a believable year of demo activity, for screenshots, trying the app
 * or developing against realistic data. Loads seed/example.json (business, clients, numbering),
 * then creates invoices, payments, a credit note and DES filings through the regular services,
 * so every legal rule (numbering, immutability, snapshots) applies exactly as in real use.
 *
 *   DATABASE_URL=postgres://… npm run seed:demo
 *
 * Refuses to run on a database that already holds a business profile, clients or invoices.
 * All names, numbers and addresses are fictional. Non-EUR payments carry their euro amount, so
 * no exchange-rate service is called.
 */
import { readFile } from "node:fs/promises";
import { count } from "drizzle-orm";
import { addDays, addMonths, endOfMonth, todayIn } from "../src/core/dates";
import { dec } from "../src/core/money";
import { createDb } from "../src/server/db/client";
import { runMigrations } from "../src/server/db/migrate";
import { businessProfile, clients, invoices } from "../src/server/db/schema";
import { createClient, type Client } from "../src/server/services/clients/clients";
import { desView, markDesFiled } from "../src/server/services/compliance/des";
import {
  createCreditNoteDraft,
  createDraft,
  getLines,
  issueDocument,
  setSent,
  updateDraft,
  type Invoice,
} from "../src/server/services/invoicing/invoices";
import { recordPayment } from "../src/server/services/invoicing/payments";
import { ensureDefaults } from "../src/server/services/workspace/bootstrap";
import { saveBusinessProfile, saveSeries } from "../src/server/services/workspace/settings";
import {
  businessInput,
  clientInput,
  draftInput,
  paymentInput,
  seriesInput,
  type DraftInputData,
} from "../src/server/validation";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const file = process.argv[2] ?? new URL("../seed/example.json", import.meta.url).pathname;

const data = JSON.parse(await readFile(file, "utf8")) as {
  business?: unknown;
  clients?: unknown[];
  series?: unknown[];
};
const actor = { id: "seed" };
const { db, sql } = createDb(url, { max: 1 });

try {
  await runMigrations(db);
  await ensureDefaults(db);

  const [[profiles], [clientRows], [invoiceRows]] = await Promise.all([
    db.select({ n: count() }).from(businessProfile),
    db.select({ n: count() }).from(clients),
    db.select({ n: count() }).from(invoices),
  ]);
  if (profiles!.n + clientRows!.n + invoiceRows!.n > 0) {
    throw new Error("This database already has data. The demo seed only runs on a fresh, empty database.");
  }

  /* ---------------------------------------------- business, clients, numbering */

  await saveBusinessProfile(db, actor, businessInput.parse(data.business));
  const byCountry = new Map<string, Client>();
  for (const raw of data.clients ?? []) {
    const client = await createClient(db, actor, clientInput.parse(raw));
    byCountry.set(client.country, client);
  }
  for (const raw of data.series ?? []) await saveSeries(db, actor, seriesInput.parse(raw));

  const pick = (country: string) => {
    const client = byCountry.get(country);
    if (!client) throw new Error(`seed file has no client in ${country}`);
    return client;
  };
  const acme = pick("US");
  const globex = pick("DE");
  const initech = pick("FR");
  const umbrella = pick("GB");

  /* ---------------------------------------------------------------- timeline */

  const today = todayIn("Europe/Paris");
  const thisMonth = today.slice(0, 7);
  /** Month `k` months before the current one, as YYYY-MM. */
  const month = (k: number) => addMonths(thisMonth, -k);
  const clamp = (date: string) => (date > today ? today : date);

  type Line = DraftInputData["lines"][number];
  interface Plan {
    client: Client;
    issueDate: string;
    periodMonth: string;
    lines: Line[];
    dueDate?: string;
    reference?: string;
    /** "full": paid after `delay` days; "partial": half paid; "none": left open. */
    payment: "full" | "partial" | "none";
    delay?: number;
    /** EUR per unit of the invoice currency, for non-EUR payments (as credited by the bank). */
    eurRate?: string;
    credit?: { hours: string; note: string };
  }

  const hourLine = (client: Client, quantity: string, extra: Partial<Line> = {}): Line => ({
    description: client.defaultDescription ?? "Consulting services",
    workOrder: null,
    tasks: "",
    quantity,
    unit: "hour",
    unitPrice: client.hourlyRate ?? "0",
    ...extra,
  });

  const plans: Plan[] = [];

  // Acme: monthly time and materials in USD, paid ~4 weeks later; last month half paid.
  const acmeHours = ["14", "16.5", "12", "18", "15", "13.5", "17", "16", "11", "15.5", "14"];
  const usdRates = ["0.9312", "0.9248", "0.9195", "0.9127", "0.9083", "0.8964", "0.8871", "0.8790", "0.8702", "0.8655", "0.8613"];
  for (let k = 11; k >= 1; k--) {
    const m = month(k);
    const issueDate = endOfMonth(`${m}-01`);
    const hours = acmeHours[11 - k]!;
    plans.push({
      client: acme,
      issueDate,
      periodMonth: m,
      reference: `PO-${m.replace("-", "")}`,
      lines: [
        hourLine(acme, hours, {
          workOrder: `ACME-${m.replace("-", "")}`,
          tasks: "Checkout API maintenance\nCode review and on-call support",
        }),
      ],
      ...(k === 1
        ? { payment: "partial" as const, dueDate: [addDays(issueDate, 30), addDays(today, 7)].sort()[1] }
        : { payment: "full" as const, delay: 27 }),
      eurRate: usdRates[11 - k]!,
    });
  }

  // Globex: monthly reverse-charge EUR invoices, paid in three weeks; one corrected by a credit note.
  const globexHours = ["8", "10", "12", "9", "11", "10", "7.5", "12", "10", "9", "11"];
  for (let k = 11; k >= 1; k--) {
    const m = month(k);
    plans.push({
      client: globex,
      issueDate: endOfMonth(`${m}-01`),
      periodMonth: m,
      lines: [hourLine(globex, globexHours[11 - k]!, { tasks: "Payments service: event sourcing migration" })],
      payment: k === 1 ? "none" : "full",
      delay: 21,
      ...(k === 4 ? { credit: { hours: "2", note: "Two hours were billed twice in week 3." } } : {}),
    });
  }

  // Initech: day-rate missions every other month, in French; the latest is overdue.
  const initechDays: Record<number, string> = { 10: "3", 8: "4", 6: "2.5", 4: "3", 2: "4" };
  for (const k of [10, 8, 6, 4, 2]) {
    const m = month(k);
    plans.push({
      client: initech,
      issueDate: `${m}-25`,
      periodMonth: m,
      lines: [
        {
          description: "Accompagnement technique : audit et revue d'architecture",
          workOrder: null,
          tasks: "",
          quantity: initechDays[k]!,
          unit: "day",
          unitPrice: "480",
        },
      ],
      payment: k === 2 ? "none" : "full",
      delay: 34,
    });
  }

  // Umbrella: quarterly architecture reviews in GBP, quick payer.
  const umbrellaHours: Record<number, string> = { 10: "24", 7: "30", 4: "28", 1: "20" };
  const gbpRates: Record<number, string> = { 10: "1.1683", 7: "1.1745", 4: "1.1592", 1: "1.1528" };
  for (const k of [10, 7, 4, 1]) {
    const m = month(k);
    plans.push({
      client: umbrella,
      issueDate: endOfMonth(`${m}-01`),
      periodMonth: m,
      lines: [hourLine(umbrella, umbrellaHours[k]!, { tasks: "Quarterly architecture and security review" })],
      payment: "full",
      delay: 9,
      eurRate: gbpRates[k]!,
    });
  }

  plans.sort((a, b) => a.issueDate.localeCompare(b.issueDate));

  /* --------------------------------------------------------- issue and pay */

  const input = (client: Client, plan: Pick<Plan, "issueDate" | "periodMonth" | "lines" | "dueDate" | "reference">) =>
    draftInput.parse({
      clientId: client.id,
      language: client.language,
      issueDate: plan.issueDate,
      serviceDate: endOfMonth(`${plan.periodMonth}-01`),
      periodStart: `${plan.periodMonth}-01`,
      periodEnd: endOfMonth(`${plan.periodMonth}-01`),
      dueDate: plan.dueDate ?? null,
      currency: client.currency,
      reference: plan.reference ?? null,
      taxRegime: client.taxRegime,
      vatRate: client.vatRate,
      paymentTermsDays: client.paymentTermsDays,
      paymentTerms: null,
      notes: null,
      lines: plan.lines,
    });

  const pay = async (invoice: Invoice, amount: string, receivedOn: string, eurRate?: string) => {
    const foreign = invoice.currency !== "EUR";
    await recordPayment(
      db,
      actor,
      invoice.id,
      paymentInput.parse({
        receivedOn,
        amount,
        amountEur: foreign ? dec(amount).times(dec(eurRate ?? "1")).toFixed(2) : null,
        feesEur: foreign ? "2.50" : "0",
        method: "bank_transfer",
        bankReference: `VIR ${invoice.number}`,
        notes: null,
      }),
    );
  };

  let issuedCount = 0;
  let paymentCount = 0;
  for (const plan of plans) {
    const draft = await createDraft(db, actor, input(plan.client, plan));
    const issued = await issueDocument(db, actor, draft.id);
    await setSent(db, actor, issued.id, true);
    issuedCount++;
    let due = dec(issued.total);

    if (plan.credit) {
      // A correction: credit the overbilled hours, dated a few days after the invoice.
      const creditDraft = await createCreditNoteDraft(db, actor, issued.id);
      const lines = await getLines(db, creditDraft.id);
      await updateDraft(db, actor, creditDraft.id, {
        ...input(plan.client, {
          issueDate: addDays(plan.issueDate, 6),
          periodMonth: plan.periodMonth,
          reference: plan.reference,
          lines: lines.map((l) => ({
            description: l.description,
            workOrder: l.workOrder,
            tasks: "",
            quantity: plan.credit!.hours,
            unit: l.unit,
            unitPrice: dec(l.unitPrice).toFixed(),
          })),
        }),
        dueDate: null,
        paymentTermsDays: 0,
        notes: plan.credit.note,
      });
      const credit = await issueDocument(db, actor, creditDraft.id);
      await setSent(db, actor, credit.id, true);
      issuedCount++;
      due = due.plus(dec(credit.total));
    }

    if (plan.payment === "full") {
      await pay(issued, due.toFixed(2), clamp(addDays(plan.issueDate, plan.delay ?? 30)), plan.eurRate);
      paymentCount++;
    } else if (plan.payment === "partial") {
      await pay(issued, due.div(dec("2")).round(2).toFixed(2), clamp(addDays(plan.issueDate, 10)), plan.eurRate);
      paymentCount++;
    }
  }

  // This month's work in progress for Acme, not issued yet.
  await createDraft(
    db,
    actor,
    input(acme, {
      issueDate: endOfMonth(today),
      periodMonth: thisMonth,
      reference: `PO-${thisMonth.replace("-", "")}`,
      lines: [hourLine(acme, "6.5", { workOrder: `ACME-${thisMonth.replace("-", "")}`, tasks: "Checkout API maintenance" })],
    }),
  );

  /* ------------------------------------------------------------------- DES */

  // Intra-EU services (Globex) are declared monthly; mark past periods as filed, leaving the
  // most recent one to do.
  let desCount = 0;
  for (let k = 11; k >= 2; k--) {
    const view = await desView(db, month(k));
    if (view.deadline >= today) continue;
    await markDesFiled(db, actor, { period: month(k), filedAt: addDays(view.deadline, -3), receiptFileId: null, notes: null });
    desCount++;
  }

  console.info(
    `Demo data created: ${byCountry.size} clients, ${issuedCount} issued documents (incl. 1 credit note), 1 draft, ` +
      `${paymentCount} payments, ${desCount} DES filings.`,
  );
} finally {
  await sql.end();
}
