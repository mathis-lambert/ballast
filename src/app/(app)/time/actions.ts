"use server";

import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { invoiceFromTime, planTimeInvoice } from "@/server/services/time/billing";
import { calculateTotals } from "@/core/invoice/calculate";
import { createEntry, deleteEntry, runningEntry, startTimer, stopTimer, updateEntry } from "@/server/services/time/entries";
import { invoiceFromTimeInput, timeEntryInput } from "@/server/validation";

const id = z.uuid();

export async function startTimerAction(payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = z.object({ projectId: z.uuid(), title: z.string().trim().max(300).default("") }).parse(payload);
    const entry = await startTimer(db(), actor, input);
    return { id: entry.id, startedAt: entry.startedAt.toISOString() };
  });
}

export async function stopTimerAction() {
  const { actor } = await requireUser();
  return attempt(async () => {
    const entry = await stopTimer(db(), actor);
    return { id: entry.id };
  });
}

/** Renames the running session or moves it to another project without stopping it. */
export async function updateRunningAction(payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = z.object({ projectId: z.uuid(), title: z.string().trim().max(300) }).parse(payload);
    const running = await runningEntry(db());
    if (!running) return null;
    await updateEntry(db(), actor, running.id, { ...input, startedAt: running.startedAt, endedAt: null });
    return null;
  });
}

export async function saveEntryAction(entryId: string | null, payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = timeEntryInput.parse(payload);
    const entry = entryId ? await updateEntry(db(), actor, id.parse(entryId), input) : await createEntry(db(), actor, input);
    return { id: entry.id };
  });
}

export async function deleteEntryAction(entryId: string) {
  const { actor } = await requireUser();
  return attempt(() => deleteEntry(db(), actor, id.parse(entryId)));
}

export async function invoiceTimeAction(payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const { invoice, report } = await invoiceFromTime(db(), actor, invoiceFromTimeInput.parse(payload));
    return { id: invoice.id, totalHours: report.totalHours };
  });
}

/** What the shell's timer shows, re-read when the tab comes back (a timer may start on another device). */
export async function timerStateAction() {
  await requireUser();
  const running = await runningEntry(db());
  return running ? { id: running.id, projectId: running.projectId, title: running.title, startedAt: running.startedAt.toISOString() } : null;
}

/** What "Invoice these hours" would draft, shown before anything is created. */
export async function previewTimeInvoiceAction(payload: unknown) {
  await requireUser();
  return attempt(async () => {
    const { client, lines, report } = await planTimeInvoice(db(), invoiceFromTimeInput.parse(payload));
    return {
      currency: client.currency,
      lines: lines.map((l) => ({ workOrder: l.workOrder, quantity: l.quantity, unitPrice: l.unitPrice })),
      // Before tax, each line rounded to the currency like on the invoice.
      total: calculateTotals(lines, { currency: client.currency, vatRate: "0" }).subtotal,
      totalHours: report.totalHours,
      sessions: report.entryIds.length,
      otherCurrency: report.otherCurrencyIds.length,
      overLimit: report.overLimit.map((o) => ({ from: o.from, to: o.to, volumeHours: o.volumeHours, excessHours: o.excessHours, rule: o.rule, applied: o.applied })),
    };
  });
}
