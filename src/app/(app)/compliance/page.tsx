import type { Metadata } from "next";
import { declarationPeriodLabel } from "@/i18n/domain/period";
import { thresholdTone } from "@/core/compliance/thresholds";
import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { Section } from "@/components/app/layout/section";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  CircleDashed,
  Clock,
  FileCheck2,
  Globe2,
  Inbox,
  Landmark,
  Percent,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  type LucideIcon,
} from "lucide-react";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { Expandable } from "@/components/app/data/expandable";
import { EU_COUNTRIES, flagEmoji, splitVatNumber } from "@/core/countries";
import { daysBetween, formatDate, formatDateShort, formatInstantDate, monthLabel, todayIn } from "@/core/dates";
import { formatMoneyCompact } from "@/core/money";
import { dueTone } from "@/core/format";
import type { Locale } from "@/i18n/config";
import { dueLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import { VIES_TONE, viesStatusLabel, type ViesStatus } from "@/i18n/domain/vies";
import type { Translate } from "@/i18n/translate";
import { REGIME_RULES } from "@/core/tax/regimes";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { clientLabel, latestVatChecks, listClients } from "@/server/services/clients/clients";
import { desViews, type DesView } from "@/server/services/compliance/des";
import { upcomingDeadlines } from "@/server/services/compliance/revenue";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { thresholdReport } from "@/server/services/compliance/thresholds";
import { recentVatChecks } from "@/server/services/clients/vies";
import { checkVatAction } from "../clients/actions";
import { checkVatNumberAction } from "./actions";
import { CopyValue } from "@/components/app/actions/copy";
import { IconTile } from "@/components/app/identity/icon-tile";
import { ListEmpty } from "@/components/app/data/list-empty";
import { boxClass, type TextTone, textTone, panelClass } from "@/components/app/layout/styles";
import { ActionButton, ActionForm, SubmitButton } from "@/components/form/action-form";
import { TextField } from "@/components/form/fields";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("compliance-title") };
}

const VIES_ICON = { valid: ShieldCheck, invalid: ShieldAlert, unavailable: ShieldQuestion, error: ShieldQuestion } as const;

function vies(t: Translate, status: ViesStatus | null) {
  return { icon: status ? VIES_ICON[status] : ShieldQuestion, tone: status ? VIES_TONE[status] : ("warn" as const), label: viesStatusLabel(t, status) };
}

function due(t: Translate, deadline: string, today: string, done: boolean): { text: string; tone: TextTone } {
  if (done) return { text: t("compliance-filed"), tone: "ok" };
  const days = daysBetween(today, deadline);
  return { text: dueLabel(t, days), tone: dueTone(days, 5) };
}


