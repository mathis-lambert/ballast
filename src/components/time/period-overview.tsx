import Link from "next/link";
import { Check, FileText } from "lucide-react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { ListEmpty } from "@/components/app/data/list-empty";
import { Stat, StatGrid } from "@/components/app/data/stat";
import { boxClass } from "@/components/app/layout/styles";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/app/data/hint";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dec, formatMoney, formatQuantity } from "@/core/money";
import { roundHours } from "@/core/time/entries";
import { amountsLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/utils";
import type { PeriodReport } from "@/server/services/time/period";
import { projectTone } from "./colors";
import { InvoiceTimeDialog } from "./invoice-time-dialog";

/** 22500 s → "6,25" (hours with two decimals, as on invoices). */
function hoursText(seconds: number, intl: string): string {
  return formatQuantity(roundHours(seconds, "hundredth"), 2, intl);
}

/** One figure across currencies: euros when converted ("≈" unless everything is in euros), else each currency. */
function moneyText(value: Record<string, string>, eur: string | null, intl: string): { main: string; detail: string | null } {
  const currencies = Object.keys(value);
  if (currencies.length === 0) return { main: formatMoney("0", "EUR", intl), detail: null };
  if (currencies.length === 1 && currencies[0] === "EUR") return { main: formatMoney(value.EUR!, "EUR", intl), detail: null };
  if (eur === null) return { main: amountsLabel(value, intl), detail: null };
  return { main: `≈ ${formatMoney(eur, "EUR", intl)}`, detail: amountsLabel(value, intl) };
}

/** "3 currencies", the amount in each on hover: one short line however many there are. */
function CurrencyNote({ value, intl, label }: { value: Record<string, string>; intl: string; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-help underline decoration-dotted underline-offset-2">{label}</TooltipTrigger>
      <TooltipContent className="num">
        {Object.entries(value).map(([cur, amount]) => (
          <span key={cur} className="block">
            {formatMoney(amount, cur, intl)}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

/** Hours, the value they generate, the pace of a period in progress, and what is left to invoice. */
export async function PeriodSummary({ report, kind, current }: { report: PeriodReport; kind: "week" | "month"; current: boolean }) {
  const { t, intl } = await getI18n();
  const { total, pace } = report;
  const value = moneyText(total.value, total.valueEur, intl);
  const unbilled = moneyText(total.unbilledValue, total.unbilledEur, intl);
  const projected = pace && moneyText(pace.projectedValue, pace.projectedEur, intl);
  const nonBillable = total.seconds - total.billableSeconds;

  return (
    <StatGrid>
      <Stat
        label={t("time-stat-hours")}
        value={`${hoursText(total.seconds, intl)} h`}
        note={nonBillable > 0 ? t("time-stat-hours-split", { other: hoursText(nonBillable, intl) }) : undefined}
      />
      <Stat
        label={t("time-stat-value")}
        value={value.main}
        note={value.detail && <CurrencyNote value={total.value} intl={intl} label={t("time-stat-currencies", { count: Object.keys(total.value).length })} />}
      />
      {/* A forecast says something only while working days are left. */}
      {pace && current && pace.remaining > 0 ? (
        <Stat
          label={t(kind === "month" ? "time-stat-pace-month" : "time-stat-pace-week")}
          value={`≈ ${hoursText(pace.projectedSeconds, intl)} h`}
          note={projected!.main}
        />
      ) : (
        <Stat
          label={t("time-stat-per-day")}
          value={`${hoursText(total.seconds / Math.max(1, report.days.length), intl)} h`}
        />
      )}
      <Stat
        label={t("time-stat-unbilled")}
        value={total.unbilledSeconds ? `${hoursText(total.unbilledSeconds, intl)} h` : t("time-stat-unbilled-none")}
        tone={total.unbilledSeconds ? undefined : "muted"}
        note={total.unbilledSeconds ? unbilled.main : undefined}
      />
    </StatGrid>
  );
}

/**
 * Each client of the period: hours and their share, projects, value, the agreed volume and where
 * it ends at this pace, and what to do about invoicing, right on the row.
 */
export async function ClientBreakdown({ report, today }: { report: PeriodReport; today: string }) {
  const { t, intl } = await getI18n();
  const max = Math.max(1, ...report.clients.map((c) => c.seconds));
  if (report.clients.length === 0) return <ListEmpty>{t("time-period-empty")}</ListEmpty>;

  return (
    <ul className={cn(boxClass, "divide-y")}>
      {report.clients.map((c) => {
        const value = moneyText(c.value, c.valueEur, intl);
        const b = c.budget;
        const projectedOver = !!b?.projectedHours && dec(b.projectedHours).gt(b.volumeHours);
        const projects = (
          <span className="flex flex-col gap-0.5">
            {c.projects.map((p) => (
              <span key={p.id} className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", projectTone(p.color).dot)} />
                {p.name} <span className="num ml-auto pl-3 opacity-70">{hoursText(p.seconds, intl)} h</span>
              </span>
            ))}
          </span>
        );
        return (
          <li key={c.clientId} className="grid min-h-12 grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2 @2xl:grid-cols-[32px_minmax(0,160px)_minmax(0,1fr)_88px_110px_auto]">
            <ClientAvatar name={c.name} logo={c.logo} />
            <Link href={`/clients/${c.clientId}`} className="truncate text-control font-medium text-foreground hover:underline">
              {c.name}
            </Link>
            {/* The client's share of the period, split by project; the projects on hover. */}
            <Hint hint={projects} className="hidden @2xl:block">
              <span className="flex h-1.5 overflow-hidden rounded-full bg-muted" style={{ width: `${Math.max(4, (c.seconds / max) * 100)}%` }}>
                {c.projects.map((p) => (
                  <span key={p.id} className={projectTone(p.color).dot} style={{ width: `${(p.seconds / c.seconds) * 100}%` }} />
                ))}
              </span>
            </Hint>
            <span className="num hidden text-right text-control font-medium @2xl:block">{hoursText(c.seconds, intl)} h</span>
            <span className="num hidden text-right text-small @2xl:block">
              {b ? (
                <Hint
                  hint={`${t("time-client-volume", { used: formatQuantity(b.usedHours, 2, intl), volume: formatQuantity(b.volumeHours, 0, intl) })}${b.projectedHours && b.state !== "over" ? ` · ${t("time-client-volume-pace", { hours: formatQuantity(b.projectedHours, 0, intl) })}` : ""}`}
                  className={b.state === "over" ? "text-bad" : b.state === "warn" || projectedOver ? "text-warn" : "text-muted-foreground"}
                >
                  {value.main}
                </Hint>
              ) : (
                <span className="text-muted-foreground">{value.main}</span>
              )}
            </span>

            <div className="flex items-center justify-end gap-2">
              <span className="num text-small text-muted-foreground @2xl:hidden">{hoursText(c.seconds, intl)} h</span>
              {c.unbilled ? (
                <InvoiceTimeDialog client={{ id: c.clientId, name: c.name, timesheetAnnex: c.timesheetAnnex }} from={c.unbilled.from} to={c.unbilled.to} today={today}>
                  <Button size="xs" variant="secondary">
                    <FileText /> {t("time-client-invoice", { hours: hoursText(c.unbilled.seconds, intl) })}
                  </Button>
                </InvoiceTimeDialog>
              ) : c.draft ? (
                <Button asChild size="xs" variant="ghost">
                  <Link href={`/invoices/${c.draft.invoiceId}`}>{t("time-client-draft")}</Link>
                </Button>
              ) : c.issuedSeconds > 0 ? (
                <Hint hint={t("time-client-invoiced")} focusable={false}>
                  <Check className="size-4 text-ok" aria-label={t("time-client-invoiced")} />
                </Hint>
              ) : (
                <span className="text-small text-faint">{t("time-client-nothing")}</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
