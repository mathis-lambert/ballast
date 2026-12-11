import type { Metadata } from "next";
import { amountsLabel, countryLabel } from "@/i18n/format";
import { taxRegimeLabel, taxRegimeShort } from "@/i18n/domain/invoice";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { Button } from "@/components/ui/button";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, CalendarClock, Clock, Coins, FileText, Gauge, Languages, Mail, MapPin, Plus, Receipt, Timer, TrendingUp, Wallet } from "lucide-react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { InvoiceList } from "@/components/invoices/invoice-list";
import { formatDateShort, formatInstantDate, todayIn } from "@/core/dates";
import { dec, formatMoney, formatQuantity } from "@/core/money";
import { InvoiceTimeDialog } from "@/components/time/invoice-time-dialog";
import { budgetUsages, unbilledTime } from "@/server/services/time/reports";
import { listProjects } from "@/server/services/time/projects";
import { listContracts } from "@/server/services/time/contracts";
import { ClientProjects } from "@/components/clients/client-projects";
import { ClientLogo } from "./client-logo";
import { FormSection } from "@/components/app/layout/section";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { clientLabel, clientStats, getClient, latestVatCheck } from "@/server/services/clients/clients";
import { listInvoices } from "@/server/services/invoicing/invoices";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { archiveClientAction, updateClientAction } from "../actions";
import { ClientForm } from "../client-form";
import { VatCheck } from "./vat-check";
import { Hint } from "@/components/app/data/hint";
import { Properties, Property } from "@/components/app/data/properties";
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
  const tab = (await searchParams).tab;
  const view = tab === "projects" || tab === "billing" || tab === "info" ? tab : "overview";
  const client = await getClient(db(), id).catch(() => notFound());
  const prefs = await getPreferences(db());
  const today = todayIn(prefs.timezone);
  const [invoices, profile, check, stats, [unbilled], budgets, projects, contracts] = await Promise.all([
    listInvoices(db(), { clientId: id }),
    getBusinessProfile(db()),
    latestVatCheck(db(), id),
    clientStats(db(), today.slice(0, 4), id).then((m) => m.get(id)!),
    unbilledTime(db(), { clientId: id }),
    budgetUsages(db(), { clientId: id }),
    listProjects(db(), { clientId: id, includeArchived: true }),
    listContracts(db(), { clientId: id }),
  ]);
  const formValues = { ...client, hourlyRate: client.hourlyRate ? dec(client.hourlyRate).toFixed() : null, vatRate: dec(client.vatRate).toFixed() };
  const name = clientLabel(client);
  const due = amountsLabel(stats.outstanding, intl);
  const invoiced = amountsLabel(stats.invoicedThisYear, intl);

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        className="mb-0"
        back={{ href: "/clients", label: t("clients-title") }}
        leading={<ClientAvatar name={name} logo={client.logoFileId} size="lg" />}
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
            <Hint hint={client.archivedAt ? t("clients-restore") : t("clients-archive")} focusable={false}>
              <ActionButton
                action={archiveClientAction.bind(null, id, !client.archivedAt)}
                variant="ghost"
                size="icon"
                label={client.archivedAt ? t("clients-restore") : t("clients-archive")}
                success={client.archivedAt ? t("clients-restored-toast") : t("clients-archived-toast")}
              >
                {client.archivedAt ? <ArchiveRestore /> : <Archive />}
              </ActionButton>
            </Hint>
            <Button asChild>
              <Link href={`/invoices/new?client=${id}`}>
                <Plus /> {t("clients-new-invoice")}
              </Link>
            </Button>
          </>
        }
      />

      <TabNav
        label={t("clients-view-label")}
        className="-mb-2"
        items={[
          { href: `/clients/${id}`, label: t("clients-tab-overview"), active: view === "overview" },
          { href: `/clients/${id}?tab=projects`, label: t("time-projects"), active: view === "projects", count: projects.filter((p) => !p.archivedAt).length },
          { href: `/clients/${id}?tab=billing`, label: t("clients-tab-billing"), active: view === "billing" },
          { href: `/clients/${id}?tab=info`, label: t("clients-tab-info"), active: view === "info" },
        ]}
      />

      {view === "projects" ? (
        <div className="max-w-[920px]">
          <ClientProjects client={client} projects={projects} contracts={contracts} today={today} />
        </div>
      ) : view === "billing" || view === "info" ? (
        <div className="flex max-w-[920px] flex-col gap-8">
          {view === "info" && (
            <FormSection title={t("clients-logo")}>
              <ClientLogo client={{ id, name, logo: client.logoFileId, source: client.logoSource, website: client.website }} />
            </FormSection>
          )}
          {/* Keyed by tab: each tab is its own form with its own fields. */}
          <ClientForm
            key={view}
            part={view}
            action={updateClientAction.bind(null, id)}
            initial={formValues}
            sellerVatFranchise={profile?.vatFranchise ?? true}
            submitLabel={t("clients-save")}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 @4xl:grid-cols-[minmax(0,1fr)_280px] *:@container">
          <InvoiceList items={invoices} today={today} hideClient emptyText={t("clients-no-invoices-for-client")} />

          <aside className="flex flex-col gap-7 @4xl:sticky-top">
            {(unbilled || budgets.length > 0) && (
              <Properties
                title={t("clients-time")}
                action={
                  unbilled && (
                    <InvoiceTimeDialog client={{ id, name, timesheetAnnex: client.timesheetAnnex }} from={unbilled.from} to={unbilled.to} today={today}>
                      <Button size="xs" variant="secondary">
                        <FileText /> {t("clients-invoice-time")}
                      </Button>
                    </InvoiceTimeDialog>
                  )
                }
              >
                {unbilled ? (
                  <Property
                    icon={Clock}
                    label={t("clients-prop-unbilled-label")}
                    hint={`${amountsLabel(unbilled.value, intl)} · ${formatDateShort(unbilled.from, locale)} – ${formatDateShort(unbilled.to, locale)}`}
                  >
                    <span className="num">{t("clients-prop-unbilled", { hours: formatQuantity(unbilled.hours, 2, intl) })}</span>
                  </Property>
                ) : (
                  <Property icon={Clock} label={t("clients-prop-unbilled-label")} tone="muted">
                    {t("clients-prop-all-billed")}
                  </Property>
                )}
                {budgets.map((b) => (
                  <Property
                    key={b.contractId}
                    icon={Gauge}
                    label={b.projectId ? (projects.find((p) => p.id === b.projectId)?.name ?? "") : t("clients-time-volume")}
                    tone={b.state === "over" ? "bad" : b.state === "warn" ? "warn" : undefined}
                    hint={`${formatDateShort(b.from, locale)} – ${formatDateShort(b.to, locale)} · ${
                      b.state === "over"
                        ? t("time-budget-over", { hours: formatQuantity(dec(b.usedHours).minus(b.volumeHours).toFixed(2), 2, intl) })
                        : t("time-budget-left", { hours: formatQuantity(b.remainingHours, 2, intl) })
                    }`}
                  >
                    <span className="num">{t("clients-prop-volume", { used: formatQuantity(b.usedHours, 2, intl), volume: formatQuantity(b.volumeHours, 0, intl) })}</span>
                  </Property>
                ))}
              </Properties>
            )}

            <Properties title={t("clients-side-payments")}>
              <Property icon={Wallet} label={t("clients-stat-outstanding")} tone={stats.overdue ? "bad" : due ? undefined : "muted"} hint={stats.overdue ? t("clients-overdue", { count: stats.overdue }) : undefined}>
                <span className="num">{due ? t("clients-prop-due", { amount: due }) : t("clients-paid-up")}</span>
              </Property>
              <Property icon={TrendingUp} label={t("clients-stat-invoiced", { year: today.slice(0, 4) })} tone={invoiced ? undefined : "muted"}>
                <span className="num">{invoiced ? t("clients-prop-invoiced", { amount: invoiced, year: today.slice(0, 4) }) : t("clients-prop-invoiced-none", { year: today.slice(0, 4) })}</span>
              </Property>
              {stats.avgDaysToPay !== null && (
                <Property icon={Timer} label={t("clients-stat-pays-in")} hint={t("clients-prop-terms-hint", { days: client.paymentTermsDays })}>
                  {t("clients-prop-pays-in", { days: stats.avgDaysToPay })}
                </Property>
              )}
              {stats.lastInvoiceDate && (
                <Property icon={FileText} label={t("clients-stat-last-invoice")} hint={t("clients-prop-last-invoice", { date: formatDateShort(stats.lastInvoiceDate, locale) })}>
                  {t("clients-prop-invoices", { count: stats.invoices })}
                </Property>
              )}
            </Properties>

            <Properties
              title={t("clients-billing")}
              action={
                <Button asChild size="xs" variant="ghost" className="text-muted-foreground">
                  <Link href={`/clients/${id}?tab=billing`}>{t("action-edit")}</Link>
                </Button>
              }
            >
              <Property icon={Mail} label={t("clients-row-send-to")} tone={client.billingEmail ? undefined : "muted"} hint={client.ccEmails.length > 0 ? t("clients-cc", { emails: client.ccEmails.join(", ") }) : undefined}>
                {client.billingEmail ?? t("clients-no-billing-email")}
              </Property>
              <Property icon={Coins} label={t("clients-row-rate")}>
                <span className="num">{client.hourlyRate ? t("time-rate-per-hour", { rate: formatMoney(client.hourlyRate, client.currency, intl) }) : client.currency}</span>
              </Property>
              <Property icon={CalendarClock} label={t("clients-row-terms")}>
                {t("clients-pay-days", { days: client.paymentTermsDays })}
              </Property>
              <Property icon={Languages} label={t("clients-row-language")}>
                {t("clients-prop-language", { language: client.language })}
              </Property>
              <Property icon={Receipt} label={t("clients-row-vat")} hint={taxRegimeLabel(t, client.taxRegime)}>
                {taxRegimeShort(t, client.taxRegime)}
              </Property>
              <Property
                icon={MapPin}
                label={t("clients-row-address")}
                hint={[client.addressLine1, client.addressLine2, `${client.postalCode} ${client.city}`, client.registrationNumber].filter(Boolean).join(" · ")}
              >
                {client.city}, {countryLabel(client.country, intl)}
              </Property>
              {client.vatNumber && (
                <VatCheck
                  clientId={id}
                  vatNumber={client.vatNumber}
                  last={check ? { status: check.status, checkedOn: formatInstantDate(check.checkedAt, prefs.timezone, locale), name: check.name, requestIdentifier: check.requestIdentifier, message: check.message } : null}
                />
              )}
            </Properties>

            {client.notes && (
              <Properties title={t("clients-notes")}>
                <p className="line-clamp-6 text-small whitespace-pre-wrap text-soft-foreground">{client.notes}</p>
              </Properties>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

