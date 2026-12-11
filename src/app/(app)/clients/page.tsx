import type { Metadata } from "next";
import { amountsLabel, countryLabel } from "@/i18n/format";
import { taxRegimeLabel } from "@/i18n/domain/invoice";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { Button } from "@/components/ui/button";
import { Expandable } from "@/components/app/data/expandable";
import { Plus } from "lucide-react";
import { Hint } from "@/components/app/data/hint";
import { ClientsNav } from "@/components/clients/clients-nav";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { formatDateShort, todayIn } from "@/core/dates";
import { formatMoney } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { clientLabel, clientStats, listClients } from "@/server/services/clients/clients";
import { getPreferences } from "@/server/services/workspace/settings";
import { EmptyState } from "@/components/app/data/empty-state";
import { boxClass } from "@/components/app/layout/styles";
import { TabNav } from "@/components/app/navigation/tab-nav";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("clients-title") };
}

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  await requireUser();
  const [{ t, locale, intl }, params, prefs] = await Promise.all([getI18n(), searchParams, getPreferences(db())]);
  const showArchived = params.archived === "1";
  const year = todayIn(prefs.timezone).slice(0, 4);
  const [all, stats] = await Promise.all([listClients(db(), { includeArchived: true }), clientStats(db(), year)]);
  const active = all.filter((c) => !c.archivedAt);
  const archived = all.filter((c) => c.archivedAt);
  const shown = showArchived ? archived : active;


  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title={t("clients-title")}
        actions={
          <>
            <ClientsNav active="clients" />
            <Button asChild>
              <Link href="/clients/new">
                <Plus /> {t("clients-new")}
              </Link>
            </Button>
          </>
        }
      />

      {all.length === 0 ? (
        <EmptyState title={t("clients-empty-title")} action={<Button asChild><Link href="/clients/new">{t("clients-empty-action")}</Link></Button>}>
          {t("clients-empty-body")}
        </EmptyState>
      ) : (
        <>
          {archived.length > 0 && (
            <TabNav
              label={t("clients-filter-label")}
              className="-mb-2"
              items={[
                { href: "/clients", label: t("clients-tab-active"), active: !showArchived, count: active.length },
                { href: "/clients?archived=1", label: t("clients-tab-archived"), active: showArchived, count: archived.length },
              ]}
            />
          )}

          {/* Column names, once, above the rows. */}
          <div className="-mb-4 hidden grid-cols-[32px_minmax(0,1fr)_140px_150px_150px] gap-x-3 px-4 text-meta text-faint @2xl:grid" aria-hidden>
            <span />
            <span />
            <span>{t("clients-col-rate")}</span>
            <span className="text-right">{t("clients-stat-invoiced", { year })}</span>
            <span className="text-right">{t("clients-stat-outstanding")}</span>
          </div>
          <Expandable
            initial={20}
            searchFrom={10}
            className={boxClass}
            listClassName="divide-y"
            searchKeys={shown.map((c) => [c.displayName, c.legalName, c.city, countryLabel(c.country, intl), c.vatNumber, c.billingEmail].filter(Boolean).join(" "))}
            noun={[t("clients-noun-one"), t("clients-noun-other")]}
            emptyText={t("clients-archived-empty")}
          >
            {shown.map((c) => {
              const s = stats.get(c.id);
              const due = amountsLabel(s?.outstanding ?? {}, intl);
              const invoiced = amountsLabel(s?.invoicedThisYear ?? {}, intl);
              return (
                <li key={c.id} className="group relative grid h-12 grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 transition-colors hover:bg-muted/60 @2xl:grid-cols-[32px_minmax(0,1fr)_140px_150px_150px]">
                  <ClientAvatar name={clientLabel(c)} logo={c.logoFileId} />
                  <div className="flex min-w-0 items-baseline gap-2.5">
                    <Link href={`/clients/${c.id}`} className="truncate text-control font-medium after:absolute after:inset-0">
                      {clientLabel(c)}
                    </Link>
                    <Hint hint={`${c.legalName} · ${countryLabel(c.country, intl)} · ${taxRegimeLabel(t, c.taxRegime)}`} className="relative z-10 hidden truncate text-small text-faint @xl:inline">
                      {countryLabel(c.country, intl)}
                    </Hint>
                  </div>
                  <span className="num hidden truncate text-small text-muted-foreground @2xl:block">
                    {c.hourlyRate ? t("time-rate-per-hour", { rate: formatMoney(c.hourlyRate, c.currency, intl) }) : c.currency}
                  </span>
                  <Hint
                    hint={s?.invoices ? t("clients-invoices-last", { count: s.invoices, date: formatDateShort(s.lastInvoiceDate!, locale) }) : t("clients-no-invoices")}
                    className="num relative z-10 hidden truncate text-right text-small text-muted-foreground @2xl:block"
                  >
                    {invoiced || "—"}
                  </Hint>
                  <span className={cn("num text-right text-control whitespace-nowrap", s && s.overdue > 0 ? "text-bad" : due ? "font-medium text-foreground" : "text-faint")}>
                    {s && s.overdue > 0 ? <Hint hint={t("clients-overdue", { count: s.overdue })} className="relative z-10">{due}</Hint> : due || t("clients-paid-up")}
                  </span>
                </li>
              );
            })}
          </Expandable>
        </>
      )}
    </div>
  );
}
