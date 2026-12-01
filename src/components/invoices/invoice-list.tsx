import Link from "next/link";
import { ArrowUpRight, Check, CircleAlert, CircleDashed, Download, RotateCcw, Send } from "lucide-react";
import { daysBetween, formatDateShort, periodLabel } from "@/core/dates";
import { formatMoney, sum } from "@/core/money";
import { groupBy } from "@/core/group";
import { IconButton } from "@/components/app/actions/icon-button";
import { dueTone } from "@/core/format";
import type { InvoiceListItem } from "@/server/services/invoicing/invoices";
import { MonthGroups } from "@/components/app/data/month-groups";
import { ListEmpty } from "@/components/app/data/list-empty";
import { type TextTone, textTone } from "@/components/app/layout/styles";
import { cn } from "@/lib/utils";
import { statusLabel } from "@/i18n/domain/invoice";
import { dueLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";

/** What the status means for this invoice today, in words. */
function statusLine(t: Translate, intl: string, i: InvoiceListItem, today: string): { text: string; tone: TextTone } {
  switch (i.status) {
    case "draft":
      return { text: t("invoices-line-draft"), tone: "muted" };
    case "issued":
      return { text: t("invoices-line-issued"), tone: "ink" };
    case "sent": {
      if (!i.dueDate) return { text: statusLabel(t, "sent"), tone: "ink" };
      const days = daysBetween(today, i.dueDate);
      return { text: dueLabel(t, days), tone: dueTone(days, 3) };
    }
    case "overdue": {
      return { text: i.dueDate ? dueLabel(t, daysBetween(today, i.dueDate)) : statusLabel(t, "overdue"), tone: "bad" };
    }
    case "partially_paid":
      return { text: t("invoices-line-left", { amount: formatMoney(i.outstanding, i.currency, intl) }), tone: "warn" };
    case "paid":
      return { text: statusLabel(t, "paid"), tone: "ok" };
    case "credited":
      return { text: t("invoices-line-credited"), tone: "muted" };
  }
}

const ICONS = {
  draft: { icon: CircleDashed, className: "text-faint" },
  issued: { icon: ArrowUpRight, className: "text-brand" },
  sent: { icon: Send, className: "text-brand" },
  overdue: { icon: CircleAlert, className: "text-bad" },
  partially_paid: { icon: CircleAlert, className: "text-warn" },
  paid: { icon: Check, className: "text-ok" },
  credited: { icon: RotateCcw, className: "text-faint" },
} as const;

function totals(rows: readonly InvoiceListItem[], intl: string): string {
  const byCurrency = groupBy(rows.filter((r) => r.state === "issued"), (r) => r.currency);
  return [...byCurrency].map(([c, list]) => formatMoney(sum(list.map((r) => r.total)), c, intl)).join(" · ");
}

/** A server component: the list reads the request language itself. */
export async function InvoiceList({
  items,
  today,
  hideClient,
  emptyText,
}: {
  items: InvoiceListItem[];
  today: string;
  hideClient?: boolean;
  emptyText?: string;
}) {
  const { t, locale, intl } = await getI18n();
  if (items.length === 0) return <ListEmpty>{emptyText ?? t("invoices-list-empty")}</ListEmpty>;

  return (
    <MonthGroups items={items} month={(i) => i.issueDate.slice(0, 7)} total={(rows) => totals(rows, intl)}>
      {(i) => {
        const { icon: Icon, className } = ICONS[i.status];
        const line = statusLine(t, intl, i, today);
        return (
          <li key={i.id} className="group relative grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-0.5 px-4 py-3 transition-colors hover:bg-muted/60 @xl:grid-cols-[20px_minmax(0,1.2fr)_minmax(0,1fr)_140px_28px] @3xl:grid-cols-[20px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_150px_28px]">
            <Icon className={cn("size-4", className)} strokeWidth={2} aria-hidden />

            <div className="min-w-0">
              <Link href={`/invoices/${i.id}`} className="num block truncate text-body font-medium text-foreground after:absolute after:inset-0">
                {i.number ?? t("invoices-draft-number")}
                {i.kind === "credit_note" && <span className="ml-2 font-sans text-meta font-normal text-muted-foreground">{t("invoices-credit-note")}</span>}
              </Link>
              {!hideClient && <p className="truncate text-small text-muted-foreground">{i.clientName}</p>}
            </div>

            <div className="hidden min-w-0 @3xl:block">
              <p className="truncate text-control text-soft-foreground">{periodLabel(i, locale)}</p>
              <p className="text-meta text-faint">
                {i.state === "draft" ? t("invoices-not-issued") : i.source === "imported" ? t("invoices-recorded-elsewhere") : t("invoices-issued-on", { date: formatDateShort(i.issueDate, locale) })}
              </p>
            </div>

            <p className={cn("hidden truncate text-control @xl:block", textTone[line.tone])}>{line.text}</p>

            <div className="text-right">
              <p className="num whitespace-nowrap text-body font-semibold">{formatMoney(i.total, i.currency, intl)}</p>
              <p className={cn("text-meta @xl:hidden", textTone[line.tone])}>{line.text}</p>
            </div>

            <div className="relative z-10 hidden justify-end @xl:flex">
              {i.state === "issued" && (
                <IconButton asChild label={t("invoices-download-pdf")} className="text-faint opacity-0 focus-visible:opacity-100 group-hover:opacity-100">
                  <a href={`/invoices/${i.id}/pdf?download`}>
                    <Download />
                  </a>
                </IconButton>
              )}
            </div>
          </li>
        );
      }}
    </MonthGroups>
  );
}
