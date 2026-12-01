"use client";

import { amountsLabel } from "@/i18n/format";
import { unitShortLabel } from "@/i18n/domain/invoice";
import { declarationPeriodLabel } from "@/i18n/domain/period";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, CircleAlert, CircleCheck, Info } from "lucide-react";
import { Component, type ReactNode } from "react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { CopyValue } from "@/components/app/actions/copy";
import { StatusBadge } from "@/components/app/data/status-badge";
import { boxClass, meterTone, textTone } from "@/components/app/layout/styles";
import { TextLink } from "@/components/app/navigation/text-link";
import { RevenueChart } from "@/components/revenue/revenue-chart";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { thresholdTone } from "@/core/compliance/thresholds";
import { isOpen } from "@/core/invoice/status";
import { countryName } from "@/core/countries";
import { daysBetween, formatDateShort, periodLabel } from "@/core/dates";
import { dueTone } from "@/core/format";
import { dec, formatMoney, formatMoneyCompact, formatQuantity } from "@/core/money";
import { useI18n } from "@/i18n/client";
import { dueLabel } from "@/i18n/format";
import { cn } from "@/lib/utils";
import type { ShowInput, ShownBlock, ShowOutput } from "@/server/agent/ui";

/**
 * Renders a `show` call. While the model is still writing it, one placeholder per block; once
 * the server has filled the blocks, the real views. Data always comes from the output.
 */
