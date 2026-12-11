import Link from "next/link";
import { PageHeader } from "@/components/app/layout/page-header";
import { isOpen } from "@/core/invoice/status";
import { Archive, Check, Download, ExternalLink } from "lucide-react";
import { Hint } from "@/components/app/data/hint";
import { StatusBadge } from "@/components/app/data/status-badge";
import { renderEmailTemplate } from "@/core/document/email";
import type { InvoiceDocument } from "@/core/document/types";
import { daysBetween, formatDate, formatDateShort, formatInstantDate, periodLabel } from "@/core/dates";
import { formatMoney, formatQuantity } from "@/core/money";
import { taxRegimeLabel, unitShortLabel } from "@/i18n/domain/invoice";
import { dueLabel } from "@/i18n/format";
import { getI18n } from "@/i18n/server";
import { statusLabel } from "@/i18n/domain/invoice";
import type { getInvoiceDetail } from "@/server/services/invoicing/invoices";
import type { Preferences } from "@/server/services/workspace/settings";
import type { StoredFile } from "@/server/storage";
import { InvoicePreview } from "../editor/invoice-preview";
import { EmailPanel, InvoiceActions, PaymentForm, PaymentRow } from "./client";
import { CopyValue } from "@/components/app/actions/copy";
import { boxClass } from "@/components/app/layout/styles";
import { TabNav } from "@/components/app/navigation/tab-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Detail = Awaited<ReturnType<typeof getInvoiceDetail>>;

