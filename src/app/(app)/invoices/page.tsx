import type { Metadata } from "next";
import { isOpen } from "@/core/invoice/status";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { TabNav } from "@/components/app/navigation/tab-nav";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Button } from "@/components/ui/button";
import { Plus, Search } from "lucide-react";
import { InvoiceList } from "@/components/invoices/invoice-list";
import { todayIn } from "@/core/dates";
import { formatMoney, sum } from "@/core/money";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { listInvoices, type InvoiceListItem } from "@/server/services/invoicing/invoices";
import { getPreferences } from "@/server/services/workspace/settings";
import { EmptyState } from "@/components/app/data/empty-state";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("invoices-title") };
}


type FilterId = "all" | "open" | "overdue" | "drafts" | "paid" | "credit";

const FILTERS: { id: FilterId; match: (i: InvoiceListItem) => boolean }[] = [
  { id: "all", match: () => true },
  { id: "open", match: (i) => i.kind === "invoice" && isOpen(i.status) },
  { id: "overdue", match: (i) => i.status === "overdue" },
  { id: "drafts", match: (i) => i.status === "draft" },
  { id: "paid", match: (i) => i.status === "paid" },
  { id: "credit", match: (i) => i.kind === "credit_note" },
];

function filterLabels(t: Translate): Record<FilterId, string> {
  return {
    all: t("invoices-filter-all"),
    open: t("invoices-filter-open"),
    overdue: t("invoices-filter-overdue"),
    drafts: t("invoices-filter-drafts"),
    paid: t("invoices-filter-paid"),
    credit: t("invoices-filter-credit"),
  };
}

function byCurrency(list: InvoiceListItem[], field: "outstanding" | "total", intl: string): string {
  const map = new Map<string, string[]>();
  for (const i of list) map.set(i.currency, [...(map.get(i.currency) ?? []), i[field]]);
  return [...map].map(([c, v]) => formatMoney(sum(v), c, intl)).join(" + ");
}

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  await requireUser();
  const { t, intl } = await getI18n();
  const labels = filterLabels(t);
  const params = await searchParams;
  const filter = FILTERS.find((f) => f.id === params.filter) ?? FILTERS[0]!;
  const query = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const [all, prefs] = await Promise.all([listInvoices(db(), { query: query || undefined }), getPreferences(db())]);
  const today = todayIn(prefs.timezone);
  const items = all.filter(filter.match);

  const open = all.filter((i) => i.kind === "invoice" && isOpen(i.status));
  const overdue = open.filter((i) => i.status === "overdue");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        title={t("invoices-title")}
        description={
          <span className="num">
            {open.length === 0 ? (
              t("invoices-nothing-awaiting")
            ) : (
              <>
                <span className="font-medium text-foreground">{byCurrency(open, "outstanding", intl)}</span> {t("invoices-awaiting")}
                {overdue.length > 0 && (
                  <>
                    {", "}
                    <span className="font-medium text-bad">{t("invoices-overdue-amount", { amount: byCurrency(overdue, "outstanding", intl) })}</span>
                  </>
                )}
              </>
            )}
          </span>
        }
        actions={
          <>
            <Button asChild variant="ghost">
              <Link href="/invoices/import">
                {t("invoices-record-existing")}
              </Link>
            </Button>
            <Button asChild>
              <Link href="/invoices/new">
                <Plus /> {t("invoices-new-title")}
              </Link>
            </Button>
          </>
        }
      />

      {all.length === 0 && !query ? (
        <EmptyState
          title={t("invoices-empty-title")}
          action={
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/invoices/new">
                  {t("invoices-empty-create")}
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/invoices/import">{t("invoices-empty-record")}</Link>
              </Button>
            </div>
          }
        >
          {t("invoices-empty-text")}
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-col-reverse gap-3 border-b @xl:flex-row @xl:items-end @xl:justify-between">
            <TabNav
              label={t("invoices-filter-label")}
              bare
              items={FILTERS.flatMap((f) => {
                const count = all.filter(f.match).length;
                if (count === 0 && f.id !== "all" && f.id !== filter.id) return [];
                return [
                  {
                    href: `/invoices?${new URLSearchParams({ ...(f.id !== "all" && { filter: f.id }), ...(query && { q: query }) })}`,
                    label: labels[f.id],
                    active: filter.id === f.id,
                    count,
                    countTone: f.id === "overdue" ? ("bad" as const) : ("neutral" as const),
                  },
                ];
              })}
            />
            <form className="mb-2.5 @xl:w-64">
              {filter.id !== "all" && <input type="hidden" name="filter" value={filter.id} />}
              <InputGroup>
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput name="q" defaultValue={query} type="search" placeholder={t("invoices-search.placeholder")} aria-label={t("invoices-search.aria-label")} />
              </InputGroup>
            </form>
          </div>

          <InvoiceList items={items} today={today} emptyText={query ? t("invoices-no-results", { query }) : t("invoices-empty-view")} />
        </>
      )}
    </div>
  );
}