export function ShowBlocks({ input, output, onReply, today }: { input?: Partial<ShowInput>; output?: ShowOutput; onReply: (text: string) => void; today: string }) {
  if (!output) {
    const n = Math.max(1, Array.isArray(input?.blocks) ? input.blocks.length : 1);
    return (
      <div className="flex flex-col gap-2" aria-busy>
        {Array.from({ length: Math.min(n, 3) }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    );
  }
  if ("error" in output) return null;
  return (
    <div className="flex flex-col gap-2.5">
      {output.blocks.map((b, i) => (
        <Contained key={i}>
          <Block block={b} onReply={onReply} today={today} />
        </Contained>
      ))}
    </div>
  );
}

function Block({ block: b, onReply, today }: { block: ShownBlock; onReply: (text: string) => void; today: string }) {
  const { t, locale, intl } = useI18n();
  switch (b.type) {
    case "invoices":
      return (
        <Surface>
          <ul className="divide-y">
            {b.items.map((i) => (
              <li key={i.id}>
                <Link href={`/invoices/${i.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3.5 py-2.5 hover:bg-muted/60">
                  <span className="min-w-0">
                    <span className="num block truncate text-control font-medium">{i.number ?? t("invoice-status-draft")}</span>
                    <span className="block truncate text-meta text-muted-foreground">
                      {i.clientName}
                      {i.dueDate && isOpen(i.status) ? ` · ${dueLabel(t, daysBetween(today, i.dueDate)).toLowerCase()}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="num text-control font-semibold">{formatMoney(isOpen(i.status) ? i.outstanding : i.total, i.currency, intl)}</span>
                    <StatusBadge status={i.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {b.more > 0 && (
            <div className="border-t px-3.5 py-2">
              <TextLink href="/invoices" arrow className="text-meta">
                {t("assistant-more-invoices", { count: b.more })}
              </TextLink>
            </div>
          )}
        </Surface>
      );

    case "invoice": {
      const inv = b.invoice;
      return (
        <Surface>
          <div className="flex items-start justify-between gap-3 px-3.5 pt-3">
            <div className="min-w-0">
              <p className="num truncate text-body font-semibold">
                {inv.number ?? t("invoice-status-draft")}
                {inv.kind === "credit_note" && <span className="ml-1.5 font-sans text-meta font-normal text-muted-foreground">{t("assistant-credit-note")}</span>}
              </p>
              <p className="truncate text-meta text-muted-foreground">
                {inv.clientName} · {periodLabel(inv, locale)}
              </p>
            </div>
            <StatusBadge status={inv.status} />
          </div>
          <ul className="mt-2.5 flex flex-col gap-1 px-3.5 text-small">
            {inv.lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-soft-foreground">
                  {l.description} <span className="num text-faint">{formatQuantity(l.quantity, 2, intl)} {unitShortLabel(t, l.unit)}</span>
                </span>
                <span className="num shrink-0">{formatMoney(l.amount, inv.currency, intl)}</span>
              </li>
            ))}
            {inv.extraLines > 0 && <li className="text-meta text-faint">{t("assistant-more-lines", { count: inv.extraLines })}</li>}
          </ul>
          <div className="mt-2.5 flex items-center justify-between gap-3 border-t px-3.5 py-2.5">
            <span className="text-meta text-muted-foreground">{inv.status === "partially_paid" ? t("assistant-left", { amount: formatMoney(inv.outstanding, inv.currency, intl) }) : t("assistant-total")}</span>
            <span className="num text-body font-semibold">{formatMoney(inv.total, inv.currency, intl)}</span>
          </div>
          <div className="flex gap-2 border-t px-3.5 py-2.5">
            <Button asChild size="sm">
              <Link href={`/invoices/${inv.id}`}>{inv.status === "draft" ? t("assistant-review-draft") : t("action-open")}</Link>
            </Button>
            {inv.status !== "draft" && (
              <Button asChild size="sm" variant="secondary">
                <a href={`/invoices/${inv.id}/pdf`} target="_blank" rel="noopener">
                  PDF <ArrowUpRight />
                </a>
              </Button>
            )}
          </div>
        </Surface>
      );
    }

    case "client": {
      const c = b.client;
      const owes = amountsLabel(c.outstanding, intl);
      return (
        <Surface>
          <Link href={`/clients/${c.id}`} className="flex items-center gap-3 px-3.5 py-3 hover:bg-muted/60">
            <ClientAvatar name={c.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-control font-medium">{c.name}</span>
              <span className="block truncate text-meta text-muted-foreground">
                {countryName(c.country, locale)} · {c.hourlyRate ? t("assistant-hourly-rate", { rate: formatMoney(c.hourlyRate, c.currency, intl) }) : c.currency} · {t("assistant-days", { count: c.termsDays })}
              </span>
            </span>
          </Link>
          <dl className="grid grid-cols-3 border-t text-meta">
            <Fact label={t("assistant-owes")} value={owes || t("assistant-nothing")} tone={c.overdue ? "bad" : undefined} note={c.overdue ? t("assistant-overdue", { count: c.overdue }) : undefined} />
            <Fact label={t("assistant-pays-in")} value={c.avgDaysToPay === null ? "—" : t("assistant-days", { count: c.avgDaysToPay })} />
            <Fact label={t("assistant-last-invoice")} value={c.lastInvoiceDate ? formatDateShort(c.lastInvoiceDate, locale) : "—"} note={t("assistant-invoices", { count: c.invoices })} />
          </dl>
        </Surface>
      );
    }

    case "figures":
      return (
        <Surface>
          <dl className="grid grid-cols-2 gap-px bg-border">
            <Fact cell label={t("assistant-received-in", { year: b.year })} value={formatMoneyCompact(b.received, "EUR", intl)} />
            <Fact cell label={t("assistant-invoiced-in", { year: b.year })} value={formatMoneyCompact(b.invoiced, "EUR", intl)} />
            <Fact cell label={t("assistant-awaiting")} value={amountsLabel(b.awaiting, intl).split(" + ").map((a) => <span key={a} className="block truncate">{a || t("assistant-nothing")}</span>)} />
            <Fact cell label={t("assistant-contributions")} value={formatMoneyCompact(b.contributions, "EUR", intl)} />
          </dl>
          {b.franchise && (
            <div className="border-t px-3.5 py-2.5">
              <div className="mb-1.5 flex justify-between text-meta">
                <span className="text-muted-foreground">{t("assistant-franchise")}</span>
                <span className={cn("num", toneText(thresholdTone(b.franchise.state), "text-muted-foreground"))}>
                  {t("assistant-share-of", { percent: Math.floor(b.franchise.share * 100), limit: formatMoneyCompact(b.franchise.limit, "EUR", intl) })}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-border">
                <div className={cn("h-full rounded-full", meterTone[thresholdTone(b.franchise.state)])} style={{ width: `${Math.max(1, b.franchise.share * 100)}%` }} />
              </div>
            </div>
          )}
        </Surface>
      );

    case "months":
      return (
        <Surface className="p-3.5">
          <p className="mb-2 text-meta font-medium text-soft-foreground">{t("assistant-month-by-month", { year: b.year })}</p>
          <RevenueChart months={b.months} />
        </Surface>
      );

    case "urssaf": {
      const days = daysBetween(today, b.deadline);
      return (
        <Surface>
          <div className="flex items-start justify-between gap-3 px-3.5 pt-3">
            <div className="min-w-0">
              <p className="text-meta text-muted-foreground">URSSAF · {declarationPeriodLabel(t, b.period, locale)}</p>
              <p className="mt-0.5 text-meta text-soft-foreground">{t("assistant-urssaf-revenue")}</p>
              <CopyValue value={b.revenueRounded} label={t("assistant-urssaf-amount")} className="text-title font-semibold tracking-[-0.02em]">
                {formatMoneyCompact(b.revenueRounded, "EUR", intl)}
              </CopyValue>
            </div>
            {b.filedOn ? (
              <Badge variant="ok" dot>
                {t("assistant-filed", { date: formatDateShort(b.filedOn, locale) })}
              </Badge>
            ) : (
              <Badge variant={DUE_BADGE[dueTone(days)]} dot>
                {dueLabel(t, days)}
              </Badge>
            )}
          </div>
          <ul className="mt-2.5 flex flex-col gap-1 border-t px-3.5 py-2.5 text-small">
            {b.items.map((i) => (
              <li key={i.label} className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-soft-foreground">
                  {i.label} <span className="num text-faint">{t("assistant-percent", { value: formatQuantity(i.rate, 0, intl) })}</span>
                </span>
                <span className="num shrink-0">{formatMoney(i.amount, "EUR", intl)}</span>
              </li>
            ))}
            <li className="mt-1 flex justify-between gap-3 font-semibold">
              <span>{t("assistant-contributions")}</span>
              <span className="num">{formatMoney(b.total, "EUR", intl)}</span>
            </li>
          </ul>
          <div className="flex items-center justify-between gap-3 border-t px-3.5 py-2.5">
            <span className="num text-meta text-muted-foreground">
              {t("assistant-urssaf-received", { amount: formatMoney(b.revenue, "EUR", intl) })}{dec(b.fees).gt("0") ? ` · ${t("assistant-urssaf-fees", { amount: formatMoney(b.fees, "EUR", intl) })}` : ""}
            </span>
            <Button asChild size="sm" variant="secondary">
              <Link href={`/revenue?tab=urssaf&year=${b.period.slice(0, 4)}&period=${b.period}`}>{t("action-open")}</Link>
            </Button>
          </div>
        </Surface>
      );
    }

    case "deadlines":
      return (
        <Surface>
          <ul className="divide-y">
            {b.items.map((d) => {
              const days = daysBetween(today, d.date);
              return (
                <li key={`${d.kind}-${d.label}`}>
                  <Link href={d.href} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-muted/60">
                    <CalendarClock className={cn("size-4 shrink-0", toneText(dueTone(days), "text-faint"))} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-control">{d.label}</span>
                      {d.detail && <span className="num block truncate text-meta text-muted-foreground">{d.detail}</span>}
                    </span>
                    <span className={cn("shrink-0 text-meta", toneText(dueTone(days), "text-muted-foreground"))}>{dueLabel(t, days)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Surface>
      );

    case "note": {
      const Icon = b.tone === "warn" ? CircleAlert : b.tone === "ok" ? CircleCheck : Info;
      return (
        <Alert variant={b.tone}>
          <Icon />
          <span className="col-start-2">{b.text}</span>
        </Alert>
      );
    }

    case "links":
      return (
        <div className="flex flex-wrap gap-2">
          {b.items.map((l) => (
            <Button key={l.href} asChild size="sm" variant="secondary">
              <Link href={l.href}>{l.label}</Link>
            </Button>
          ))}
        </div>
      );

    case "replies":
      return (
        <div className="flex flex-wrap gap-1.5">
          {b.items.map((r) => (
            <Button key={r} variant="outline" size="sm" className="h-auto whitespace-normal rounded-full py-1 text-left font-normal" onClick={() => onReply(r)}>
              {r}
            </Button>
          ))}
        </div>
      );
  }
}

type Tone = "ink" | "warn" | "bad";
/** A tone as text colour; `quiet` when all is well, so only what needs attention stands out. */
const toneText = (tone: Tone, quiet: string) => (tone === "ink" ? quiet : textTone[tone]);
const DUE_BADGE = { ink: "secondary", warn: "warn", bad: "bad" } as const;

/** A block that fails to render drops out quietly instead of taking the page down with it. */
class Contained extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <BlockFailed /> : this.props.children;
  }
}

function BlockFailed() {
  const { t } = useI18n();
  return <p className="text-meta text-faint">{t("assistant-block-failed")}</p>;
}




function Surface({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(boxClass, className)}>{children}</div>;
}

function Fact({ label, value, note, tone, cell }: { label: string; value: ReactNode; note?: string; tone?: "bad"; cell?: boolean }) {
  return (
    <div className={cn("min-w-0 px-3.5 py-2.5", cell && "bg-card")}>
      <dt className="truncate text-meta text-muted-foreground">{label}</dt>
      <dd className={cn("num truncate text-control font-semibold", tone === "bad" && "text-bad")}>{value}</dd>
      {note && <dd className="truncate text-caption text-faint">{note}</dd>}
    </div>
  );
}
