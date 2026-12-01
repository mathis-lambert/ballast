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
  return { title: t("invoices-new-title") };
}

export default async function NewInvoicePage({ searchParams }: PageProps<"/invoices/new">) {
  await requireUser();
  const { t } = await getI18n();
  const params = await searchParams;
  const ctx = await editorContext(db());
  if (ctx.clients.length === 0) {
    return (
      <>
        <PageHeader title={t("invoices-new-title")} back={{ href: "/invoices", label: t("invoices-title") }} />
        <EmptyState title={t("invoices-add-client-first")} action={<Button asChild><Link href="/clients/new">{t("invoices-new-client")}</Link></Button>}>
          {t("invoices-add-client-text")}
        </EmptyState>
      </>
    );
  }
  const requested = typeof params.client === "string" ? params.client : undefined;
  const clientId = ctx.clients.find((c) => c.id === requested)?.id ?? (ctx.clients.length === 1 ? ctx.clients[0]!.id : undefined);
  const defaults = await newDraftDefaults(db(), clientId);
  return (
    <>
      <PageHeader title={t("invoices-new-title")} back={{ href: "/invoices", label: t("invoices-title") }} />
      <InvoiceEditor invoiceId={null} kind="invoice" initial={stateFromDefaults(defaults)} creditedInvoice={null} {...ctx} />
    </>
  );
}
