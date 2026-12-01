"use server";

import { log } from "@/server/log";
import { z } from "zod";
import { attempt } from "@/server/actions";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { UserError } from "@/server/errors";
import { formFile, formObject } from "@/server/form-data";
import {
  createCreditNoteDraft,
  createDraft,
  deleteDraft,
  duplicateInvoice,
  getInvoiceDetail,
  issueDocument,
  recordImportedInvoice,
  setSent,
  updateDraft,
} from "@/server/services/invoicing/invoices";
import { deletePayment, recordPayment } from "@/server/services/invoicing/payments";
import { archivedPdf } from "@/server/services/invoicing/documents";
import { saveFile, sniffContentType } from "@/server/storage";
import { draftInput, paymentInput } from "@/server/validation";
import { getI18n } from "@/i18n/server";

const id = z.uuid();

/** Creates or updates a draft from the editor payload. */
export async function saveDraftAction(invoiceId: string | null, payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = draftInput.parse(payload);
    const row = invoiceId ? await updateDraft(db(), actor, id.parse(invoiceId), input) : await createDraft(db(), actor, input);
    return { id: row.id };
  });
}

/** Saves the editor state, then issues: one click from draft to final invoice. */
export async function saveAndIssueAction(invoiceId: string | null, payload: unknown) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const input = draftInput.parse(payload);
    const draft = invoiceId ? await updateDraft(db(), actor, id.parse(invoiceId), input) : await createDraft(db(), actor, input);
    const issued = await issueDocument(db(), actor, draft.id);
    // Archive the PDF right away; if Chromium fails the invoice stays issued and the PDF is
    // generated on the first download instead.
    await archivedPdf(db(), issued.id).catch((error) => {
      log.error("archiving PDF failed:", (error as Error).name);
    });
    return { id: issued.id, number: issued.number! };
  });
}

export async function issueAction(invoiceId: string) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const issued = await issueDocument(db(), actor, id.parse(invoiceId));
    await archivedPdf(db(), issued.id).catch(() => {});
    return { id: issued.id, number: issued.number! };
  });
}

export async function deleteDraftAction(invoiceId: string) {
  const { actor } = await requireUser();
  return attempt(() => deleteDraft(db(), actor, id.parse(invoiceId)));
}

export async function duplicateAction(invoiceId: string) {
  const { actor } = await requireUser();
  return attempt(async () => ({ id: (await duplicateInvoice(db(), actor, id.parse(invoiceId))).id }));
}

export async function creditNoteAction(invoiceId: string) {
  const { actor } = await requireUser();
  return attempt(async () => ({ id: (await createCreditNoteDraft(db(), actor, id.parse(invoiceId))).id }));
}

export async function setSentAction(invoiceId: string, sent: boolean) {
  const { actor } = await requireUser();
  return attempt(() => setSent(db(), actor, id.parse(invoiceId), sent));
}

export async function recordPaymentAction(invoiceId: string, form: FormData) {
  const { actor } = await requireUser();
  return attempt(async () => {
    const raw = formObject(form);
    const input = paymentInput.parse({ ...raw, amountEur: raw.amountEur || null, feesEur: raw.feesEur || "0" });
    await recordPayment(db(), actor, id.parse(invoiceId), input);
  });
}

export async function deletePaymentAction(paymentId: string) {
  const { actor } = await requireUser();
  return attempt(() => deletePayment(db(), actor, id.parse(paymentId)));
}

/** Records an invoice issued with another tool, optionally with its original PDF. */
export async function importInvoiceAction(payload: unknown, form: FormData) {
  const { actor } = await requireUser();
  const { t } = await getI18n();
  return attempt(async () => {
    const number = z.string().trim().min(1, t("invoices-import-number-required")).max(40).parse((payload as { number?: string })?.number);
    const input = draftInput.parse(payload);
    let originalPdfFileId: string | null = null;
    const file = await formFile(form, "original");
    if (file) {
      if (sniffContentType(file.data) !== "application/pdf") throw new UserError("invoices-import-original-not-pdf");
      originalPdfFileId = (await saveFile(db(), { kind: "original_pdf", filename: file.name, data: file.data, contentType: "application/pdf" })).id;
    }
    const row = await recordImportedInvoice(db(), actor, { ...input, number, originalPdfFileId });
    return { id: row.id };
  });
}


/** Compact summary for approval cards in the assistant. */
export async function invoiceSummaryAction(invoiceId: string) {
  await requireUser();
  return attempt(async () => {
    const d = await getInvoiceDetail(db(), id.parse(invoiceId));
    return {
      number: d.invoice.number,
      kind: d.invoice.kind,
      state: d.invoice.state,
      client: d.client.displayName || d.client.legalName,
      total: d.invoice.total,
      currency: d.invoice.currency,
      period: d.invoice.periodStart && d.invoice.periodEnd ? `${d.invoice.periodStart} → ${d.invoice.periodEnd}` : d.invoice.issueDate,
      outstanding: d.outstanding,
    };
  });
}