export async function IssuedInvoiceView({
  detail,
  prefs,
  pdf,
  view,
}: {
  detail: Detail;
  prefs: Preferences;
  pdf: StoredFile | null;
  view: "details" | "document";
}) {
  const { t, locale, intl } = await getI18n();
  const { invoice, client } = detail;
  const doc = invoice.snapshot!;
  const isCredit = invoice.kind === "credit_note";
  const open = !isCredit && isOpen(detail.status);
  const money = (v: string) => formatMoney(v, invoice.currency, intl);
  const subject = renderEmailTemplate(client.emailSubjectTemplate || prefs.emailSubjectTemplate, doc);
  const body = renderEmailTemplate(client.emailBodyTemplate || prefs.emailBodyTemplate, doc);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        className="mb-0"
        back={{ href: "/invoices", label: t("invoices-title") }}
        title={invoice.number ? <CopyValue value={invoice.number} label={t("invoices-number-label")} /> : t("invoices-draft-number")}
        badges={
          <>
            <StatusBadge status={detail.status} />
            {isCredit && <Badge>{t("invoices-credit-note")}</Badge>}
            {invoice.source === "imported" && <Badge>{t("invoices-imported")}</Badge>}
          </>
        }
        description={
          <>
            <span className="num font-semibold text-foreground">{money(invoice.total)}</span>
            {" · "}
            <Link href={`/clients/${client.id}`} className="hover:underline">
              {doc.buyer.name}
            </Link>
            {" · "}
            {periodLabel(invoice, locale)}
          </>
        }
        actions={
          <>
            <Button asChild variant="secondary">
              <a href={`/invoices/${invoice.id}/pdf?download`}>
                <Download /> {t("invoices-pdf")}
              </a>
            </Button>
            <InvoiceActions id={invoice.id} kind={invoice.kind} canCredit={!isCredit && detail.status !== "credited"} />
          </>
        }
      />

      {!isCredit && <Timeline detail={detail} />}

      {/* View switch */}
      <TabNav
        label={t("invoices-view-label")}
        className="-mb-2"
        items={[
          { href: `/invoices/${invoice.id}`, label: t("invoices-view-details"), active: view !== "document" },
          { href: `/invoices/${invoice.id}?view=document`, label: t("invoices-view-document"), active: view === "document" },
        ]}
        trailing={
          <Hint hint={t("invoices-open-pdf")} focusable={false}>
            <a href={`/invoices/${invoice.id}/pdf`} target="_blank" rel="noopener" aria-label={t("invoices-open-pdf")} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
              <ExternalLink className="size-3.5" />
            </a>
          </Hint>
        }
      />

      {view === "document" ? (
        <div className="mx-auto w-full max-w-[860px]">
          <InvoicePreview doc={doc} draft={false} />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] *:@container">
          <InvoiceSheet
            doc={doc}
            regime={taxRegimeLabel(t, invoice.taxRegime)}
            archive={
              pdf
                ? t(pdf.kind === "original_pdf" ? "invoices-archive-original" : "invoices-archive-generated", {
                    date: invoice.issuedAt ? formatInstantDate(invoice.issuedAt, prefs.timezone, locale) : "",
                    hash: pdf.sha256.slice(0, 12),
                  })
                : invoice.source === "imported"
                  ? t("invoices-archive-imported")
                  : t("invoices-archive-pending")
            }
          />

          <aside className="flex min-w-0 flex-col gap-8 @4xl:sticky-top">
            {!isCredit && (
              <Panel id="payment" title={t("invoices-panel-payment")}>
                <PaymentSummary paid={detail.paid} total={invoice.total} outstanding={detail.outstanding} currency={invoice.currency} overdue={detail.status === "overdue"} />
                {detail.payments.length > 0 && (
                  <ul className="mt-3 flex flex-col">
                    {detail.payments.map((p) => (
                      <PaymentRow
                        key={p.id}
                        payment={{
                          id: p.id,
                          receivedOn: formatDateShort(p.receivedOn, locale),
                          amount: formatMoney(p.amount, p.currency, intl),
                          amountEur: p.currency === "EUR" ? null : formatMoney(p.amountEur, "EUR", intl),
                          source: p.eurSource === "ecb" ? t("invoices-payment-source-ecb", { rate: String(p.ecbRate) }) : p.eurSource === "bank" ? t("invoices-payment-source-bank") : null,
                          fees: p.feesEur !== "0.00" ? formatMoney(p.feesEur, "EUR", intl) : null,
                          method: p.method,
                        }}
                      />
                    ))}
                  </ul>
                )}
                {open && (
                  <div className="mt-4">
                    <PaymentForm invoiceId={invoice.id} currency={invoice.currency} outstanding={detail.outstanding} today={detail.today} />
                  </div>
                )}
              </Panel>
            )}

            {!isCredit && (
              <Panel id="send" title={t("invoices-send")}>
                <EmailPanel
                  id={invoice.id}
                  to={client.billingEmail ?? ""}
                  cc={client.ccEmails}
                  subject={subject}
                  body={body}
                  sentAt={invoice.sentAt ? formatInstantDate(invoice.sentAt, prefs.timezone, locale) : null}
                />
              </Panel>
            )}

            {(detail.creditNotes.length > 0 || detail.creditedInvoice) && (
              <Panel title={isCredit ? t("invoices-panel-credited") : t("invoices-panel-credit-notes")}>
                <ul className="flex flex-col gap-2 text-control">
                  {detail.creditedInvoice && (
                    <li className="flex items-center justify-between gap-2">
                      <Link href={`/invoices/${detail.creditedInvoice.id}`} className="num font-medium hover:underline">
                        {detail.creditedInvoice.number}
                      </Link>
                      <span className="num text-muted-foreground">{formatMoney(detail.creditedInvoice.total, detail.creditedInvoice.currency, intl)}</span>
                    </li>
                  )}
                  {detail.creditNotes.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      <Link href={`/invoices/${c.id}`} className="num font-medium hover:underline">
                        {c.number ?? t("invoices-draft-credit-note")}
                      </Link>
                      <span className="flex items-center gap-2">
                        {c.state === "draft" && <Badge>{statusLabel(t, "draft")}</Badge>}
                        <span className="num text-muted-foreground">{formatMoney(c.total, c.currency, intl)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

/** Issued → sent → due → paid, with dates. */
async function Timeline({ detail }: { detail: Detail }) {
  const { t, locale } = await getI18n();
  const { invoice, payments, status, today } = detail;
  const lastPayment = payments.at(-1);
  const paid = status === "paid";
  const overdueDays = invoice.dueDate && status === "overdue" ? daysBetween(invoice.dueDate, today) : 0;
  const dueIn = invoice.dueDate && !paid && invoice.dueDate >= today ? daysBetween(today, invoice.dueDate) : null;
  const steps: { label: string; date: string | null; empty?: string; note?: string; done: boolean; tone?: "bad" | "warn" }[] = [
    { label: t("invoices-step-issued"), date: invoice.issueDate, done: true },
    { label: t("invoices-step-sent"), date: invoice.sentAt ? invoice.sentAt.toISOString().slice(0, 10) : null, empty: t("invoices-step-not-yet"), done: Boolean(invoice.sentAt) || paid },
    {
      label: t("invoices-step-due"),
      date: invoice.dueDate,
      empty: "—",
      note: overdueDays ? dueLabel(t, -overdueDays) : dueIn !== null ? dueLabel(t, dueIn).toLowerCase() : undefined,
      done: paid || (invoice.dueDate ? invoice.dueDate < today : false),
      tone: overdueDays ? "bad" : undefined,
    },
    {
      label: status === "partially_paid" ? t("invoices-step-partly-paid") : status === "credited" ? t("invoices-step-credited") : t("invoices-step-paid"),
      date: lastPayment ? lastPayment.receivedOn : null,
      empty: status === "credited" ? t("invoices-step-by-credit-note") : t("invoices-step-not-yet"),
      done: paid || status === "credited",
      tone: status === "partially_paid" ? "warn" : undefined,
    },
  ];
  return (
    <div>
      {/* Dots on one track spanning the full width: first at the left edge, last at the right edge. */}
      <div className="flex items-center" aria-hidden>
        {steps.map((s, i) => (
          <div key={s.label} className={cn("flex items-center", i < steps.length - 1 && "flex-1")}>
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full",
                s.tone === "bad" ? "bg-bad text-card" : s.tone === "warn" ? "bg-warn text-card" : s.done ? "bg-primary text-primary-foreground" : "bg-card shadow-control",
              )}
            >
              {s.done && !s.tone && <Check className="size-3" strokeWidth={3} />}
            </span>
            {i < steps.length - 1 && <span className={cn("mx-2 h-px flex-1", steps[i + 1]!.done ? "bg-primary/50" : "bg-input")} />}
          </div>
        ))}
      </div>
      <ol className="relative mt-2.5 h-[54px]">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          return (
            <li
              key={s.label}
              className={cn("absolute top-0 max-w-[30%] whitespace-nowrap", i === 0 ? "text-left" : last ? "text-right" : "-translate-x-1/2 text-center")}
              style={i === 0 ? { left: 0 } : last ? { right: 0 } : { left: `calc(${(i / (steps.length - 1)) * 100}% + ${10 - (20 * i) / (steps.length - 1)}px)` }}
            >
              <p className="text-small font-medium">{s.label}</p>
              <p className="num mt-0.5 text-meta text-muted-foreground">
                {s.date ? (
                  <>
                    {formatDateShort(s.date, locale).replace(/ \d{4}$/, "")}
                    <span className="hidden @xl:inline"> {s.date.slice(0, 4)}</span>
                  </>
                ) : (
                  s.empty
                )}
              </p>
              {s.note && <p className={cn("text-meta", s.tone === "bad" ? "text-bad" : "text-muted-foreground")}>{s.note}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Panel({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-top">
      <h2 className="mb-3 text-small font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

async function PaymentSummary({ paid, total, outstanding, currency, overdue }: { paid: string; total: string; outstanding: string; currency: string; overdue: boolean }) {
  const { t, intl } = await getI18n();
  const share = Number(total) > 0 ? Math.min(1, Number(paid) / Number(total)) : 0; // display geometry only
  const settled = outstanding === "0.00";
  const partly = !settled && paid !== "0.00";
  return (
    <Hint hint={t("invoices-received-of", { paid: formatMoney(paid, currency, intl), total: formatMoney(total, currency, intl) })} focusable={false} className="block">
      <p className="text-meta text-muted-foreground">{settled ? t("invoices-paid-in-full") : t("invoices-outstanding")}</p>
      <p className={cn("num mt-0.5 text-title font-semibold tracking-[-0.02em]", overdue && "text-bad", settled && "text-ok")}>
        {formatMoney(settled ? total : outstanding, currency, intl)}
      </p>
      {partly && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
        </div>
      )}
    </Hint>
  );
}

/** The invoice as one readable sheet: who and when, lines with tasks, totals, then the record. */
async function InvoiceSheet({ doc, regime, archive }: { doc: InvoiceDocument; regime: string; archive: string }) {
  const { t, locale, intl } = await getI18n();
  const money = (v: string) => formatMoney(v, doc.currency, intl);
  const vatMention = doc.tax.mentions.find((m) => m.placement === "vat");
  return (
    <article className={boxClass}>
      <div className="grid grid-cols-1 gap-5 p-5 @xl:grid-cols-2">
        <div>
          <p className="text-meta text-muted-foreground">{t("invoices-billed-to")}</p>
          <p className="mt-1 text-body font-medium">{doc.buyer.name}</p>
          <p className="text-small leading-relaxed text-muted-foreground">
            {doc.buyer.addressLines.join(", ")}
            {doc.buyer.vatNumber && <span className="num block">{t("invoices-vat-number", { number: doc.buyer.vatNumber })}</span>}
          </p>
        </div>
        <div className="@xl:text-right">
          <p className="text-meta text-muted-foreground">{t("invoices-service-period")}</p>
          <p className="mt-1 text-body font-medium">
            {doc.periodStart && doc.periodEnd ? `${formatDate(doc.periodStart, locale)} – ${formatDate(doc.periodEnd, locale)}` : formatDate(doc.serviceDate ?? doc.issueDate, locale)}
          </p>
          {doc.reference && <p className="text-small text-muted-foreground">{t("invoices-reference", { reference: doc.reference })}</p>}
        </div>
      </div>

      <Table inset="box" className="border-t [&_td]:py-3.5 [&_td]:align-top">
        <TableHeader>
          <TableRow>
            <TableHead>{t("invoices-col-service")}</TableHead>
            <TableHead className="text-right">{t("invoices-col-qty")}</TableHead>
            <TableHead className="hidden text-right @xl:table-cell">{t("invoices-col-rate")}</TableHead>
            <TableHead className="text-right">{t("invoices-col-amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {doc.lines.map((l, i) => (
            <TableRow key={i}>
              <TableCell className="whitespace-normal">
                <p className="font-medium">{l.workOrder || l.description}</p>
                {l.workOrder && <p className="text-meta text-muted-foreground">{l.description}</p>}
                {l.tasks.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-0.5 text-small text-soft-foreground">
                    {l.tasks.map((task, j) => (
                      <li key={j} className="flex gap-2">
                        <span className="text-faint">–</span>
                        {task}
                      </li>
                    ))}
                  </ul>
                )}
              </TableCell>
              <TableCell className="num text-right">
                {formatQuantity(l.quantity, 2, intl)} {unitShortLabel(t, l.unit)}
              </TableCell>
              <TableCell className="num hidden text-right text-muted-foreground @xl:table-cell">{money(l.unitPrice)}</TableCell>
              <TableCell className="num text-right font-medium">{money(l.amount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="flex justify-end border-t px-5 py-4">
        <dl className="w-full max-w-[280px] text-control">
          <div className="flex justify-between py-0.5">
            <dt className="text-muted-foreground">{t("invoices-subtotal")}</dt>
            <dd className="num">{money(doc.totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between py-0.5">
            <dt className="text-muted-foreground">{doc.totals.vatRate !== "0" ? t("invoices-vat-rate", { rate: doc.totals.vatRate }) : t("invoices-vat")}</dt>
            <dd className="num">{money(doc.totals.vatAmount)}</dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between border-t pt-2.5">
            <dt className="font-medium">{doc.kind === "credit_note" ? t("invoices-total-credited") : t("invoices-total-due")}</dt>
            <dd className="num text-[16px] font-semibold">{money(doc.totals.total)}</dd>
          </div>
        </dl>
      </div>

      <footer className="flex items-start gap-3 border-t bg-muted/50 px-5 py-3 text-meta text-muted-foreground">
        <p className="flex-1">{vatMention?.text ?? regime}</p>
        <Hint hint={<span className="num">{archive}</span>} className="flex">
          <Archive className="size-3.5 text-faint" aria-label={archive} />
        </Hint>
      </footer>
    </article>
  );
}
