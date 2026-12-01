import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import { payments } from "../../db/schema";
import { NotFoundError, UserError } from "../../errors";
import type { PaymentInputData } from "../../validation";
import { dec } from "@/core/money";
import { toEur } from "@/core/compliance/des";
import { audit, type Actor } from "../workspace/audit";
import { ecbRateOn, FxUnavailableError } from "./fx";
import { getInvoice } from "./invoices";

/**
 * Records money received. The EUR counter-value is the revenue declared to URSSAF: prefer the
 * amount actually credited by the bank (gross of fees); otherwise use the ECB rate of that day.
 */
export async function recordPayment(db: Db, actor: Actor, invoiceId: string, input: PaymentInputData) {
  const invoice = await getInvoice(db, invoiceId);
  if (invoice.state !== "issued" || invoice.kind !== "invoice") {
    throw new UserError("errors-payment-not-issued");
  }

  let amountEur: string;
  let eurSource: "bank" | "ecb" | "same_currency";
  let ecbRate: string | null = null;
  let ecbRateDate: string | null = null;
  if (invoice.currency === "EUR") {
    amountEur = dec(input.amount).toFixed(2);
    eurSource = "same_currency";
  } else if (input.amountEur) {
    amountEur = dec(input.amountEur).toFixed(2);
    eurSource = "bank";
  } else {
    try {
      const rate = await ecbRateOn(db, invoice.currency, input.receivedOn);
      ecbRate = rate.rate;
      ecbRateDate = rate.rateDate;
      amountEur = toEur(input.amount, invoice.currency, rate.rate)!;
      eurSource = "ecb";
    } catch (error) {
      if (error instanceof FxUnavailableError) {
        throw new UserError("errors-payment-fx", { args: { detail: error.message }, fields: { amountEur: "errors-payment-fx-field" } });
      }
      throw error;
    }
  }

  const [row] = await db
    .insert(payments)
    .values({
      invoiceId,
      receivedOn: input.receivedOn,
      amount: dec(input.amount).toFixed(2),
      currency: invoice.currency,
      amountEur,
      eurSource,
      ecbRate,
      ecbRateDate,
      feesEur: dec(input.feesEur).toFixed(2),
      method: input.method,
      bankReference: input.bankReference,
      notes: input.notes,
    })
    .returning();
  await audit(db, actor, "record_payment", "payment", row!.id, { invoiceId, amount: row!.amount, currency: row!.currency });
  return row!;
}

export async function deletePayment(db: Db, actor: Actor, paymentId: string): Promise<void> {
  const [row] = await db.delete(payments).where(eq(payments.id, paymentId)).returning();
  if (!row) throw new NotFoundError("errors-payment-not-found");
  await audit(db, actor, "delete_payment", "payment", paymentId, {
    invoiceId: row.invoiceId,
    amount: row.amount,
    receivedOn: row.receivedOn,
  });
}
