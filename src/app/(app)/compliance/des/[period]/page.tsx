import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Check, ChevronDown, CircleAlert, Clock, Download, FileText, Paperclip } from "lucide-react";
import { flagEmoji, splitVatNumber } from "@/core/countries";
import { daysBetween, formatDate, formatDayMonth, monthLabel, todayIn } from "@/core/dates";
import { formatMoney, formatMoneyCompact, formatQuantity } from "@/core/money";
import { dueTone } from "@/core/format";
import { dueLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { desView } from "@/server/services/compliance/des";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { CopyValue } from "@/components/app/actions/copy";
import { attachDesReceiptAction, markDesFiledAction } from "../../actions";
import { ListEmpty } from "@/components/app/data/list-empty";
import { boxClass } from "@/components/app/layout/styles";
import { ActionForm, SubmitButton } from "@/components/form/action-form";
import { TextAreaField, TextField } from "@/components/form/fields";
import { PageHeader } from "@/components/app/layout/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("compliance-des-title") };
}

const PORTAL = "https://www.douane.gouv.fr/services-en-ligne/declaration-europeenne-de-services-des";

export default async function DesPage({ params }: PageProps<"/compliance/des/[period]">) {
  await requireUser();
  const { period } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) notFound();
  const [view, prefs, profile, { t, locale, intl }] = await Promise.all([desView(db(), period), getPreferences(db()), getBusinessProfile(db()), getI18n()]);
  // Day and month only, for exchange-rate dates: "05 Mar", "05 mars".
  const filed = view.saved?.status === "filed" ? view.saved : null;
  const summary = filed ? filed.summary : view.computed;
  const today = todayIn(prefs.timezone);
  const days = daysBetween(today, view.deadline);
  const inProgress = !filed && period >= today.slice(0, 7);

  const status = filed
    ? { icon: Check, text: t("compliance-des-filed-on", { date: formatDate(filed.filedAt!, locale) }), tone: "text-ok" }
    : inProgress
      ? { icon: Clock, text: t("compliance-des-in-progress"), tone: "text-muted-foreground" }
      : days < 0
        ? { icon: CircleAlert, text: dueLabel(t, days), tone: "text-bad" }
        : { icon: Clock, text: dueLabel(t, days), tone: dueTone(days, 5) === "warn" ? "text-warn" : "text-soft-foreground" };
  const StatusIcon = status.icon;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        className="mb-0"
        back={{ href: "/compliance", label: t("compliance-title") }}
        title={t("compliance-des-heading", { month: monthLabel(period, locale) })}
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            <span className={cn("flex items-center gap-1.5 font-medium", status.tone)}>
              <StatusIcon className="size-3.5" strokeWidth={2.2} />
              {status.text}
            </span>
            <span>
              <span className="hidden @xl:inline">· </span>{t("compliance-des-deadline", { date: formatDate(view.deadline, locale) })}
            </span>
          </span>
        }
        actions={
          <>
            <Button asChild variant="ghost" size="sm">
              <a href={`/compliance/des/${period}/export.csv`}>
                <Download /> {t("compliance-des-csv")}
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <a href={PORTAL} target="_blank" rel="noopener noreferrer">
                douane.gouv.fr <ArrowUpRight />
              </a>
            </Button>
          </>
        }
      />

      {view.drift && (
        <Alert variant="warn">
          <AlertTitle>{t("compliance-des-drift-title")}</AlertTitle>
          <AlertDescription>{t("compliance-des-drift")}</AlertDescription>
        </Alert>
      )}
      {summary.missingRates.length > 0 && <Alert variant="bad">{t("compliance-des-missing-rates", { currencies: summary.missingRates.join(", ") })}</Alert>}

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)] *:@container">
        <ol className="flex flex-col gap-6">
          <Step n={1} title={t("compliance-des-step-identify")} description={t("compliance-des-step-identify-description")}>
            <div className={cn(boxClass, "grid grid-cols-1 divide-y @xl:grid-cols-3 @xl:divide-x @xl:divide-y-0")}>
              <Field label={t("compliance-des-your-vat")}>
                {profile?.vatNumber ? <Copyable value={profile.vatNumber} label={t("compliance-des-your-vat-label")} /> : <Link href="/settings" className="text-control text-bad hover:underline">{t("compliance-des-your-vat-missing")}</Link>}
              </Field>
              <Field label={t("compliance-des-year")}>
                <Copyable value={period.slice(0, 4)} label={t("compliance-des-year-label")} />
              </Field>
              <Field label={t("compliance-des-month")}>
                <Copyable value={period.slice(5, 7)} label={t("compliance-des-month-label")} />
              </Field>
            </div>
          </Step>

          <Step
            n={2}
            title={t("compliance-des-step-customers", { count: summary.lines.length })}
            description={t("compliance-des-step-customers-description")}
          >
            {summary.lines.length === 0 ? (
              <ListEmpty className="py-8">{t("compliance-des-month-empty")}</ListEmpty>
            ) : (
              <ul className="flex flex-col gap-3">
                {summary.lines.map((line) => {
                  const country = splitVatNumber(line.customerVatNumber)?.country ?? "";
                  return (
                    <li key={line.customerVatNumber} className={boxClass}>
                      <div className="grid grid-cols-1 gap-3 p-4 @xl:grid-cols-[minmax(0,1fr)_auto_auto] @xl:items-center @xl:gap-6">
                        <p className="flex min-w-0 items-center gap-2.5 text-body font-medium">
                          <span className="text-[18px] leading-none" aria-hidden>
                            {flagEmoji(country)}
                          </span>
                          <span className="truncate">{line.customerName}</span>
                        </p>
                        <div>
                          <p className="text-caption text-muted-foreground">{t("compliance-des-customer-vat")}</p>
                          <Copyable value={line.customerVatNumber} label={t("compliance-des-customer-vat-label")} />
                        </div>
                        <div>
                          <p className="text-caption text-muted-foreground">{t("compliance-des-value")}</p>
                          <Copyable value={line.valueEur} strong label={t("compliance-des-value-label")} />
                        </div>
                      </div>
                      <Collapsible className="group border-t bg-muted/40">
                        <CollapsibleTrigger className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-small text-muted-foreground hover:text-foreground">
                          <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" />
                          {t("compliance-des-documents", { count: line.documents.length, exact: formatMoney(line.exactEur, "EUR", intl) })}
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <ul className="divide-y border-t text-small">
                            {line.documents.map((d) => (
                              <li key={d.documentId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-4 py-2 @xl:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                                <Link href={`/invoices/${d.documentId}`} className="num flex items-center gap-1.5 font-medium hover:underline">
                                  <FileText className="size-3.5 text-faint" /> {d.number}
                                </Link>
                                <span className="num hidden text-right text-soft-foreground @xl:block">{formatMoney(d.amount, d.currency, intl)}</span>
                                <span className="num hidden text-right text-faint @xl:block">
                                  {d.currency === "EUR" ? "—" : d.rate ? t("compliance-des-rate", { rate: formatQuantity(d.rate, 0, intl), currency: d.currency, date: formatDayMonth(d.rateDate!, locale) }) : t("compliance-des-rate-missing")}
                                </span>
                                <span className="num text-right font-medium">{d.amountEur ? formatMoney(d.amountEur, "EUR", intl) : "—"}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="border-t px-4 py-2 text-caption text-faint">{t("compliance-des-rate-note")}</p>
                        </CollapsibleContent>
                      </Collapsible>
                    </li>
                  );
                })}
              </ul>
            )}
          </Step>
        </ol>

        <aside className={cn(boxClass, "flex flex-col @4xl:sticky-top")}>
          <div className="border-b p-5">
            <p className="text-small text-muted-foreground">{t("compliance-des-total")}</p>
            <p className="num mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em]">{formatMoneyCompact(summary.totalEur, "EUR", intl)}</p>
            <p className="mt-1.5 text-meta text-muted-foreground">
              {filed ? t("compliance-des-customers-frozen", { count: summary.lines.length }) : t("compliance-des-customers", { count: summary.lines.length })}
            </p>
          </div>
          <div className="p-5">
            <p className="mb-3 flex items-center gap-2 text-control font-medium">
              <span className="grid size-5 place-items-center rounded-full bg-primary text-micro font-semibold text-primary-foreground">3</span>
              {t("compliance-des-step-record")}
            </p>
            {filed ? (
              <div className="flex flex-col gap-3 text-control">
                <p className="flex items-center gap-2 text-ok">
                  <Check className="size-4" /> {t("compliance-des-filed-on", { date: formatDate(filed.filedAt!, locale) })}
                </p>
                {filed.notes && <p className="text-soft-foreground">{filed.notes}</p>}
                {filed.receiptFileId ? (
                  <a href={`/files/${filed.receiptFileId}`} target="_blank" rel="noopener" className="flex items-center gap-1.5 text-brand hover:underline">
                    <Paperclip className="size-3.5" /> {t("compliance-des-receipt")}
                  </a>
                ) : (
                  <ActionForm action={attachDesReceiptAction.bind(null, period)} success={t("compliance-des-receipt-attached")} className="flex flex-col gap-2">
                    <TextField type="file" name="receipt" label={t("compliance-des-receipt")} accept="application/pdf,image/png,image/jpeg" />
                    <div>
                      <SubmitButton variant="secondary">{t("compliance-des-attach")}</SubmitButton>
                    </div>
                  </ActionForm>
                )}
              </div>
            ) : summary.lines.length === 0 ? (
              <p className="text-control text-muted-foreground">{t("compliance-des-nothing")}</p>
            ) : (
              <ActionForm action={markDesFiledAction.bind(null, period)} success={t("compliance-des-marked")} className="flex flex-col gap-4">
                <TextField name="filedAt" type="date" label={t("compliance-des-filed-at")} defaultValue={today} />
                <TextField type="file" name="receipt" label={t("compliance-des-receipt")} accept="application/pdf,image/png,image/jpeg" hint={t("compliance-des-receipt-hint")} />
                <TextAreaField name="notes" label={t("compliance-des-notes")} rows={2} />
                <div>
                  <SubmitButton>{t("compliance-des-mark-filed")}</SubmitButton>
                </div>
                <p className="text-meta text-faint">{t("compliance-des-frozen-note")}</p>
              </ActionForm>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Step({ n, title, description, children }: { n: number; title: string; description: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-3">
      <div className="flex gap-2.5">
        <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-primary text-micro font-semibold text-primary-foreground">{n}</span>
        <div>
          <h2 className="text-body font-semibold">{title}</h2>
          <p className="text-small text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </li>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <p className="text-caption text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Copyable({ value, strong, label }: { value: string; strong?: boolean; label?: string }) {
  return (
    <CopyValue value={value} label={label} className={cn("mt-0.5", strong ? "text-[17px] font-semibold" : "text-body font-medium")} />
  );
}
