import { eq, inArray, sql } from "drizzle-orm";
import { aggregateDes, chargeableOn, desDeadline, desPeriodOf, type DesSourceDocument, type DesSummary } from "@/core/compliance/des";
import { REGIME_RULES } from "@/core/tax/regimes";
import type { DbOrTx } from "../../db/client";
import { desDeclarations, invoices } from "../../db/schema";
import { UserError } from "../../errors";
import { audit, type Actor } from "../workspace/audit";
import { ecbRateOn } from "../invoicing/fx";
import { getPreferences } from "../workspace/settings";

/**
 * Issued documents reported in the DES, with what the declaration needs: the buyer from the
 * issued document (not the whole snapshot) and the ECB rate of each chargeability date, each
 * (currency, date) resolved once. `periods` limits them to those months.
 */
async function desSources(db: DbOrTx, periods?: string[]): Promise<DesSourceDocument[]> {
  const rows = await db
    .select({
      id: invoices.id,
      number: invoices.number,
      kind: invoices.kind,
      regime: invoices.taxRegime,
      currency: invoices.currency,
      subtotal: invoices.subtotal,
      serviceDate: invoices.serviceDate,
      periodEnd: invoices.periodEnd,
      issueDate: invoices.issueDate,
      buyerName: sql<string>`${invoices.snapshot}->'buyer'->>'name'`,
      buyerVat: sql<string | null>`${invoices.snapshot}->'buyer'->>'vatNumber'`,
    })
    .from(invoices)
    .where(eq(invoices.state, "issued"));
  const wanted = periods && new Set(periods);
  const relevant = rows.filter((r) => REGIME_RULES[r.regime].reportedInDes && (!wanted || wanted.has(desPeriodOf(chargeableOn(r)))));

  const rates = new Map<string, Promise<{ rate: string; rateDate: string } | null>>();
  const rateOn = (currency: string, date: string) => {
    const key = `${currency}:${date}`;
    if (!rates.has(key)) rates.set(key, ecbRateOn(db, currency, date).catch(() => null));
    return rates.get(key)!;
  };
  return Promise.all(
    relevant.map(async (inv) => {
      const date = chargeableOn(inv);
      const rate = await rateOn(inv.currency, date);
      return {
        documentId: inv.id,
        number: inv.number!,
        kind: inv.kind,
        customerName: inv.buyerName,
        customerVatNumber: inv.buyerVat ?? "",
        chargeableOn: date,
        currency: inv.currency,
        amount: inv.subtotal,
        ecbRate: rate?.rate ?? null,
        ecbRateDate: rate?.rateDate ?? null,
      };
    }),
  );
}

export interface DesView {
  period: string;
  deadline: string;
  /** Live computation from current documents. */
  computed: DesSummary;
  /** What was saved/filed, if anything. Filed figures are frozen. */
  saved: typeof desDeclarations.$inferSelect | null;
  /** True when the filed figures differ from the current documents (a correction may be needed). */
  drift: boolean;
}

const fingerprint = (s: DesSummary) => JSON.stringify(s.lines.map((l) => [l.customerVatNumber, l.valueEur]));

/**
 * DES views for `periods`, or for every month with intra-EU services (latest first) when omitted.
 * Two queries whatever the number of months, plus one rate lookup per currency and date.
 */
export async function desViews(db: DbOrTx, periods?: string[]): Promise<DesView[]> {
  const [prefs, sources, declarations] = await Promise.all([
    getPreferences(db),
    desSources(db, periods),
    periods ? db.select().from(desDeclarations).where(inArray(desDeclarations.period, periods)) : db.select().from(desDeclarations),
  ]);
  const list = periods ?? [...new Set(sources.map((d) => desPeriodOf(d.chargeableOn)))].sort().reverse();
  return list.map((period) => {
    const computed = aggregateDes(period, sources);
    const saved = declarations.find((d) => d.period === period) ?? null;
    return {
      period,
      deadline: desDeadline(period, { excludeSaturday: !prefs.desSaturdayIsWorkingDay }),
      computed,
      saved,
      drift: Boolean(saved && saved.status === "filed" && fingerprint(saved.summary) !== fingerprint(computed)),
    };
  });
}

export async function desView(db: DbOrTx, period: string): Promise<DesView> {
  if (!/^\d{4}-\d{2}$/.test(period)) throw new UserError("errors-des-period");
  return (await desViews(db, [period]))[0]!;
}

export async function markDesFiled(
  db: DbOrTx,
  actor: Actor,
  input: { period: string; filedAt: string; receiptFileId: string | null; notes: string | null },
): Promise<void> {
  const view = await desView(db, input.period);
  if (view.saved?.status === "filed") throw new UserError("errors-des-already-filed");
  if (view.computed.missingRates.length) throw new UserError("errors-des-missing-rates");
  const values = {
    period: input.period,
    status: "filed" as const,
    summary: view.computed,
    deadline: view.deadline,
    filedAt: input.filedAt,
    receiptFileId: input.receiptFileId,
    notes: input.notes,
  };
  await db.insert(desDeclarations).values(values).onConflictDoUpdate({ target: desDeclarations.period, set: values });
  await audit(db, actor, "des_filed", "des_declaration", input.period, { total: view.computed.totalEur });
}

export async function attachDesReceipt(db: DbOrTx, actor: Actor, period: string, fileId: string): Promise<void> {
  const [row] = await db.update(desDeclarations).set({ receiptFileId: fileId }).where(eq(desDeclarations.period, period)).returning();
  if (!row) throw new UserError("errors-des-file-first");
  await audit(db, actor, "des_receipt", "des_declaration", period);
}
