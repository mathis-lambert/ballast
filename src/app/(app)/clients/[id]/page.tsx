import type { Metadata } from "next";
import { amountsLabel, countryLabel } from "@/i18n/format";
import { taxRegimeLabel } from "@/i18n/domain/invoice";
import { panelClass } from "@/components/app/layout/styles";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { InvoiceList } from "@/components/invoices/invoice-list";
import { formatDateShort, formatInstantDate, todayIn } from "@/core/dates";
import { dec, formatMoney } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { clientLabel, clientStats, getClient, latestVatCheck } from "@/server/services/clients/clients";
import { listInvoices } from "@/server/services/invoicing/invoices";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { archiveClientAction, updateClientAction } from "../actions";
import { ClientForm } from "../client-form";
import { VatCheck } from "./vat-check";
import { CopyValue } from "@/components/app/actions/copy";
import { Stat, StatGrid } from "@/components/app/data/stat";
import { TabNav } from "@/components/app/navigation/tab-nav";
import { ActionButton } from "@/components/form/action-form";
import { Badge } from "@/components/ui/badge";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("clients-client-title") };
}

export default async function ClientPage({ params, searchParams }: PageProps<"/clients/[id]">) {
  await requireUser();
  const { t, locale, intl } = await getI18n();
  const { id } = await params;
  const view = (await searchParams).tab === "details" ? "details" : "overview";
  const client = await getClient(db(), id).catch(() => notFound());
  const prefs = await getPreferences(db());
  const today = todayIn(prefs.timezone);
  const [invoices, profile, check, stats] = await Promise.all([
    listInvoices(db(), { clientId: id }),
    getBusinessProfile(db()),
    latestVatCheck(db(), id),
    clientStats(db(), today.slice(0, 4), id).then((m) => m.get(id)!),
  ]);
  const name = clientLabel(client);
  const due = amountsLabel(stats.outstanding, intl);
  const invoiced = amountsLabel(stats.invoicedThisYear, intl);

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        className="mb-0"
        back={{ href: "/clients", label: t("clients-title") }}
        leading={<ClientAvatar name={name} size="lg" />}
        title={
          <span className="flex items-center gap-2">
            <span className="truncate">{name}</span>
            {client.archivedAt && <Badge>{t("clients-archived")}</Badge>}
          </span>
        }
        description={
          <span className="block truncate">
            {client.displayName ? `${client.legalName} · ` : ""}
            {client.city}, {countryLabel(client.country, intl)}
          </span>
        }
        actions={
          <>
            <ActionButton action={archiveClientAction.bind(null, id, !client.archivedAt)} variant="ghost" success={client.archivedAt ? t("clients-restored-toast") : t("clients-archived-toast")}>
              {client.archivedAt ? t("clients-restore") : t("clients-archive")}
            </ActionButton>
            <Button asChild>
              <Link href={`/invoices/new?client=${id}`}>
                <Plus /> {t("clients-new-invoice")}
              </Link>
            </Button>
          </>
        }
      />

      <StatGrid>
        <Stat label={t("clients-stat-outstanding")} value={due || t("clients-paid-up")} note={stats.overdue ? t("clients-overdue", { count: stats.overdue }) : undefined} tone={stats.overdue ? "bad" : due ? undefined : "muted"} />
        <Stat label={t("clients-stat-invoiced", { year: today.slice(0, 4) })} value={invoiced || "—"} />
        <Stat
          label={t("clients-stat-pays-in")}
          value={stats.avgDaysToPay === null ? "—" : t("clients-days", { count: stats.avgDaysToPay })}
          note={stats.avgDaysToPay === null ? t("clients-stat-pays-in-none") : t("clients-stat-pays-in-note", { terms: client.paymentTermsDays })}
        />
        <Stat label={t("clients-stat-last-invoice")} value={stats.lastInvoiceDate ? formatDateShort(stats.lastInvoiceDate, locale) : "—"} note={t("clients-stat-invoices-total", { count: stats.invoices })} />
      </StatGrid>

      <TabNav
        label={t("clients-view-label")}
        className="-mb-2"
        items={[
          { href: `/clients/${id}`, label: t("clients-tab-invoices"), active: view === "overview", count: invoices.length },
          { href: `/clients/${id}?tab=details`, label: t("clients-tab-details"), active: view === "details" },
        ]}
      />

      {view === "details" ? (
        <div className="max-w-[920px]">
          <ClientForm
            action={updateClientAction.bind(null, id)}
            initial={{ ...client, hourlyRate: client.hourlyRate ? dec(client.hourlyRate).toFixed() : null, vatRate: dec(client.vatRate).toFixed() }}
            sellerVatFranchise={profile?.vatFranchise ?? true}
            submitLabel={t("clients-save")}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] *:@container">
          <InvoiceList items={invoices} today={today} hideClient emptyText={t("clients-no-invoices-for-client")} />

          <aside className="flex flex-col gap-6">
            <section className={panelClass}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-body font-semibold">{t("clients-billing")}</h2>
                <Link href={`/clients/${id}?tab=details`} className="text-small text-muted-foreground hover:text-foreground">
                  {t("action-edit")}
                </Link>
              </div>
              <dl className="flex flex-col gap-3 text-control">
                <Row label={t("clients-row-send-to")}>
                  {client.billingEmail ? <CopyValue value={client.billingEmail} label={t("clients-billing-email-copy")} numeric={false} /> : <span className="text-muted-foreground">{t("clients-no-billing-email")}</span>}
                  {client.ccEmails.length > 0 && <span className="block text-meta text-muted-foreground">{t("clients-cc", { emails: client.ccEmails.join(", ") })}</span>}
                </Row>
                <Row label={t("clients-row-rate")}>
                  <span className="num">
                    {client.hourlyRate ? t("clients-rate-per-hour", { rate: formatMoney(client.hourlyRate, client.currency, intl) }) : client.currency}
                  </span>
                  <span className="block text-meta text-muted-foreground">
                    {t("clients-pay-days", { days: client.paymentTermsDays })} · {t("clients-invoice-language", { language: client.language })}
                  </span>
                </Row>
                <Row label={t("clients-row-vat")}>{taxRegimeLabel(t, client.taxRegime)}</Row>
                <Row label={t("clients-row-address")}>
                  {[client.addressLine1, client.addressLine2, `${client.postalCode} ${client.city}`].filter(Boolean).join(", ")}
                  {client.registrationNumber && <span className="block text-meta text-muted-foreground">{client.registrationNumber}</span>}
                </Row>
              </dl>
            </section>

            {client.vatNumber && (
              <section className={panelClass}>
                <h2 className="mb-3 text-body font-semibold">{t("clients-vat-number")}</h2>
                <VatCheck
                  clientId={id}
                  vatNumber={client.vatNumber}
                  last={check ? { status: check.status, checkedOn: formatInstantDate(check.checkedAt, prefs.timezone, locale), name: check.name, requestIdentifier: check.requestIdentifier, message: check.message } : null}
                />
              </section>
            )}

            {client.notes && (
              <section className="rounded-xl bg-muted/60 p-5">
                <h2 className="mb-2 text-body font-semibold">{t("clients-notes")}</h2>
                <p className="whitespace-pre-wrap text-control leading-relaxed text-soft-foreground">{client.notes}</p>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_1fr] gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
