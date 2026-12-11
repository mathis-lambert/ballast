import Link from "next/link";
import { declarationPeriodLabel } from "@/i18n/domain/period";
import { TextLink } from "@/components/app/navigation/text-link";
import { CheckCircle2, CircleAlert, CircleDot, Clock3, FileText, Bot } from "lucide-react";
import { formatDateShort, monthLabel } from "@/core/dates";
import { formatMoney, formatMoneyCompact, formatQuantity } from "@/core/money";
import type { Locale } from "@/i18n/config";
import { dueLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import type { ActivityAction, ActivityActor, ActivityEvent, NextStep, PipelineStage, StepMessage } from "@/server/services/overview/overview";
import { boxClass } from "@/components/app/layout/styles";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ next steps */

const STEP_ICON = {
  bad: { icon: CircleAlert, className: "text-bad" },
  warn: { icon: Clock3, className: "text-warn" },
  info: { icon: CircleDot, className: "text-brand" },
  neutral: { icon: FileText, className: "text-faint" },
} as const;


/** A step's title, detail and button, in the reader's language. */
function stepText(t: Translate, locale: Locale, intl: string, m: StepMessage): { title: string; detail: string; action: string } {
  const money = (v: string, c: string) => formatMoney(v, c, intl);
  const date = (d: string) => formatDateShort(d, locale);
  switch (m.kind) {
    case "setup":
      return { title: t("overview-step-setup"), detail: t("overview-step-setup-detail"), action: t("overview-action-open-settings") };
    case "bill":
      return {
        title: t("overview-step-bill", { month: monthLabel(m.month, locale), client: m.client }),
        ...(m.hours
          ? { detail: t("overview-step-bill-time", { hours: formatQuantity(m.hours, 2, intl) }), action: t("overview-action-invoice-time") }
          : { detail: t("overview-step-bill-detail", { rate: formatMoneyCompact(m.rate, m.currency, intl), days: m.termsDays }), action: t("overview-action-create") }),
      };
    case "budget":
      return {
        title: t(m.over ? "overview-step-budget-over" : "overview-step-budget-warn", { client: m.client }),
        detail: t("overview-step-budget-detail", { used: formatQuantity(m.used, 2, intl), volume: formatQuantity(m.volume, 0, intl), to: formatDateShort(m.to, locale) }),
        action: t("overview-action-see-time"),
      };
    case "overdue":
      return {
        title: t("overview-step-overdue", { number: m.number, days: m.days }),
        detail: t("overview-step-overdue-detail", { client: m.client, amount: money(m.outstanding, m.currency) }),
        action: t("overview-action-follow-up"),
      };
    case "draft":
      return {
        title: t("overview-step-draft", { creditNote: m.creditNote ? "yes" : "no", client: m.client }),
        detail: t("overview-step-draft-detail", { amount: money(m.total, m.currency) }),
        action: t("overview-action-review"),
      };
    case "send":
      return {
        title: t("overview-step-send", { number: m.number, client: m.client }),
        detail: t("overview-step-send-detail", { amount: money(m.total, m.currency) }),
        action: t("overview-action-send"),
      };
    case "des":
    case "urssaf": {
      const args = { period: declarationPeriodLabel(t, m.period, locale), amount: formatMoneyCompact(m.amountEur, "EUR", intl), due: dueLabel(t, m.days).toLocaleLowerCase(intl) };
      return m.kind === "des"
        ? { title: t("overview-step-des", args), detail: t("overview-step-des-detail", args), action: t("overview-action-prepare") }
        : { title: t("overview-step-urssaf", args), detail: t("overview-step-urssaf-detail", args), action: t("overview-action-prepare") };
    }
    case "vies_refused":
      return {
        title: t("overview-step-vies-refused", { client: m.client }),
        detail: t("overview-step-vies-refused-detail", { date: date(m.checkedAt) }),
        action: t("overview-action-check"),
      };
    case "vies_check":
      return {
        title: t("overview-step-vies-check", { client: m.client }),
        detail: m.checkedAt ? t("overview-step-vies-check-detail", { date: date(m.checkedAt), status: m.status ?? "error" }) : t("overview-step-vies-never"),
        action: t("overview-action-check"),
      };
    case "vies_many":
      return {
        title: t("overview-step-vies-many", { count: m.count }),
        detail: t("overview-step-vies-many-detail", { names: m.names.join(", "), more: m.more }),
        action: t("overview-action-check"),
      };
  }
}

export async function NextSteps({ steps }: { steps: NextStep[] }) {
  const { t, locale, intl } = await getI18n();
  if (steps.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] flex-col items-start justify-center gap-2 rounded-xl bg-ok-soft/50 px-6 py-6">
        <CheckCircle2 className="size-5 text-ok" />
        <p className="text-lead font-semibold">{t("overview-all-caught-up")}</p>
      </div>
    );
  }
  const [first, ...rest] = steps;
  return (
    <div className={cn(boxClass, "flex flex-col")}>
      <StepRow step={first!} text={stepText(t, locale, intl, first!.message)} primary />
      {rest.slice(0, 6).map((s) => (
        <StepRow key={s.id} step={s} text={stepText(t, locale, intl, s.message)} />
      ))}
      {rest.length > 6 && <p className="border-t px-4 py-2 text-meta text-muted-foreground">{t("overview-steps-more", { count: rest.length - 6 })}</p>}
    </div>
  );
}

