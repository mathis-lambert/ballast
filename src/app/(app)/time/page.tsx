import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FolderKanban } from "lucide-react";
import { PageHeader } from "@/components/app/layout/page-header";
import { Section } from "@/components/app/layout/section";
import { EmptyState } from "@/components/app/data/empty-state";
import { SegmentedNav } from "@/components/app/navigation/tab-nav";
import { AddSessionButton, MonthHeatmap, SessionList, WeekRibbons } from "@/components/time/activity";
import { ClientBreakdown, PeriodSummary } from "@/components/time/period-overview";
import { Button } from "@/components/ui/button";
import { addDays, formatDayMonth, isIsoDate, monthLabel, todayIn } from "@/core/dates";
import { periodBounds } from "@/core/time/contracts";
import { weekOf } from "@/core/time/zone";
import { getI18n } from "@/i18n/server";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { periodReport } from "@/server/services/time/period";
import { hasProjects, projectChoices } from "@/server/services/time/projects";
import { getPreferences } from "@/server/services/workspace/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("time-title") };
}

export default async function TimePage({ searchParams }: PageProps<"/time">) {
  await requireUser();
  const [{ t, locale }, params, prefs] = await Promise.all([getI18n(), searchParams, getPreferences(db())]);
  const today = todayIn(prefs.timezone);
  const view = params.view === "week" ? "week" : "month";
  const anchor = typeof params.date === "string" && isIsoDate(params.date) ? params.date : today;
  const period = periodBounds(view, anchor);
  const current = today >= period.from && today <= period.to;
  // The period before and after: a day just outside it falls in the neighbouring one.
  const prev = periodBounds(view, addDays(period.from, -1)).from;
  const next = addDays(period.to, 1);
  const href = (v: string, date?: string) => `/time?view=${v}${date ? `&date=${date}` : ""}`;

  const [report, choices, anyProject] = await Promise.all([periodReport(db(), period, prefs.timezone, today), projectChoices(db()), hasProjects(db())]);
  const projects = choices.map((p) => ({ id: p.id, name: p.name, color: p.color, clientName: p.clientName }));

  if (!anyProject) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader className="mb-0" title={t("time-title")} />
        <EmptyState
          title={t("time-empty-title")}
          action={
            <Button asChild>
              <Link href="/clients/projects">{t("time-empty-action")}</Link>
            </Button>
          }
        >
          {t("time-empty-body")}
        </EmptyState>
      </div>
    );
  }

  const sessions = report.rows.map((r) => ({
    id: r.entry.id,
    projectId: r.entry.projectId,
    projectName: r.projectName,
    color: r.projectColor,
    clientName: r.clientName,
    title: r.entry.title,
    startedAt: r.entry.startedAt.toISOString(),
    endedAt: r.entry.endedAt?.toISOString() ?? null,
    billable: r.entry.billable,
    invoiceId: r.entry.invoiceId,
    invoiceState: r.invoiceState,
  }));
  const title = view === "week" ? t("time-week-range", { from: formatDayMonth(period.from, locale), to: formatDayMonth(period.to, locale) }) : monthLabel(period.from.slice(0, 7), locale);

  return (
    <div className="flex flex-col gap-9">
      <PageHeader
        className="mb-0"
        title={t("time-title")}
        actions={
          <>
            <Button asChild variant="ghost">
              <Link href="/clients/projects">
                <FolderKanban /> {t("time-projects")}
              </Link>
            </Button>
            <AddSessionButton day={current ? today : period.from} projects={projects} timeZone={prefs.timezone} />
          </>
        }
      />

      <div className="-mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon-sm" aria-label={t(view === "week" ? "time-week-previous" : "time-month-previous")}>
            <Link href={href(view, prev)}>
              <ChevronLeft />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon-sm" aria-label={t(view === "week" ? "time-week-next" : "time-month-next")}>
            <Link href={href(view, next)}>
              <ChevronRight />
            </Link>
          </Button>
          <h2 className="ml-1.5 text-lead font-semibold tracking-[-0.01em] text-foreground first-letter:uppercase">{title}</h2>
          {!current && (
            <Button asChild variant="link" size="sm" className="ml-3">
              <Link href={href(view)}>{t(view === "week" ? "time-week-this" : "time-month-this")}</Link>
            </Button>
          )}
        </div>
        <SegmentedNav
          label={t("time-view")}
          items={[
            { href: href("week", anchor), label: t("time-view-week"), active: view === "week" },
            { href: href("month", anchor), label: t("time-view-month"), active: view === "month" },
          ]}
        />
      </div>

      <PeriodSummary report={report} kind={view} current={current} />

      <Section title={t("time-by-client")}>
        <ClientBreakdown report={report} today={today} />
      </Section>

      <Section title={t("time-activity")} description={view === "week" ? t("time-week-draw-hint") : undefined}>
        {view === "week" ? (
          <WeekRibbons days={weekOf(period.from)} sessions={sessions} projects={projects} timeZone={prefs.timezone} />
        ) : (
          <MonthHeatmap month={period.from.slice(0, 7)} today={today} days={report.days} />
        )}
      </Section>

      {sessions.length > 0 && (
        <Section title={t("time-sessions")}>
          <SessionList sessions={sessions} projects={projects} timeZone={prefs.timezone} recent={view === "month"} />
        </Section>
      )}
    </div>
  );
}
