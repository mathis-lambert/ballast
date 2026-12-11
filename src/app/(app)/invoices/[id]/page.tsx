import type { Metadata } from "next";
import { TextLink } from "@/components/app/navigation/text-link";
import { notFound } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { getFileMeta } from "@/server/storage";
import { getInvoiceDetail } from "@/server/services/invoicing/invoices";
import { getPreferences } from "@/server/services/workspace/settings";
import { InvoiceEditor } from "../editor/invoice-editor";
import { timesheetFor } from "@/server/services/time/timesheet";
import { editorContext, stateFromInvoice } from "../editor/load";
import { DeleteDraft } from "./client";
import { IssuedInvoiceView } from "./issued-view";
import { PageHeader } from "@/components/app/layout/page-header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("invoices-detail-title") };
}

export default async function InvoicePage({ params, searchParams }: PageProps<"/invoices/[id]">) {
  await requireUser();
  const { t } = await getI18n();
  const { id } = await params;
  const detail = await getInvoiceDetail(db(), id).catch(() => notFound());
  const { invoice, lines, client } = detail;

  if (invoice.state === "draft") {
    const [ctx, timesheet] = await Promise.all([editorContext(db(), client.id), timesheetFor(db(), invoice.id)]);
    return (
      <>
        <PageHeader
          title={t("invoices-draft-title", { kind: invoice.kind })}
          description={
            detail.creditedInvoice ? (
              <>
                {t("invoices-draft-credits")} <TextLink variant="brand" className="inline" href={`/invoices/${detail.creditedInvoice.id}`}>{detail.creditedInvoice.number}</TextLink>{t("invoices-draft-credits-after")}
              </>
            ) : (
              t("invoices-draft-for", { client: client.displayName || client.legalName, kind: invoice.kind })
            )
          }
          back={{ href: "/invoices", label: t("invoices-title") }}
          actions={<DeleteDraft id={invoice.id} />}
        />
        <InvoiceEditor
          invoiceId={invoice.id}
          kind={invoice.kind}
          initial={stateFromInvoice(invoice, lines)}
          creditedInvoice={detail.creditedInvoice?.number ? { number: detail.creditedInvoice.number, issueDate: detail.creditedInvoice.issueDate } : null}
          timesheet={timesheet.rows.length ? timesheet : null}
          {...ctx}
        />
      </>
    );
  }

  // Metadata only: the stored hash is shown here, and verified against the blob on every download.
  const [prefs, pdf] = await Promise.all([getPreferences(db()), invoice.pdfFileId ? getFileMeta(db(), invoice.pdfFileId) : null]);
  const view = (await searchParams).view === "document" ? "document" : "details";
  return <IssuedInvoiceView detail={detail} prefs={prefs} pdf={pdf} view={view} />;
}
