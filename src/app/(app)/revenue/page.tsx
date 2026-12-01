import type { Metadata } from "next";
import { paymentMethodLabel } from "@/i18n/domain/invoice";
import { declarationPeriodLabel } from "@/i18n/domain/period";
import { MonthGroups } from "@/components/app/data/month-groups";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronRight, CircleAlert, CircleDashed, Clock, Download } from "lucide-react";
import { RevenueChart } from "@/components/revenue/revenue-chart";
import { estimateContributions, quarterOf, type ContributionRate } from "@/core/compliance/urssaf";
import { thresholdTone, type ThresholdReading, type ThresholdState } from "@/core/compliance/thresholds";
import { daysBetween, formatDate, formatDateShort, formatDayMonth, monthName, todayIn } from "@/core/dates";
import { dec, formatMoney, formatMoneyCompact, formatQuantity, sum } from "@/core/money";
import { dueTone } from "@/core/format";
import { dueLabel } from "@/i18n/format";
import { activityKindLabel, contributionLabel, taxStatusLabel, thresholdLabel, thresholdNote } from "@/i18n/domain/thresholds";import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import type { Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { ledger, monthlyFigures, nextUrssafPeriod, urssafFilingCandidates, urssafPeriodRange, urssafSummaries, type LedgerEntry, type MonthFigures, type UrssafSummary } from "@/server/services/compliance/revenue";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { thresholdReport, type ThresholdReport } from "@/server/services/compliance/thresholds";
import { CopyValue } from "@/components/app/actions/copy";
import { markUrssafAction, unmarkUrssafAction } from "./actions";
import { UrssafFilingForm } from "./filing-form";
import { ListEmpty } from "@/components/app/data/list-empty";
import { Stat, StatGrid } from "@/components/app/data/stat";
import { boxClass, meterTone, textTone } from "@/components/app/layout/styles";
import { PageHeader } from "@/components/app/layout/page-header";
import { SegmentedNav, TabNav } from "@/components/app/navigation/tab-nav";
import { ActionButton } from "@/components/form/action-form";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("revenue-title") };
}

/** Whole euros, in the interface's number format: `const whole = wholeIn(intl)`. */
const wholeIn = (intl: string) => (v: string) => formatMoneyCompact(v, "EUR", intl);

type PeriodState = { kind: "declared"; text: string } | { kind: "open"; text: string } | { kind: "due"; text: string; soon: boolean } | { kind: "late"; text: string };

function periodState(period: string, current: string, deadline: string, filedAt: string | null | undefined, today: string, t: Translate, locale: Locale): PeriodState {
  if (filedAt) return { kind: "declared", text: t("revenue-declared-on", { date: formatDateShort(filedAt, locale) }) };
  if (period === current) return { kind: "open", text: t("revenue-in-progress") };
  const days = daysBetween(today, deadline);
  if (days < 0) return { kind: "late", text: dueLabel(t, days) };
  return { kind: "due", text: dueLabel(t, days), soon: dueTone(days) === "warn" };
}

const STATE_STYLE = {
  declared: { icon: Check, iconClass: "text-ok", text: "text-ok" },
  open: { icon: CircleDashed, iconClass: "text-faint", text: "text-muted-foreground" },
  due: { icon: Clock, iconClass: "text-brand", text: "text-soft-foreground" },
  late: { icon: CircleAlert, iconClass: "text-bad", text: "text-bad" },
} as const;

/** Text colour of a period state: due soon reads as a warning. */
function stateTone(state: PeriodState): string {
  return state.kind === "due" && state.soon ? "text-warn" : STATE_STYLE[state.kind].text;
}

function StateIcon({ state, className }: { state: PeriodState; className?: string }) {
  const { icon: Icon, iconClass } = STATE_STYLE[state.kind];
  return <Icon className={cn("size-4 shrink-0", iconClass, className)} strokeWidth={2} aria-hidden />;
}

const TABS = [
  ["summary", "revenue-tab-summary", "revenue-tab-summary"],
  ["urssaf", "revenue-tab-urssaf", "revenue-tab-urssaf-short"],
  ["ledger", "revenue-tab-ledger", "revenue-tab-ledger-short"],
] as const;
type Tab = (typeof TABS)[number][0];

