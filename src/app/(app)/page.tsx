import type { Metadata } from "next";
import { AskBar } from "@/components/assistant/assistant";
import { Section } from "@/components/app/layout/section";
import { TextLink } from "@/components/app/navigation/text-link";
import { Activity, MoneyInMotion, NextSteps, Receivables, YearCard } from "@/components/overview/overview";
import { RevenueChart } from "@/components/revenue/revenue-chart";
import { formatDate } from "@/core/dates";
import { getI18n } from "@/i18n/server";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { getPreferences } from "@/server/services/workspace/settings";
import { overview } from "@/server/services/overview/overview";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("overview-title") };
}

export default async function OverviewPage() {
  const user = await requireUser();
  const [data, prefs, { t, locale }] = await Promise.all([overview(db()), getPreferences(db()), getI18n()]);
  const first = user.name.split(" ")[0];

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-5">
        <div>
          <p className="text-control text-muted-foreground">{formatDate(data.today, locale)}</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.025em]">
            {data.steps.length === 0
              ? t("overview-greeting-clear", { name: first ?? "" })
              : t("overview-greeting", { part: greeting(prefs.timezone), name: first ?? "", count: data.steps.length })}
          </h1>
        </div>
        <AskBar />
      </header>

      <div className="grid grid-cols-1 items-start gap-8 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] *:@container">
        <Section title={t("overview-section-next-steps")}>
          <NextSteps steps={data.steps} />
        </Section>
        <Section className="flex flex-col" title={t("overview-section-year", { year: data.year })} actions={<TextLink href="/revenue" arrow>{t("nav-revenue")}</TextLink>}>
          <div className="flex-1">
            <YearCard year={data.year} {...data.yearSummary} />
          </div>
        </Section>
      </div>

      <Section title={t("overview-section-money")} actions={<TextLink href="/invoices" arrow>{t("overview-link-all-invoices")}</TextLink>}>
        <MoneyInMotion stages={data.pipeline} year={data.year} />
      </Section>

      <div className="grid grid-cols-1 gap-10 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] *:@container">
        <Section title={t("overview-section-months")}>
          <RevenueChart months={data.figures.map((f) => ({ month: f.month, invoiced: f.invoicedEur, received: f.receivedEur }))} />
        </Section>
        <div className="flex flex-col gap-10">
          <Section title={t("overview-section-owed")}>
            <Receivables rows={data.receivables} />
          </Section>
          <Section title={t("overview-section-activity")} actions={<TextLink href="/settings/activity" arrow>{t("overview-link-full-log")}</TextLink>}>
            <Activity items={data.activity} />
          </Section>
        </div>
      </div>
    </div>
  );
}

function greeting(timeZone: string): "morning" | "afternoon" | "evening" {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(new Date()));
  return h < 5 ? "evening" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}
