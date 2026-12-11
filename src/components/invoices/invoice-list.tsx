import Link from "next/link";
import { ArrowUpRight, Check, CircleAlert, CircleDashed, Download, RotateCcw, Send } from "lucide-react";
import { daysBetween, formatDateShort, periodLabel } from "@/core/dates";
import { formatMoney, sum } from "@/core/money";
import { groupBy } from "@/core/group";
import { IconButton } from "@/components/app/actions/icon-button";
import { Hint } from "@/components/app/data/hint";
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
        // Said in words only when it calls for something (due soon, late, part paid); else the icon says it.
        const notable = i.kind === "invoice" && (i.status === "sent" || i.status === "overdue" || i.status === "partially_paid");
        return (
          <li
            key={i.id}
            className="group relative grid h-11 grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 transition-colors hover:bg-muted/60 @xl:grid-cols-[16px_minmax(0,1fr)_auto_auto_24px]"
          >
            <Hint hint={line.text} focusable={false} className="relative z-10 flex">
              <Icon className={cn("size-4", className)} strokeWidth={2} aria-label={line.text} />
            </Hint>

            <div className="flex min-w-0 items-baseline gap-3">
              <Link href={`/invoices/${i.id}`} className={cn("num shrink-0 truncate text-control font-medium after:absolute after:inset-0", i.number ? "text-foreground" : "text-muted-foreground")}>
                {i.number ?? t("invoices-draft-number")}
              </Link>
              {i.kind === "credit_note" && <span className="shrink-0 text-meta text-muted-foreground">{t("invoices-credit-note")}</span>}
              {!hideClient && <span className="truncate text-control text-soft-foreground">{i.clientName}</span>}
              {/* The period, when it isn't the month the row is listed under. */}
              {i.periodStart && i.periodStart.slice(0, 7) !== i.issueDate.slice(0, 7) && <span className="hidden truncate text-small text-faint @3xl:inline">{periodLabel(i, locale)}</span>}
            </div>

            <span className={cn("hidden text-small whitespace-nowrap @xl:inline", notable ? textTone[line.tone] : "text-faint")}>
              {notable ? line.text : i.state === "draft" ? "" : formatDateShort(i.issueDate, locale)}
            </span>

            <span className="num text-right text-control font-medium whitespace-nowrap">{formatMoney(i.total, i.currency, intl)}</span>

            <div className="relative z-10 hidden justify-end @xl:flex">
              {i.state === "issued" && (
                <IconButton asChild label={t("invoices-download-pdf")} className="size-6 text-faint opacity-0 focus-visible:opacity-100 group-hover:opacity-100">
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