export default async function CompliancePage() {
  await requireUser();
  const { t, locale, intl } = await getI18n();
  const whole = (v: string) => formatMoneyCompact(v, "EUR", intl);
  const [prefs, profile, allViews, checks, deadlines, clients] = await Promise.all([
    getPreferences(db()),
    getBusinessProfile(db()),
    desViews(db()),
    recentVatChecks(db(), 30),
    upcomingDeadlines(db()),
    listClients(db()),
  ]);
  const today = todayIn(prefs.timezone);
  const views = allViews.slice(0, 36);
  const [checksByClient, thresholds] = await Promise.all([
    latestVatChecks(db(), clients.map((c) => c.id)),
    thresholdReport(db(), Number(today.slice(0, 4))),
  ]);

  const micro = profile?.taxStatus !== "real";
  const desOpen = views.filter((v) => v.saved?.status !== "filed" && v.period < today.slice(0, 7));
  const nextDes = desOpen.at(-1) ?? null;
  const urssaf = deadlines.find((d) => d.kind === "urssaf") ?? null;
  const vat = thresholds?.readings.find((r) => r.id === "vat_franchise") ?? null;
  // Clients invoiced under reverse charge need a VIES check on file as evidence.
  const euClients = clients.filter((c) => c.vatNumber && (EU_COUNTRIES.has(c.country) || REGIME_RULES[c.taxRegime].reportedInDes) && c.country !== "FR");
  const unchecked = euClients.filter((c) => checksByClient.get(c.id)?.status !== "valid");
  const toFile = desOpen.length + (urssaf && !urssaf.done ? 1 : 0);

  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        className="mb-0"
        title={t("compliance-title")}
        description={
          toFile === 0 ? (
            t("compliance-nothing-to-file")
          ) : (
            <>
              <span className="font-medium text-foreground">{t("compliance-to-file", { count: toFile })}</span>
              {unchecked.length > 0 && ` · ${t("compliance-to-check", { count: unchecked.length })}`}
            </>
          )
        }
      />

      <section className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-4" aria-label={t("compliance-obligations")}>
        <Obligation
          icon={Globe2}
          title={t("compliance-des-card")}
          subtitle={t("compliance-des-card-subtitle")}
          href={nextDes ? `/compliance/des/${nextDes.period}` : "#des"}
          {...(nextDes
            ? (() => {
                const d = due(t, nextDes.deadline, today, false);
                return { status: `${monthLabel(nextDes.period, locale)} · ${d.text}`, tone: d.tone };
              })()
            : { status: views.length ? t("compliance-des-all-filed") : t("compliance-des-none-yet"), tone: views.length ? "ok" : "muted" })}
        />
        {micro && (
          <Obligation
            icon={Landmark}
            title={t("compliance-urssaf-card")}
            subtitle={t("compliance-urssaf-card-subtitle", { frequency: prefs.urssafFrequency })}
            href={urssaf?.href ?? "/revenue?tab=urssaf"}
            {...(urssaf
              ? (() => {
                  const d = due(t, urssaf.date, today, urssaf.done);
                  const p = urssaf.label.replace("URSSAF ", "");
                  return { status: `${declarationPeriodLabel(t, p, locale)} · ${d.text}`, tone: d.tone };
                })()
              : { status: t("compliance-urssaf-up-to-date"), tone: "ok" })}
          />
        )}
        <Obligation
          icon={Percent}
          title={t("compliance-vat-card")}
          subtitle={profile?.vatFranchise ? t("compliance-vat-card-franchise") : t("compliance-vat-card-charged")}
          href="/revenue"
          status={vat ? t("compliance-vat-card-share", { percent: Math.floor(vat.share * 100), limit: whole(vat.limit!) }) : t("compliance-vat-card-returns")}
          tone={vat ? thresholdTone(vat.state) : "ink"}
        />
        <Obligation
          icon={FileCheck2}
          title={t("compliance-einvoicing-card")}
          subtitle={t("compliance-einvoicing-card-subtitle")}
          href="#e-invoicing"
          status={today < "2027-09-01" ? t("compliance-einvoicing-card-from", { date: formatDateShort("2027-09-01", locale) }) : t("compliance-einvoicing-card-required")}
          tone={today < "2027-09-01" ? "ink" : "warn"}
        />
      </section>

      <Section
        id="des"
        icon={Globe2}
        title={t("compliance-des-section")}
        description={t("compliance-des-section-description")}
        actions={
          <a href="https://www.douane.gouv.fr/services-en-ligne/declaration-europeenne-de-services-des" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-small text-muted-foreground hover:text-foreground">
            douane.gouv.fr <ArrowUpRight className="size-3.5" />
          </a>
        }
      >
        {!profile?.vatNumber && <Alert variant="warn">{t("compliance-des-missing-vat")}</Alert>}
        {views.length === 0 ? (
          <ListEmpty>{t("compliance-des-empty")}</ListEmpty>
        ) : (
          <Expandable initial={6} className={cn("@container", boxClass)} listClassName="divide-y" noun={[t("compliance-noun-month"), t("compliance-noun-months")]}>
            {views.map((v) => (
              <DesRow key={v.period} view={v} today={today} t={t} locale={locale} intl={intl} />
            ))}
          </Expandable>
        )}
      </Section>

      <Section
        id="vat"
        icon={ShieldCheck}
        title={t("compliance-vat-section")}
        description={t("compliance-vat-section-description")}
      >
        <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] *:@container">
          {euClients.length === 0 ? (
            <ListEmpty>{t("compliance-vat-empty")}</ListEmpty>
          ) : (
            <Expandable initial={6} className={boxClass} listClassName="divide-y" searchKeys={euClients.map((c) => `${clientLabel(c)} ${c.vatNumber}`)} noun={[t("compliance-noun-client"), t("compliance-noun-clients")]}>
              {euClients.map((c) => {
                const check = checksByClient.get(c.id) ?? null;
                const st = vies(t, check?.status ?? null);
                const Icon = st.icon;
                const prefix = splitVatNumber(c.vatNumber!)?.country ?? c.country;
                return (
                  <li key={c.id} className="group relative grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3.5 px-4 py-3 hover:bg-muted/60">
                    <ClientAvatar name={clientLabel(c)} />
                    <div className="min-w-0">
                      <Link href={`/clients/${c.id}`} className="block truncate text-body font-medium after:absolute after:inset-0">
                        {clientLabel(c)}
                      </Link>
                      <p className="num flex items-center gap-1.5 truncate text-small text-muted-foreground">
                        <span aria-hidden>{flagEmoji(prefix)}</span>
                        <CopyValue value={c.vatNumber!} label={t("compliance-vat-copy-label", { client: clientLabel(c) })} className="relative z-10" />
                      </p>
                    </div>
                    <div className="relative z-10 flex items-center gap-3">
                      <div className="hidden text-right @xl:block">
                        <p className={cn("flex items-center justify-end gap-1.5 text-small font-medium", textTone[st.tone])}>
                          <Icon className="size-3.5" strokeWidth={2.2} aria-hidden /> {st.label}
                        </p>
                        <p className="text-meta text-faint">{check ? t("compliance-vat-checked", { date: formatInstantDate(check.checkedAt, prefs.timezone, locale) }) : t("compliance-vat-keep-proof")}</p>
                      </div>
                      <Icon className={cn("size-4 @xl:hidden", textTone[st.tone])} aria-label={st.label} />
                      <ActionButton action={checkVatAction.bind(null, c.id, c.vatNumber!)} size="sm" variant={check?.status === "valid" ? "ghost" : "secondary"} success={t("compliance-vat-check-recorded")}>
                        {check ? t("compliance-vat-recheck") : t("compliance-vat-check")}
                      </ActionButton>
                    </div>
                  </li>
                );
              })}
            </Expandable>
          )}

          <div className={cn(panelClass, "flex flex-col gap-4")}>
            <div>
              <p className="text-control font-medium">{t("compliance-vat-any")}</p>
              <p className="text-small text-muted-foreground">{t("compliance-vat-any-description")}</p>
            </div>
            <ActionForm action={checkVatNumberAction} success={t("compliance-vat-any-recorded")} resetOnSuccess className="flex items-end gap-2">
              <TextField name="vatNumber" label={t("compliance-vat-number")} placeholder={t("compliance-vat-number-placeholder")} className="min-w-0 flex-1" />
              <SubmitButton variant="secondary">{t("compliance-vat-check")}</SubmitButton>
            </ActionForm>
            {checks.length > 0 && (
              <div className="border-t pt-3">
                <p className="mb-2 text-meta font-medium text-muted-foreground">{t("compliance-vat-recent")}</p>
                <Expandable initial={4} listClassName="flex flex-col gap-2.5 pb-2" noun={[t("compliance-noun-answer"), t("compliance-noun-answers")]}>
                  {checks.map((c) => {
                    const st = vies(t, c.status);
                    const Icon = st.icon;
                    const prefix = splitVatNumber(c.vatNumber)?.country ?? "";
                    return (
                      <li key={c.id} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2.5 text-small">
                        <Icon className={cn("mt-0.5 size-4", textTone[st.tone])} strokeWidth={2} aria-label={st.label} />
                        <div className="min-w-0">
                          <p className="truncate">
                            <span aria-hidden>{flagEmoji(prefix)} </span>
                            <span className="num font-medium">{c.vatNumber}</span>
                            {c.name && <span className="text-muted-foreground"> · {c.name}</span>}
                          </p>
                          <p className="truncate text-meta text-faint">
                            {c.checkedAt.toLocaleString(intl, { dateStyle: "medium", timeStyle: "short", timeZone: prefs.timezone })}
                            {c.requestIdentifier ? (
                              <>
                                {" "}· {t("compliance-vat-ref")} <CopyValue value={c.requestIdentifier} label={t("compliance-vat-ref-label")} />
                              </>
                            ) : c.status !== "valid" && c.message ? (
                              ` · ${c.message}`
                            ) : null}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </Expandable>
              </div>
            )}
          </div>
        </div>
      </Section>

      <Section
        id="e-invoicing"
        icon={FileCheck2}
        title={t("compliance-einvoicing-section")}
        description={t("compliance-einvoicing-section-description")}
      >
        <ol className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
          {[
            {
              date: "2026-09-01",
              icon: Inbox,
              title: t("compliance-einvoicing-receive"),
              body: t("compliance-einvoicing-receive-body"),
            },
            {
              date: "2027-09-01",
              icon: Send,
              title: t("compliance-einvoicing-issue"),
              body: t("compliance-einvoicing-issue-body"),
            },
          ].map((step) => {
            const inForce = today >= step.date;
            return (
              <li key={step.date} className="flex gap-3.5 rounded-xl p-4 shadow-control">
                <IconTile icon={step.icon} size="lg" tone={inForce ? "warn" : "neutral"} />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 text-body font-medium">
                    {step.title}
                    <span className={cn("text-meta font-normal", inForce ? "text-warn" : "text-muted-foreground")}>
                      {inForce ? t("compliance-einvoicing-in-force", { date: formatDate(step.date, locale) }) : t("compliance-einvoicing-from", { date: formatDate(step.date, locale) })}
                    </span>
                  </p>
                  <p className="mt-1 text-small leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex gap-3 rounded-xl bg-muted/60 p-4 text-small leading-relaxed text-soft-foreground">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p>{t("compliance-einvoicing-note")}</p>
        </div>
      </Section>
    </div>
  );
}

function Obligation({ icon: Icon, title, subtitle, status, tone, href }: { icon: LucideIcon; title: string; subtitle: string; status: string; tone: TextTone; href: string }) {
  return (
    <Link
      href={href}
      className="group grid grid-cols-[36px_minmax(0,1fr)_16px] items-center gap-x-3.5 rounded-xl p-4 shadow-control transition-colors hover:bg-muted/60 @2xl:items-start @2xl:gap-y-3"
    >
      <IconTile icon={Icon} size="lg" tone={tone} className="row-span-2 @2xl:row-span-1" />
      <ChevronRight className="col-start-3 row-span-2 row-start-1 size-4 text-faint transition-transform group-hover:translate-x-0.5 @2xl:row-span-1" aria-hidden />
      <div className="col-start-2 row-start-1 min-w-0 @2xl:col-span-3 @2xl:col-start-1 @2xl:row-start-2">
        <p className="truncate text-body font-medium">{title}</p>
        <p className="truncate text-meta text-faint">{subtitle}</p>
      </div>
      <p className={cn("col-start-2 row-start-2 mt-1 flex items-center gap-1.5 text-small font-medium @2xl:col-span-3 @2xl:col-start-1 @2xl:row-start-3 @2xl:mt-0", textTone[tone])}>
        <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
        <span className="truncate">{status}</span>
      </p>
    </Link>
  );
}

function DesRow({ view: v, today, t, locale, intl }: { view: DesView; today: string; t: Translate; locale: Locale; intl: string }) {
  const filed = v.saved?.status === "filed";
  const open = !filed && v.period >= today.slice(0, 7);
  const summary = filed ? v.saved!.summary : v.computed;
  const d = due(t, v.deadline, today, filed);
  const { icon: Icon, className } = filed
    ? v.drift
      ? { icon: CircleAlert, className: "text-warn" }
      : { icon: Check, className: "text-ok" }
    : open
      ? { icon: CircleDashed, className: "text-faint" }
      : d.tone === "bad"
        ? { icon: CircleAlert, className: "text-bad" }
        : { icon: Clock, className: "text-brand" };
  const status = filed ? (v.drift ? t("compliance-des-row-drift") : t("compliance-des-row-filed", { date: formatDateShort(v.saved!.filedAt!, locale) })) : open ? t("compliance-des-row-in-progress") : d.text;
  const statusTone: TextTone = filed ? (v.drift ? "warn" : "ok") : open ? "muted" : d.tone;
  const flags = [...new Set(summary.lines.map((l) => splitVatNumber(l.customerVatNumber)?.country ?? ""))].filter(Boolean);

  return (
    <li className="relative grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3.5 px-4 py-3 transition-colors hover:bg-muted/60 @xl:grid-cols-[16px_minmax(0,1fr)_minmax(0,1fr)_120px_16px]">
      <Icon className={cn("size-4", className)} strokeWidth={2} aria-hidden />
      <div className="min-w-0">
        <Link href={`/compliance/des/${v.period}`} className="block truncate text-body font-medium after:absolute after:inset-0">
          {monthLabel(v.period, locale)}
        </Link>
        <p className="flex items-center gap-1.5 truncate text-small text-muted-foreground">
          <span aria-hidden className="tracking-[0.1em]">
            {flags.map(flagEmoji).join("")}
          </span>
          {t("compliance-des-row-meta", { count: summary.lines.length, date: formatDateShort(v.deadline, locale) })}
        </p>
      </div>
      <p className={cn("hidden truncate text-control @xl:block", textTone[statusTone])}>{status}</p>
      <div className="text-right">
        <p className="num text-body font-semibold">{formatMoneyCompact(summary.totalEur, "EUR", intl)}</p>
        <p className={cn("text-meta @xl:hidden", textTone[statusTone])}>{status}</p>
      </div>
      <ChevronRight className="hidden size-4 text-faint @xl:block" aria-hidden />
    </li>
  );
}