/** One thing to do on one line: the whole row opens it, the detail follows the title, the action shows on hover. */
function StepRow({ step, text, primary }: { step: NextStep; text: { title: string; detail: string; action: string }; primary?: boolean }) {
  const { icon: Icon, className } = STEP_ICON[step.tone];
  return (
    <Link href={step.href} className="group flex h-11 items-center gap-3 px-4 transition-colors hover:bg-muted/60 [&:not(:first-child)]:border-t">
      <Icon className={cn("size-4 shrink-0", className)} strokeWidth={2} aria-hidden />
      <span className="flex min-w-0 flex-1 items-baseline gap-2.5">
        <span className={cn("shrink-0 truncate text-control", primary ? "font-semibold text-foreground" : "font-medium text-foreground")}>{text.title}</span>
        <span className="hidden truncate text-small text-faint @xl:inline">{text.detail}</span>
      </span>
      <span className={cn(buttonVariants({ variant: primary ? "secondary" : "ghost", size: "xs" }), "shrink-0", !primary && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>{text.action}</span>
    </Link>
  );
}

/* ------------------------------------------------------ money in motion */

// Ordinal stages: neutral → light blue → blue, then status colours (always labelled).
// Utility classes, not inline var() styles: Tailwind drops CSS variables no class references.
const STAGE_COLOR: Record<PipelineStage["id"], string> = {
  draft: "bg-stage-draft",
  to_send: "bg-stage-send",
  awaiting: "bg-stage-wait",
  overdue: "bg-bad",
  paid: "bg-ok",
};

export async function MoneyInMotion({ stages, year }: { stages: PipelineStage[]; year: string }) {
  const { t, intl } = await getI18n();
  const labels: Record<PipelineStage["id"], string> = {
    draft: t("overview-stage-draft"),
    to_send: t("overview-stage-to_send"),
    awaiting: t("overview-stage-awaiting"),
    overdue: t("overview-stage-overdue"),
    paid: t("overview-stage-paid", { year }),
  };
  const values = stages.map((s) => Number(s.eur)); // geometry only
  const total = values.reduce((a, b) => a + b, 0);
  const open = stages.filter((s) => s.id !== "paid" && s.id !== "draft");
  const openEur = open.reduce((a, s) => a + Number(s.eur), 0);
  const paid = stages.find((s) => s.id === "paid")!;
  const fmt = (v: string | number) => formatMoneyCompact(typeof v === "number" ? v.toFixed(2) : v, "EUR", intl);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-control text-soft-foreground">
        <span className="font-semibold text-foreground">{fmt(openEur)}</span> {t("overview-money-open")}{" "}
        <span className="font-semibold text-foreground">{fmt(paid.eur)}</span> {t("overview-money-paid")}
      </p>
      {total > 0 ? (
        <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label={t("overview-money-bar-label")}>
          {stages.map((s, i) =>
            values[i]! > 0 ? (
              <div
                key={s.id}
                title={t("overview-stage-title", { label: labels[s.id], amount: formatMoney(s.eur, "EUR", intl) })}
                className={cn("h-full first:rounded-l-full last:rounded-r-full", STAGE_COLOR[s.id])}
                style={{ width: `${Math.max(1.5, (values[i]! / total) * 100)}%` }}
              />
            ) : null,
          )}
        </div>
      ) : (
        <div className="h-3 w-full rounded-full bg-muted" />
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @xl:grid-cols-3 @3xl:grid-cols-5">
        {stages.map((s) => (
          <div key={s.id} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-meta text-muted-foreground">
              <span className={cn("size-2 shrink-0 rounded-sm", STAGE_COLOR[s.id])} />
              <span className="truncate">{labels[s.id]}</span>
            </dt>
            <dd className={cn("num mt-1 truncate text-[16px] font-semibold tracking-[-0.01em]", s.id === "overdue" && Number(s.eur) > 0 && "text-bad")}>
              {formatMoneyCompact(s.eur, "EUR", intl)}
            </dd>
            <dd className="text-meta text-faint">
              {t("overview-stage-count", { count: s.count })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* --------------------------------------------------------------- the year */

export async function YearCard({
  year,
  received,
  invoiced,
  contributions,
  franchise,
}: {
  year: string;
  received: string;
  invoiced: string;
  contributions: { total: string };
  franchise: { base: string; higher: string; used: string; share: number } | null;
}) {
  const { t, intl } = await getI18n();
  const higherShare = franchise ? Number(franchise.base) / Number(franchise.higher) : 1;
  return (
    <div className="flex h-full flex-col gap-5 rounded-xl bg-muted/60 p-5">
      <div>
        <p className="text-small text-muted-foreground">{t("overview-year-received", { year })}</p>
        <p className="num mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em]">{formatMoneyCompact(received, "EUR", intl)}</p>
      </div>
      <dl className="flex flex-col gap-2 text-control">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{t("overview-year-invoiced", { year })}</dt>
          <dd className="num">{formatMoney(invoiced, "EUR", intl)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{t("overview-year-contributions")}</dt>
          <dd className="num">{formatMoney(contributions.total, "EUR", intl)}</dd>
        </div>
      </dl>
      {franchise && (
        <div className="mt-auto">
          <div className="mb-2 flex items-baseline justify-between gap-3 text-meta">
            <span className="text-muted-foreground">{t("overview-year-franchise")}</span>
            <span className="num text-soft-foreground">{t("overview-year-franchise-share", { percent: Math.round(franchise.share * 100), base: formatMoneyCompact(franchise.base, "EUR", intl) })}</span>
          </div>
          <div className="relative h-2 rounded-full bg-border">
            <div
              className={cn("absolute inset-y-0 left-0 rounded-full", franchise.share >= 1 ? "bg-bad" : franchise.share >= 0.8 ? "bg-warn" : "bg-primary")}
              style={{ width: `${Math.max(1, franchise.share * higherShare * 100)}%` }}
            />
            <div className="absolute inset-y-[-3px] w-px bg-soft-foreground" style={{ left: `${higherShare * 100}%` }} title={t("overview-year-base-threshold")} />
          </div>
          <p className="mt-1.5 text-caption text-faint">
            {t("overview-year-franchise-limits", { base: formatMoneyCompact(franchise.base, "EUR", intl), higher: formatMoneyCompact(franchise.higher, "EUR", intl), year })}
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------- who owes what */

export async function Receivables({
  rows,
}: {
  rows: { clientId: string; client: string; count: number; amounts: { currency: string; value: string }[]; oldestDue: string | null; overdueDays: number }[];
}) {
  const { t, locale, intl } = await getI18n();
  if (rows.length === 0) return <p className="text-control text-muted-foreground">{t("overview-owed-none")}</p>;
  return (
    <>
      <ul className="flex flex-col">
        {rows.slice(0, 5).map((r) => (
          <li key={r.clientId}>
            <Link href={`/clients/${r.clientId}`} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-muted">
              <span className="min-w-0">
                <span className="block truncate text-control font-medium">{r.client}</span>
                <span className={cn("text-meta", r.overdueDays > 0 ? "text-bad" : "text-muted-foreground")}>
                  {r.overdueDays > 0
                    ? t("overview-owed-overdue", { count: r.count, days: r.overdueDays })
                    : r.oldestDue
                      ? t("overview-owed-next-due", { count: r.count, date: formatDateShort(r.oldestDue, locale) })
                      : t("overview-owed-no-due", { count: r.count })}
                </span>
              </span>
              <span className="num shrink-0 text-control font-semibold">{r.amounts.map((a) => formatMoney(a.value, a.currency, intl)).join(" + ")}</span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > 5 && (
        <TextLink href="/invoices?filter=open" arrow className="mt-1">
          {t("overview-owed-more", { count: rows.length - 5 })}
        </TextLink>
      )}
    </>
  );
}

/* --------------------------------------------------------------- activity */

export async function Activity({ items }: { items: { id: string; at: string; actor: ActivityActor; agent: boolean; event: ActivityEvent }[] }) {
  const { t, locale } = await getI18n();
  if (items.length === 0) return <p className="text-control text-muted-foreground">{t("overview-activity-none")}</p>;
  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((a) => (
        <li key={a.id} className="flex items-start gap-2.5 text-small">
          <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", a.agent ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground")}>
            {a.agent ? <Bot className="size-3" /> : <span className="size-1.5 rounded-full bg-current" />}
          </span>
          <span className="min-w-0 flex-1 leading-snug">
            <span className="font-medium text-foreground">{actorText(t, a.actor)}</span> <span className="text-soft-foreground">{eventText(t, a.actor, a.event)}</span>
            <span className="block text-caption text-faint">{relative(t, locale, a.at)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function actorText(t: Translate, actor: ActivityActor): string {
  return actor.kind === "user" ? t("overview-actor-you") : actor.kind === "assistant" ? t("overview-actor-assistant") : actor.name;
}

/** What the actor did, agreeing with the actor ("You issued…" / "Vous avez émis…"). */
function eventText(t: Translate, actor: ActivityActor, e: ActivityEvent): string {
  const args = {
    who: actor.kind === "user" ? "user" : "other",
    number: e.number ?? "",
    creditNote: e.entity === "credit_note" ? "yes" : "no",
    entity: e.entity,
    entityName: e.entity.replace(/_/g, " "),
  };
  const say: Record<ActivityAction, () => string> = {
    issue: () => t("overview-event-issue", args),
    create_draft: () => t("overview-event-create_draft", args),
    update_draft: () => t("overview-event-update_draft", args),
    delete_draft: () => t("overview-event-delete_draft", args),
    import: () => t("overview-event-import", args),
    record_payment: () => t("overview-event-record_payment", args),
    delete_payment: () => t("overview-event-delete_payment", args),
    mark_sent: () => t("overview-event-mark_sent", args),
    create: () => t("overview-event-create", args),
    update: () => t("overview-event-update", args),
    vies_check: () => t("overview-event-vies_check", args),
    des_filed: () => t("overview-event-des_filed", args),
    urssaf_filed: () => t("overview-event-urssaf_filed", args),
    oauth_consent: () => t("overview-event-oauth_consent", args),
    oauth_disconnect: () => t("overview-event-oauth_disconnect", args),
    create_token: () => t("overview-event-create_token", args),
    revoke_token: () => t("overview-event-revoke_token", args),
  };
  return say[e.action]().trim();
}

function relative(t: Translate, locale: Locale, iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t("overview-time-now");
  if (minutes < 60) return t("overview-time-minutes", { minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("overview-time-hours", { hours });
  const days = Math.round(hours / 24);
  return days < 30 ? t("overview-time-days", { days }) : formatDateShort(iso.slice(0, 10), locale);
}
