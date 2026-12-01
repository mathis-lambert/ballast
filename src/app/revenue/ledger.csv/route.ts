import { toCsv } from "@/core/compliance/des";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { ledger } from "@/server/services/compliance/revenue";

export async function GET(request: Request) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const year = new URL(request.url).searchParams.get("year") ?? "";
  if (!/^\d{4}$/.test(year)) return new Response("Bad year", { status: 400 });
  const entries = await ledger(db(), `${year}-01-01`, `${year}-12-31`);
  const csv = toCsv([
    ["date_received", "invoice", "client", "nature", "payment_method", "amount", "currency", "amount_eur", "eur_source", "ecb_rate", "ecb_rate_date", "bank_fees_eur", "bank_reference"],
    ...entries.map((e) => [
      e.receivedOn,
      e.invoiceNumber,
      e.clientName,
      e.nature,
      e.method,
      e.amount,
      e.currency,
      e.amountEur,
      e.eurSource,
      e.ecbRate,
      e.ecbRateDate,
      e.feesEur,
      e.bankReference,
    ]),
  ]);
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="livre-des-recettes-${year}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
