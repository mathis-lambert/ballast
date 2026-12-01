import type { Metadata } from "next";
import { amountsLabel, countryLabel } from "@/i18n/format";
import { taxRegimeLabel, taxRegimeShort } from "@/i18n/domain/invoice";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { Button } from "@/components/ui/button";
import { Expandable } from "@/components/app/data/expandable";
import { ChevronRight, Plus } from "lucide-react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { formatDateShort, todayIn } from "@/core/dates";
import { dec, formatMoney } from "@/core/money";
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

  const outstanding: Record<string, string> = {};
  for (const s of stats.values()) for (const [c, v] of Object.entries(s.outstanding)) outstanding[c] = dec(outstanding[c] ?? "0").plus(dec(v)).toFixed(2);
  const owed = amountsLabel(outstanding, intl);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title={t("clients-title")}
        description={
          <span className="num">
            {t("clients-active-count", { count: active.length })}
            {owed && (
              <>
                {" · "}
                <span className="font-medium text-foreground">{owed}</span> {t("clients-outstanding")}
              </>
            )}
          </span>
        }
        actions={
          <>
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
                <li
                  key={c.id}
                  className="group relative grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3.5 px-4 py-3.5 transition-colors hover:bg-muted/60 @2xl:grid-cols-[32px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_170px_16px]"
                >
                  <ClientAvatar name={clientLabel(c)} />
                  <div className="min-w-0">
                    <Link href={`/clients/${c.id}`} className="block truncate text-body font-medium after:absolute after:inset-0">
                      {clientLabel(c)}
                    </Link>
                    <p className="truncate text-small text-muted-foreground">
                      {c.displayName ? `${c.legalName} · ` : ""}
                      {countryLabel(c.country, intl)}
                    </p>
                  </div>

                  <div className="hidden min-w-0 @2xl:block">
                    <p className="num truncate text-control text-soft-foreground">
                      {c.hourlyRate ? t("clients-rate-hourly", { rate: formatMoney(c.hourlyRate, c.currency, intl) }) : c.currency} · {t("clients-days", { count: c.paymentTermsDays })}
                    </p>
                    <p className="truncate text-meta text-faint" title={taxRegimeLabel(t, c.taxRegime)}>
                      {taxRegimeShort(t, c.taxRegime)}
                    </p>
                  </div>

                  <div className="hidden min-w-0 @2xl:block">
                    <p className="num truncate text-control text-soft-foreground">{invoiced || "—"}</p>
                    <p className="text-meta text-faint">
                      {s?.invoices ? t("clients-invoices-last", { count: s.invoices, date: formatDateShort(s.lastInvoiceDate!, locale) }) : t("clients-no-invoices")}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className={cn("num whitespace-nowrap text-body font-semibold", !due && "font-normal text-muted-foreground")}>{due || t("clients-paid-up")}</p>
                    {s && s.overdue > 0 ? (
                      <p className="text-meta text-bad">{t("clients-overdue", { count: s.overdue })}</p>
                    ) : due ? (
                      <p className="text-meta text-muted-foreground">{t("clients-outstanding")}</p>
                    ) : null}
                  </div>

                  <ChevronRight className="hidden size-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground @2xl:block" />
                </li>
              );
            })}
          </Expandable>
          <p className="-mt-3 px-1 text-meta text-faint">{t("clients-invoiced-year", { year })}</p>
        </>
      )}
    </div>
  );
}
