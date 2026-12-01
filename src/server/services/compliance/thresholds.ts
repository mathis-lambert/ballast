import { sql } from "drizzle-orm";
import { evaluateThresholds, thresholdsFor, type BusinessStatus, type ThresholdReading, type ThresholdSet } from "@/core/compliance/thresholds";
import { sum } from "@/core/money";
import type { DbOrTx } from "../../db/client";
import { payments } from "../../db/schema";
import { monthlyFigures } from "./revenue";
import { getBusinessProfile } from "../workspace/settings";

export interface ThresholdReport extends ThresholdSet {
  status: BusinessStatus;
  readings: ThresholdReading[];
}

async function receivedIn(db: DbOrTx, year: number): Promise<string> {
  const [row] = await db
    .select({
      total: sql<string>`coalesce(sum(${payments.amountEur}), 0)::text`,
    })
    .from(payments)
    .where(sql`to_char(${payments.receivedOn}, 'YYYY') = ${String(year)}`);
  return row?.total ?? "0";
}

async function invoicedIn(db: DbOrTx, year: number): Promise<string> {
  return sum((await monthlyFigures(db, String(year))).map((f) => f.invoicedEur)).toFixed(2);
}

/**
 * The legal thresholds that apply to this business in `year`, measured against its revenue.
 * `known` gives the year's figures when the caller already has them, saving their queries.
 */
export async function thresholdReport(db: DbOrTx, year: number, known: { received?: string; invoiced?: string } = {}): Promise<ThresholdReport | null> {
  const profile = await getBusinessProfile(db);
  if (!profile) return null;
  const status: BusinessStatus = {
    taxStatus: profile.taxStatus,
    activityKind: profile.activityKind,
    vatFranchise: profile.vatFranchise,
    versementLiberatoire: profile.versementLiberatoire,
  };
  const set = thresholdsFor(status, year);
  const measure = set.basis === "received" ? receivedIn : invoicedIn;
  const current = set.basis === "received" ? known.received : known.invoiced;
  const [amount, previous] = await Promise.all([current ?? measure(db, year), measure(db, year - 1)]);
  return {
    ...set,
    status,
    readings: evaluateThresholds(set, amount, previous),
  };
}