export default async function RevenuePage({ searchParams }: PageProps<"/revenue">) {
  await requireUser();
  const { t, locale, intl } = await getI18n();
  const whole = wholeIn(intl);
  const params = await searchParams;
  const [prefs, profile] = await Promise.all([getPreferences(db()), getBusinessProfile(db())]);
  const today = todayIn(prefs.timezone);
  const thisYear = today.slice(0, 4);
  const thisMonth = today.slice(0, 7);
  const quarterly = prefs.urssafFrequency === "quarterly";
  const current = quarterly ? quarterOf(thisMonth) : thisMonth;
  const year = typeof params.year === "string" && /^\d{4}$/.test(params.year) ? params.year : thisYear;

  const start = profile?.activityStartDate ?? null;
  // Monthly or quarterly URSSAF declarations and flat-rate contributions only exist in the micro regime.
  const micro = profile?.taxStatus !== "real";
  const tabs = TABS.filter(([k]) => micro || k !== "urssaf");
  const tab: Tab = tabs.some(([k]) => k === params.tab) ? (params.tab as Tab) : "summary";

  // Every declaration period of the selected year since the activity started, up to the current one, most recent first.
  const yearPeriods = (quarterly ? [1, 2, 3, 4].map((q) => `${year}-Q${q}`) : Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`))
    .filter((p) => micro && p <= current && (!start || urssafPeriodRange(p).to >= start))
    .reverse();

  // The year's ledger once: the URSSAF periods and the threshold report reuse it.
  const [entries, figures] = await Promise.all([ledger(db(), `${year}-01-01`, `${year}-12-31`), tab === "summary" ? monthlyFigures(db(), year) : null]);
  const received = sum(entries.map((e) => e.amountEur)).toFixed(2);
  const [summaries, thresholds] = await Promise.all([
    urssafSummaries(db(), yearPeriods, entries),
    tab === "summary" ? thresholdReport(db(), Number(year), { received, invoiced: figures ? sum(figures.map((f) => f.invoicedEur)).toFixed(2) : undefined }) : null,
  ]);
  const rows = summaries.map((s) => ({
    ...s,
    state: periodState(s.period, current, s.deadline, s.declared?.filedAt, today, t, locale),
  }));
  const late = rows.filter((r) => r.state.kind === "late").length;
  const todo = rows.filter((r) => r.state.kind === "late" || r.state.kind === "due");
  const next = todo.at(-1) ?? null; // the oldest one still to declare

  const href = (q: { tab?: Tab; year?: string; period?: string }) => {
    const t = q.tab ?? tab;
    const sp = new URLSearchParams({
      ...(t !== "summary" && { tab: t }),
      year: q.year ?? year,
      ...(q.period && { period: q.period }),
    });
    return `/revenue?${sp}`;
  };
  const firstYear = Math.min(Number(start?.slice(0, 4) ?? thisYear), Number(thisYear) - (start ? 0 : 1), Number(year));
  const years = Array.from({ length: Number(thisYear) - firstYear + 1 }, (_, i) => String(firstYear + i)).slice(-4);
  if (!years.includes(year)) years.unshift(year);

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        className="mb-0"
        title={t("revenue-title")}
        description={
          <>
            <span className="num font-medium text-foreground">{whole(received)}</span> {t("revenue-received-in", { year })}
            {late > 0 ? (
              <span className="text-bad"> · {t("revenue-declarations-late", { count: late })}</span>
            ) : todo.length > 0 ? (
              <> · {t("revenue-declarations-to-file", { count: todo.length })}</>
            ) : rows.length > 0 ? (
              <> · {t("revenue-declarations-up-to-date")}</>
            ) : null}
          </>
        }
        actions={years.length > 1 && <SegmentedNav label={t("revenue-year-label")} items={years.map((y) => ({ href: href({ year: y }), label: y, active: y === year }))} />}
      />

      <TabNav
        label={t("revenue-view-label")}
        className="-mb-2"
        items={tabs.map(([key, label, short]) => ({
          href: href({ tab: key }),
          active: tab === key,
          label: (
            <>
              <span className="@xl:hidden">{t(short)}</span>
              <span className="hidden @xl:inline">{t(label)}</span>
            </>
          ),
          count: key === "urssaf" ? todo.length : key === "ledger" ? entries.length : 0,
          countTone: key === "urssaf" ? (late > 0 ? "bad" : "warn") : "neutral",
        }))}
      />

      {tab === "summary" && (
        <SummaryTab
          year={year}
          received={received}
          figures={figures!}
          contributionRates={prefs.contributionRates}
          micro={micro}
          thresholds={thresholds}
          next={next}
          upToDate={rows.length > 0 && todo.length === 0}
          urssafHref={href({ tab: "urssaf", period: next?.period })}
        />
      )}

      {tab === "urssaf" && (
        <section className="flex flex-col gap-5">
          <Intro
            action={
              <a href="https://autoentrepreneur.urssaf.fr" target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary", size: "sm" })}>
                autoentrepreneur.urssaf.fr <ArrowUpRight />
              </a>
            }
          >
            {t("revenue-urssaf-intro", { frequency: quarterly ? "quarterly" : "monthly" })}
          </Intro>
          {rows.length === 0 ? (
            <ListEmpty>{start && year < start.slice(0, 4) ? t("revenue-urssaf-before-start", { start: start.slice(0, 4), year }) : t("revenue-urssaf-none", { year })}</ListEmpty>
          ) : (
            <UrssafTab
              rows={rows}
              selected={rows.find((r) => r.period === params.period) ?? next ?? rows.find((r) => r.state.kind !== "open") ?? rows[0]!}
              href={(p) => href({ period: p })}
              today={today}
            />
          )}
        </section>
      )}

      {tab === "ledger" && (
        <section className="flex flex-col gap-5">
          <Intro
            action={
              <a href={`/revenue/ledger.csv?year=${year}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                <Download /> {t("revenue-export-csv")}
              </a>
            }
          >
            {t("revenue-ledger-intro", { year })}
          </Intro>
          <Ledger entries={entries} year={year} />
        </section>
      )}
    </div>
  );
}

