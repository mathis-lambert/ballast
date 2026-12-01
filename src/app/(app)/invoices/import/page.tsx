import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { newDraftDefaults } from "@/server/services/invoicing/invoices";
import { InvoiceEditor } from "../editor/invoice-editor";
import { editorContext, stateFromDefaults } from "../editor/load";
import { EmptyState } from "@/components/app/data/empty-state";
import { PageHeader } from "@/components/app/layout/page-header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("invoices-import-title") };
}

export default async function ImportInvoicePage() {
  await requireUser();
  const { t } = await getI18n();
  const ctx = await editorContext(db());
  if (ctx.clients.length === 0) {
    return (
      <>
        <PageHeader title={t("invoices-import-title")} back={{ href: "/invoices", label: t("invoices-title") }} />
        <EmptyState title={t("invoices-import-add-client")} action={<Button asChild><Link href="/clients/new">{t("invoices-new-client")}</Link></Button>} />
      </>
    );
  }
  const defaults = await newDraftDefaults(db(), ctx.clients.length === 1 ? ctx.clients[0]!.id : undefined);
  return (
    <>
      <PageHeader
        title={t("invoices-import-title")}
        description={t("invoices-import-description")}
        back={{ href: "/invoices", label: t("invoices-title") }}
      />
      <InvoiceEditor invoiceId={null} kind="invoice" mode="import" initial={stateFromDefaults(defaults)} creditedInvoice={null} {...ctx} />
    </>
  );
}
