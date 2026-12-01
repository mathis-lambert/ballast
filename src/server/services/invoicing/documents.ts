/**
 * PDF generation and archiving. The first PDF rendered for an issued document is stored with its
 * SHA-256 and served from then on: the archived file is the original, never regenerated.
 */
import "server-only";
import type { Db } from "../../db/client";
import { businessProfile } from "../../db/schema";
import { renderInvoicePdf } from "../../pdf";
import { readFileById, saveFile } from "../../storage";
import { audit, SYSTEM } from "../workspace/audit";
import { attachArchivedPdf, documentOf, getInvoice, type Invoice } from "./invoices";

export function pdfFilename(invoice: Pick<Invoice, "kind" | "number" | "id">): string {
  const base = invoice.kind === "credit_note" ? "credit-note" : "invoice";
  return `${base}-${invoice.number ?? `draft-${invoice.id.slice(0, 8)}`}.pdf`;
}

async function logoDataUri(db: Db): Promise<string | null> {
  const [profile] = await db.select({ logoFileId: businessProfile.logoFileId }).from(businessProfile);
  if (!profile?.logoFileId) return null;
  try {
    const { file, data } = await readFileById(db, profile.logoFileId);
    return `data:${file.contentType};base64,${Buffer.from(data).toString("base64")}`;
  } catch {
    return null;
  }
}

/** Returns the archived PDF of an issued document, creating it on first access. */
export async function archivedPdf(db: Db, invoiceId: string): Promise<{ data: Uint8Array; filename: string; sha256: string }> {
  const invoice = await getInvoice(db, invoiceId);
  if (invoice.state !== "issued") throw new Error("Only issued documents are archived");
  if (invoice.pdfFileId) {
    const { data, file } = await readFileById(db, invoice.pdfFileId);
    return { data, filename: pdfFilename(invoice), sha256: file.sha256 };
  }
  const doc = await documentOf(db, invoice);
  // The logo is embedded at archive time; later logo changes don't affect this file.
  const data = await renderInvoicePdf(doc, { logoDataUri: await logoDataUri(db) });
  const file = await saveFile(db, { kind: "invoice_pdf", filename: pdfFilename(invoice), data, contentType: "application/pdf" });
  await attachArchivedPdf(db, invoice.id, file.id);
  // Another request may have archived concurrently: serve whichever won.
  const fresh = await getInvoice(db, invoiceId);
  if (fresh.pdfFileId && fresh.pdfFileId !== file.id) return archivedPdf(db, invoiceId);
  await audit(db, SYSTEM, "archive_pdf", invoice.kind, invoice.id, { sha256: file.sha256 });
  return { data, filename: pdfFilename(invoice), sha256: file.sha256 };
}

/** A PDF of a draft, marked as such and never archived. */
export async function draftPdf(db: Db, invoiceId: string): Promise<{ data: Uint8Array; filename: string }> {
  const invoice = await getInvoice(db, invoiceId);
  const doc = await documentOf(db, invoice);
  const data = await renderInvoicePdf(doc, { logoDataUri: await logoDataUri(db), draft: invoice.state === "draft" });
  return { data, filename: pdfFilename(invoice) };
}

export async function currentLogoDataUri(db: Db) {
  return logoDataUri(db);
}