function Intro({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 @xl:flex-row @xl:items-center @xl:justify-between">
      <p className="max-w-[640px] text-control text-muted-foreground">{children}</p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

async function SummaryTab({
  year,
  received,
  figures,
  contributionRates,
  micro,
  thresholds,
  next,
  upToDate,
  urssafHref,
}: {
  year: string;
  received: string;
  figures: MonthFigures[];
  contributionRates: ContributionRate[];
  micro: boolean;
  thresholds: ThresholdReport | null;
  next: (UrssafSummary & { state: PeriodState }) | null;
  upToDate: boolean;
  urssafHref: string;
}) {
  const { t, locale, intl } = await getI18n();
  const whole = wholeIn(intl);
  const invoiced = sum(figures.map((f) => f.invoicedEur)).toFixed(2);
  const fees = sum(figures.map((f) => f.feesEur)).toFixed(2);
  const hours = sum(figures.map((f) => f.hours));
  const contributions = estimateContributions(received, contributionRates);
  const unconverted = figures.flatMap((f) => f.unconverted);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <StatGrid columns={micro ? 4 : 3}>
          <Stat
            label={t("revenue-stat-received")}
            value={whole(received)}
            note={fees !== "0.00" ? t("revenue-stat-received-fees", { fees: formatMoney(fees, "EUR", intl) }) : micro ? t("revenue-stat-received-micro") : t("revenue-stat-received-real")}
          />
          <Stat label={t("revenue-stat-invoiced")} value={whole(invoiced)} note={t("revenue-stat-invoiced-note")} />
          <Stat
            label={t("revenue-stat-hours")}
            value={hours.eq("0") ? "—" : formatQuantity(hours.toFixed(2), 2, intl)}
            note={hours.eq("0") ? t("revenue-stat-hours-none") : t("revenue-stat-hours-rate", { rate: formatMoney(dec(invoiced).div(hours).toFixed(2), "EUR", intl) })}
          />
          {micro && <Stat label={t("revenue-stat-contributions")} value={whole(contributions.total)} note={t("revenue-stat-contributions-note")} />}
        </StatGrid>

        {micro && (
          <Link href={urssafHref} className="group flex items-center gap-3.5 rounded-xl px-4 py-3.5 shadow-control transition-colors hover:bg-muted/60">
            {next ? (
              <>
                <StateIcon state={next.state} />
                <div className="min-w-0 flex-1">
                  <p className="text-small font-medium text-soft-foreground">{t("revenue-next-declaration")}</p>
                  <p className="truncate text-control">
                    {declarationPeriodLabel(t, next.period, locale)} · <span className="num font-medium">{whole(next.revenueRounded)}</span>{" "}
                    <span className={next.state.kind === "late" || (next.state.kind === "due" && next.state.soon) ? stateTone(next.state) : "text-muted-foreground"}>· {next.state.text}</span>
                  </p>
                </div>
              </>
            ) : (
              <>
                <Check className="size-4 shrink-0 text-ok" strokeWidth={2} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-small font-medium text-soft-foreground">{t("revenue-declarations")}</p>
                  <p className="text-control text-muted-foreground">{upToDate ? t("revenue-declarations-done", { year }) : t("revenue-declarations-nothing", { year })}</p>
                </div>
              </>
            )}
            <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </section>

      {thresholds && <Thresholds report={thresholds} />}

      <section className="flex flex-col gap-3">
        <h2 className="text-body font-semibold">{t("revenue-month-by-month")}</h2>
        {unconverted.length > 0 && <Alert variant="warn">{t("revenue-unconverted", { invoices: unconverted.join(", ") })}</Alert>}
        <RevenueChart
          months={figures.map((f) => ({
            month: f.month,
            invoiced: f.invoicedEur,
            received: f.receivedEur,
            hours: f.hours,
            fees: f.feesEur,
          }))}
        />
      </section>
    </div>
  );
}

async function UrssafTab({
  rows,
  selected,
  href,
  today,
}: {
  rows: (UrssafSummary & { state: PeriodState })[];
  selected: UrssafSummary & { state: PeriodState };
  href: (period: string) => string;
  today: string;
}) {
  const { t, locale, intl } = await getI18n();
  const whole = wholeIn(intl);
  const { state, period } = selected;
  const toFile = state.kind === "due" || state.kind === "late";
  const [candidates, prefs] = await Promise.all([toFile ? urssafFilingCandidates(db(), period) : null, getPreferences(db())]);
  const declaredWith = [...new Set(selected.declaredElsewhere.map((e) => e.urssafPeriod!))];
  return (
    <div className="grid grid-cols-1 items-start gap-6 @3xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] *:@container">
      <ul className={cn(boxClass, "divide-y")} aria-label={t("revenue-periods-label")}>
        {rows.map((s) => {
          const active = s.period === period;
          return (
            <li key={s.period} className={cn("relative grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 transition-colors", active ? "bg-muted" : "hover:bg-muted/60")}>
              {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" aria-hidden />}
              <StateIcon state={s.state} />
              <div className="min-w-0">
                <Link href={href(s.period)} aria-current={active ? "true" : undefined} className="block truncate text-body font-medium text-foreground after:absolute after:inset-0">
                  {declarationPeriodLabel(t, s.period, locale)}
                </Link>
                <p className={cn("truncate text-meta", stateTone(s.state))}>{s.state.text}</p>
              </div>
              <p className={cn("num text-body", s.revenueEur === "0.00" ? "text-faint" : "font-semibold")}>{whole(s.revenueRounded)}</p>
            </li>
          );
        })}
      </ul>

      <div className={cn(boxClass, "flex flex-col @3xl:sticky-top")}>
        <div className="flex flex-col gap-5 p-5">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-small text-muted-foreground">{state.kind === "open" ? t("revenue-received-so-far", { period: declarationPeriodLabel(t, period, locale) }) : t("revenue-to-declare", { period: declarationPeriodLabel(t, period, locale) })}</p>
              <p className={cn("flex items-center gap-1.5 text-control font-medium", stateTone(state))}>
                <StateIcon state={state} className="size-3.5" />
                {state.kind === "declared" ? t("revenue-declared") : state.text}
              </p>
            </div>
            <CopyValue value={selected.revenueRounded} label={t("revenue-amount-copy")} className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.03em]">
              {whole(selected.revenueRounded)}
            </CopyValue>
            <p className="num mt-1.5 text-meta text-muted-foreground">
              {selected.entries.length === 0 ? t("revenue-declare-zero") : t("revenue-exact-amount", { amount: formatMoney(selected.revenueEur, "EUR", intl) })}
            </p>
            <p className="num text-meta text-muted-foreground">
              {selected.declared?.filedAt
                ? t("revenue-filed-deadline", { filed: formatDateShort(selected.declared.filedAt, locale), deadline: formatDateShort(selected.deadline, locale) })
                : t("revenue-deadline", { deadline: formatDateShort(selected.deadline, locale) })}
            </p>
          </div>

          {!toFile && selected.entries.length > 0 && (
            <ul className="flex flex-col gap-1.5 text-control">
              {selected.entries.map((e) => (
                <li key={e.paymentId} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-soft-foreground">
                    <span className="num text-muted-foreground">{formatDayMonth(e.receivedOn, locale)}</span>{" "}
                    <Link href={`/invoices/${e.invoiceId}`} className="num hover:underline">
                      {e.invoiceNumber}
                    </Link>{" "}
                    <span className="text-muted-foreground">· {e.clientName}</span>
                  </span>
                  <span className="num shrink-0">{formatMoney(e.amountEur, "EUR", intl)}</span>
                </li>
              ))}
            </ul>
          )}

          {declaredWith.length > 0 && (
            <p className="text-meta text-muted-foreground">
              {t("revenue-declared-elsewhere", { count: selected.declaredElsewhere.length, period: declaredWith.map((p) => declarationPeriodLabel(t, p, locale)).join(", ") })}
            </p>
          )}

          {state.kind === "declared" ? (
            <div>
              <ActionButton action={unmarkUrssafAction.bind(null, period)} variant="secondary" size="sm" success={t("revenue-unmarked")}>
                {t("revenue-unmark")}
              </ActionButton>
            </div>
          ) : state.kind === "open" ? (
            <p className="rounded-lg bg-muted px-3 py-2 text-control text-soft-foreground">{t("revenue-period-open", { date: formatDate(selected.deadline, locale) })}</p>
          ) : (
            <UrssafFilingForm
              action={markUrssafAction.bind(null, period)}
              own={candidates!.own}
              next={candidates!.next}
              nextPeriodLabel={declarationPeriodLabel(t, nextUrssafPeriod(period), locale)}
              rates={prefs.contributionRates}
              today={today}
            />
          )}
        </div>

        <div className="border-t bg-muted/50 px-5 py-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="text-small font-medium text-soft-foreground">{t("revenue-contributions-estimated")}</p>
            <Link href="/settings?tab=tax" className="text-meta text-muted-foreground hover:text-foreground">
              {t("revenue-rates")}
            </Link>
          </div>
          <dl className="flex flex-col gap-1 text-control">
            {selected.estimate.items.map((i) => (
              <div key={i.id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">
                  {contributionLabel(t, i)} <span className="num text-faint">{formatQuantity(i.rate, 0, intl)}%</span>
                </dt>
                <dd className="num">{formatMoney(i.amount, "EUR", intl)}</dd>
              </div>
            ))}
            <div className="mt-1 flex justify-between gap-4 border-t pt-1.5 font-medium">
              <dt>{t("revenue-to-pay")}</dt>
              <dd className="num">{formatMoney(selected.estimate.total, "EUR", intl)}</dd>
            </div>
            {state.kind === "declared" && selected.declared?.contributionsEur && (
              <div className="flex justify-between gap-4 font-medium text-ok">
                <dt>{t("revenue-contributions-declared")}</dt>
                <dd className="num">{formatMoney(selected.declared.contributionsEur, "EUR", intl)}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}

/** A reading's colours: its tone (thresholdTone), quiet when fine, brand for information. */
function readingTone(state: ThresholdState) {
  if (state === "info") return { bar: "bg-brand", text: "text-soft-foreground" };
  const tone = thresholdTone(state);
  return { bar: meterTone[tone], text: tone === "ink" ? "text-muted-foreground" : textTone[tone] };
}

async function Thresholds({ report }: { report: ThresholdReport }) {
  const { t } = await getI18n();
  const { status } = report;
  const describe = [
    taxStatusLabel(t, status.taxStatus).replace(/ \(.*\)$/, ""),
    activityKindLabel(t, status.activityKind),
    status.vatFranchise ? t("revenue-thresholds-vat-franchise") : t("revenue-thresholds-charging-vat"),
    status.versementLiberatoire ? t("revenue-thresholds-vl") : null,
  ].filter(Boolean);
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="text-body font-semibold">{t("revenue-thresholds")}</h2>
          <p className="text-small text-muted-foreground">
            {describe.join(" · ")} · {t("revenue-thresholds-basis", { basis: report.basis, year: String(report.year) })}
          </p>
        </div>
        <Link href="/settings?tab=tax" className="text-small text-muted-foreground hover:text-foreground">
          {t("revenue-thresholds-change")}
        </Link>
      </div>
      {report.stale && (
        <Alert variant="warn">
          {t("revenue-thresholds-stale", { year: String(report.year), valuesYear: String(report.valuesYear) })}
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        {report.readings.map((r) => (
          <ThresholdCard key={r.id} reading={r} />
        ))}
      </div>
    </section>
  );
}

async function ThresholdCard({ reading: r }: { reading: ThresholdReading }) {
  const { t, intl } = await getI18n();
  const whole = wholeIn(intl);
  const tone = readingTone(r.state);
  const host = new URL(r.source).hostname.replace(/^www\./, "");
  let figure: string | null = null;
  if (r.kind === "goal") figure = t("revenue-threshold-quarters", { quarters: r.quarters ?? 0 });
  else if (r.kind === "ceiling" && r.limit) figure = t("revenue-threshold-of", { value: whole(r.value!), limit: whole(r.limit) });
  else if (r.limit) figure = t("revenue-threshold-per-share", { limit: whole(r.limit) });
  // Display geometry: with a higher threshold the bar spans up to it, with a tick at the base one.
  const scale = r.higher ? Number(r.limit) / Number(r.higher) : 1;

  return (
    <div className="flex flex-col gap-2.5 rounded-xl px-4 py-3.5 shadow-control">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <p className="text-control font-medium text-foreground">{thresholdLabel(t, r.id)}</p>
        {figure && <p className="num text-small text-soft-foreground">{figure}</p>}
      </div>
      {r.kind === "ceiling" && (
        <div className="relative h-1.5 rounded-full bg-border">
          <div
            className={cn("absolute inset-y-0 left-0 rounded-full", tone.bar)}
            style={{
              width: `${Math.max(0.5, Math.min(1, r.share * scale) * 100)}%`,
            }}
          />
          {r.higher && <div className="absolute -inset-y-1 w-px bg-soft-foreground" style={{ left: `${scale * 100}%` }} title={t("revenue-threshold-higher", { amount: whole(r.higher) })} aria-hidden />}
        </div>
      )}
      {r.kind === "goal" && (
        <div className="grid grid-cols-4 gap-1" aria-hidden>
          {[0, 1, 2, 3].map((q) => (
            <div key={q} className={cn("h-1.5 rounded-full", q < (r.quarters ?? 0) ? "bg-ok" : "bg-border")} />
          ))}
        </div>
      )}
      <p className={cn("text-small leading-snug", tone.text)}>{thresholdNote(t, r.note, intl)}</p>
      <p className="mt-auto text-caption text-faint">
        {r.id === "vat_franchise" && r.higher && <>{t("revenue-threshold-higher", { amount: whole(r.higher) })} · </>}
        {r.id === "retirement_quarters" && <>{t("revenue-threshold-retirement-source")} · </>}
        <a href={r.source} target="_blank" rel="noopener noreferrer" className="hover:text-foreground hover:underline">
          {host} ↗
        </a>
      </p>
    </div>
  );
}

async function Ledger({ entries, year }: { entries: LedgerEntry[]; year: string }) {
  const { t, locale, intl } = await getI18n();
  if (entries.length === 0) {
    return <ListEmpty>{t("revenue-ledger-empty", { year })}</ListEmpty>;
  }
  return (
    <MonthGroups items={entries} month={(e) => e.receivedOn.slice(0, 7)} total={(rows) => formatMoney(sum(rows.map((r) => r.amountEur)), "EUR", intl)}>
      {(e, month) => (
        <li
          key={e.paymentId}
          className="relative grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-x-3.5 px-4 py-3 transition-colors hover:bg-muted/60 @2xl:grid-cols-[44px_minmax(0,1fr)_minmax(0,1.2fr)_150px]"
        >
          <p className="num text-small leading-tight text-muted-foreground">
            <span className="block text-lead font-semibold text-foreground">{e.receivedOn.slice(8, 10)}</span>
            {monthName(month, locale)}
          </p>
          <div className="min-w-0">
            <Link href={`/invoices/${e.invoiceId}`} className="num block truncate text-body font-medium text-foreground after:absolute after:inset-0">
              {e.invoiceNumber}
            </Link>
            <p className="truncate text-small text-muted-foreground">{e.clientName}</p>
          </div>
          <div className="hidden min-w-0 @2xl:block">
            <p className="truncate text-control text-soft-foreground">{e.nature}</p>
            <p className="truncate text-meta text-faint">
              {paymentMethodLabel(t, e.method)}
              {e.bankReference && ` · ${e.bankReference}`}
            </p>
          </div>
          <div className="text-right">
            <p className="num whitespace-nowrap text-body font-semibold">{formatMoney(e.amountEur, "EUR", intl)}</p>
            {e.currency !== "EUR" && (
              <p className="num whitespace-nowrap text-meta text-faint" title={e.ecbRate ? t("revenue-ecb-rate", { rate: e.ecbRate, date: e.ecbRateDate ? formatDateShort(e.ecbRateDate, locale) : "" }) : undefined}>
                {formatMoney(e.amount, e.currency, intl)}
              </p>
            )}
          </div>
        </li>
      )}
    </MonthGroups>
  );
}
