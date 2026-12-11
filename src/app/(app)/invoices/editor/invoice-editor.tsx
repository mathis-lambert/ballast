"use client";

import { boxClass } from "@/components/app/layout/styles";
import { ActionBar } from "@/components/app/actions/action-bar";
import { ArrowDown, ArrowUp, Clock, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { buildInvoiceDocument, type BusinessProfileInput, type ClientProfileInput, type DraftInput } from "@/core/document/build";
import { addDays, endOfMonth, isIsoDate } from "@/core/dates";
import { calculateTotals } from "@/core/invoice/calculate";
import type { Timesheet } from "@/core/document/types";
import { InvoiceTimeDialog } from "@/components/time/invoice-time-dialog";
import { formatMoney, formatQuantity, isDecimal, sum } from "@/core/money";
import { CURRENCIES } from "@/core/countries";
import { REGIME_RULES, TAX_REGIMES, type LegalMention, type TaxRegime } from "@/core/tax/regimes";
import { languageOptions, taxRegimeLabel } from "@/i18n/domain/invoice";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/server/actions";
import { importInvoiceAction, saveAndIssueAction, saveDraftAction } from "../actions";
import { InvoicePreview } from "./invoice-preview";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField, SelectInput } from "@/components/form/fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface EditorClient {
  id: string;
  name: string;
  profile: ClientProfileInput;
  currency: string;
  hourlyRate: string | null;
  language: "en" | "fr";
  taxRegime: TaxRegime;
  vatRate: string;
  paymentTermsDays: number;
  defaultDescription: string | null;
  timesheetAnnex: boolean;
  /** Tracked hours not invoiced yet, offered as a draft of their own. */
  unbilled: { hours: string; from: string; to: string } | null;
}

export interface EditorLine {
  key: string;
  description: string;
  workOrder: string;
  tasks: string;
  quantity: string;
  unit: "hour" | "day" | "unit";
  unitPrice: string;
}

export interface EditorState {
  clientId: string;
  language: "en" | "fr";
  issueDate: string;
  serviceDate: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  currency: string;
  reference: string;
  taxRegime: TaxRegime;
  vatRate: string;
  paymentTermsDays: number;
  paymentTerms: string;
  notes: string;
  /** Attach the timesheet of the linked sessions (only shown when sessions are linked). */
  includeTimesheet: boolean;
  lines: EditorLine[];
}

let keySeq = 0;
export const lineKey = () => `l${++keySeq}-${Math.random().toString(36).slice(2, 6)}`;

function toPayload(s: EditorState) {
  return {
    clientId: s.clientId,
    language: s.language,
    issueDate: s.issueDate,
    serviceDate: s.serviceDate || null,
    periodStart: s.periodStart || null,
    periodEnd: s.periodEnd || null,
    dueDate: s.dueDate || null,
    currency: s.currency,
    reference: s.reference || null,
    taxRegime: s.taxRegime,
    vatRate: s.vatRate || "0",
    paymentTermsDays: s.paymentTermsDays,
    paymentTerms: s.paymentTerms || null,
    notes: s.notes || null,
    includeTimesheet: s.includeTimesheet,
    lines: s.lines.map((l) => ({
      description: l.description,
      workOrder: l.workOrder || null,
      tasks: l.tasks,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unitPrice,
    })),
  };
}

const safeDecimal = (v: string) => (isDecimal(v) ? v.replace(",", ".").replace(/\s/g, "") : "0");

export function InvoiceEditor({
  invoiceId,
  kind,
  initial,
  clients,
  business,
  mentions,
  today,
  creditedInvoice,
  mode = "edit",
  timesheet = null,
}: {
  invoiceId: string | null;
  kind: "invoice" | "credit_note";
  initial: EditorState;
  clients: EditorClient[];
  business: BusinessProfileInput | null;
  mentions: LegalMention[];
  today: string;
  creditedInvoice: { number: string; issueDate: string } | null;
  mode?: "edit" | "import";
  /** The sessions this draft bills, for the annex option and its preview. */
  timesheet?: Timesheet | null;
}) {
  const { t, intl } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<EditorState>(initial);
  const [dueTouched, setDueTouched] = useState(Boolean(invoiceId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importNumber, setImportNumber] = useState("");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [dirty, setDirty] = useState(false);
  const originalFile = useRef<HTMLInputElement>(null);

  const client = clients.find((c) => c.id === state.clientId) ?? null;
  const isCredit = kind === "credit_note";
  const chargesVat = REGIME_RULES[state.taxRegime].chargesVat;

  const update = (patch: Partial<EditorState>) => {
    setDirty(true);
    setState((s) => {
      const next = { ...s, ...patch };
      if (!dueTouched && (patch.issueDate || patch.paymentTermsDays !== undefined) && isIsoDate(next.issueDate)) {
        next.dueDate = addDays(next.issueDate, next.paymentTermsDays);
      }
      return next;
    });
  };
  const updateLine = (key: string, patch: Partial<EditorLine>) =>
    update({ lines: state.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });

  function selectClient(id: string) {
    const c = clients.find((x) => x.id === id);
    if (!c) return update({ clientId: id });
    update({
      clientId: id,
      currency: c.currency,
      language: c.language,
      taxRegime: c.taxRegime,
      vatRate: c.vatRate,
      paymentTermsDays: c.paymentTermsDays,
      lines: state.lines.map((l) => ({
        ...l,
        description: l.description && l.description !== "Consulting services" ? l.description : c.defaultDescription || l.description,
        unitPrice: l.unitPrice === "0" || l.unitPrice === "" ? (c.hourlyRate ?? l.unitPrice) : l.unitPrice,
      })),
    });
  }

  function selectMonth(month: string) {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    const start = `${month}-01`;
    const end = endOfMonth(start);
    const issue = end < today ? today : end;
    update({ periodStart: start, periodEnd: end, serviceDate: end, issueDate: issue });
  }

  const totals = useMemo(
    () =>
      calculateTotals(
        state.lines.map((l) => ({ quantity: safeDecimal(l.quantity), unitPrice: safeDecimal(l.unitPrice) })),
        { currency: state.currency, vatRate: chargesVat ? safeDecimal(state.vatRate) : "0", sign: isCredit ? -1 : 1 },
      ),
    [state.lines, state.currency, state.vatRate, chargesVat, isCredit],
  );

  const doc = useMemo(() => {
    if (!client || !business) return null;
    const draft: DraftInput = {
      kind,
      number: mode === "import" ? importNumber || null : null,
      language: state.language,
      issueDate: isIsoDate(state.issueDate) ? state.issueDate : today,
      serviceDate: isIsoDate(state.serviceDate) ? state.serviceDate : null,
      periodStart: isIsoDate(state.periodStart) ? state.periodStart : null,
      periodEnd: isIsoDate(state.periodEnd) ? state.periodEnd : null,
      dueDate: isIsoDate(state.dueDate) ? state.dueDate : null,
      currency: state.currency,
      reference: state.reference || null,
      taxRegime: state.taxRegime,
      vatRate: safeDecimal(state.vatRate),
      paymentTermsDays: state.paymentTermsDays,
      paymentTerms: state.paymentTerms || null,
      notes: state.notes || null,
      lines: state.lines.map((l) => ({
        description: l.description || "—",
        workOrder: l.workOrder || null,
        tasks: l.tasks,
        quantity: safeDecimal(l.quantity),
        unit: l.unit,
        unitPrice: safeDecimal(l.unitPrice),
      })),
      creditedInvoice,
    };
    const built = buildInvoiceDocument(draft, business, client.profile, mentions);
    return timesheet && state.includeTimesheet ? { ...built, version: 2 as const, timesheet } : built;
  }, [state, client, business, mentions, kind, creditedInvoice, today, mode, importNumber, timesheet]);

  function handle<T>(result: ActionResult<T>, onOk: (data: T) => void) {
    if (result.ok) {
      setErrors({});
      setDirty(false);
      onOk((result as { data: T }).data);
    } else {
      setErrors(result.fields ?? {});
      toast.error(result.error);
    }
  }

  const save = () =>
    start(async () => {
      const result = await saveDraftAction(invoiceId, toPayload(state));
      handle(result, (d) => {
        toast.success(t("invoices-editor-saved"));
        if (!invoiceId) router.replace(`/invoices/${d.id}`);
        else router.refresh();
      });
    });

  const issue = () =>
    start(async () => {
      const result = await saveAndIssueAction(invoiceId, toPayload(state));
      setConfirmOpen(false);
      handle(result, (d) => {
        toast.success(t("invoices-editor-issued", { kind, number: d.number }));
        router.replace(`/invoices/${d.id}`);
        router.refresh();
      });
    });

  const recordImport = () =>
    start(async () => {
      const form = new FormData();
      const file = originalFile.current?.files?.[0];
      if (file) form.set("original", file);
      const result = await importInvoiceAction({ ...toPayload(state), number: importNumber }, form);
      handle(result, (d) => {
        toast.success(t("invoices-editor-recorded", { number: importNumber }));
        router.replace(`/invoices/${d.id}`);
      });
    });

  const err = (path: string) => errors[path];

  if (clients.length === 0) {
    return (
      <Alert variant="info">
        <AlertTitle>{t("invoices-add-client-first")}</AlertTitle>
        <AlertDescription>{t("invoices-editor-no-client-text")}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {!business && (
        <Alert variant="warn">
          <AlertTitle>{t("invoices-editor-no-business")}</AlertTitle>
          <AlertDescription>
            {t("invoices-editor-no-business-text")}
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={view} onValueChange={(v) => setView(v as "edit" | "preview")} className="@4xl:hidden">
        <TabsList className="w-full">
          <TabsTrigger value="edit">{t("action-edit")}</TabsTrigger>
          <TabsTrigger value="preview">{t("invoices-editor-tab-preview")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-10 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] *:@container">
        <div className={cn("flex min-w-0 flex-col gap-9", view === "preview" && "hidden @4xl:flex")}>
          {mode === "import" && (
            <Group title={t("invoices-editor-original")}>
              <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
                <FormField label={t("invoices-editor-number")} error={err("number")} hint={t("invoices-editor-number-hint")}>
                  <Input value={importNumber} onChange={(e) => setImportNumber(e.target.value)} placeholder={t("invoices-editor-number-placeholder")} className="num" />
                </FormField>
                <FormField label={t("invoices-editor-original-pdf")} hint={t("invoices-editor-original-pdf-hint")}>
                  <Input ref={originalFile} type="file" accept="application/pdf" />
                </FormField>
              </div>
            </Group>
          )}

          <Group title={isCredit ? t("invoices-credit-note") : t("invoices-editor-client-period")}>
            <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
              <FormField label={t("invoices-editor-client")} error={err("clientId")} className="@sm:col-span-2">
                <SelectInput value={state.clientId || undefined} onValueChange={selectClient} disabled={isCredit} placeholder={t("invoices-editor-client-placeholder")} options={clients.map((c) => ({ value: c.id, label: c.name }))} />
              </FormField>
              {!isCredit && (
                <FormField label={t("invoices-editor-month")} hint={t("invoices-editor-month-hint")}>
                  <Input type="month" value={state.periodStart.slice(0, 7)} onChange={(e) => selectMonth(e.target.value)} />
                </FormField>
              )}
              <FormField label={t("invoices-editor-issue-date")} error={err("issueDate")}>
                <Input type="date" value={state.issueDate} onChange={(e) => update({ issueDate: e.target.value })} />
              </FormField>
              <FormField label={t("invoices-editor-period-start")} error={err("periodStart")}>
                <Input type="date" value={state.periodStart} onChange={(e) => update({ periodStart: e.target.value })} />
              </FormField>
              <FormField label={t("invoices-editor-period-end")} error={err("periodEnd")}>
                <Input type="date" value={state.periodEnd} onChange={(e) => update({ periodEnd: e.target.value })} />
              </FormField>
              <FormField label={t("invoices-editor-service-date")} error={err("serviceDate")} hint={t("invoices-editor-service-date-hint")}>
                <Input type="date" value={state.serviceDate} onChange={(e) => update({ serviceDate: e.target.value })} />
              </FormField>
              {!isCredit && (
                <FormField label={t("invoices-editor-due-date")} error={err("dueDate")} hint={dueTouched ? undefined : t("invoices-editor-due-hint", { days: state.paymentTermsDays })}>
                  <Input
                    type="date"
                    value={state.dueDate}
                    onChange={(e) => {
                      setDueTouched(true);
                      update({ dueDate: e.target.value });
                    }}
                  />
                </FormField>
              )}
            </div>
          </Group>

          <Group
            title={t("invoices-editor-services")}
            actions={
              !isCredit &&
              !invoiceId &&
              mode === "edit" &&
              client?.unbilled && (
                <InvoiceTimeDialog client={{ id: client.id, name: client.name, timesheetAnnex: client.timesheetAnnex }} from={client.unbilled.from} to={client.unbilled.to} today={today}>
                  <Button size="sm" variant="ghost">
                    <Clock /> {t("invoices-editor-tracked", { hours: formatQuantity(client.unbilled.hours, 2, intl) })}
                  </Button>
                </InvoiceTimeDialog>
              )
            }
          >
            <ol className="flex flex-col gap-3">
              {state.lines.map((line, index) => (
                <li key={line.key} className={cn(boxClass, "p-3.5")}>
                  <div className="grid grid-cols-6 gap-3">
                    <FormField label={t("invoices-editor-description")} error={err(`lines.${index}.description`)} className="col-span-6 @md:col-span-4">
                      <Input value={line.description} onChange={(e) => updateLine(line.key, { description: e.target.value })} />
                    </FormField>
                    <FormField label={t("invoices-editor-work-order")} className="col-span-6 @md:col-span-2">
                      <Input value={line.workOrder} onChange={(e) => updateLine(line.key, { workOrder: e.target.value })} placeholder={t("invoices-editor-work-order-placeholder")} />
                    </FormField>
                    <FormField label={line.unit === "hour" ? t("invoices-editor-hours") : line.unit === "day" ? t("invoices-editor-days") : t("invoices-editor-quantity")} error={err(`lines.${index}.quantity`)} className="col-span-2">
                      <Input inputMode="decimal" className="num text-right" value={line.quantity} onChange={(e) => updateLine(line.key, { quantity: e.target.value })} />
                    </FormField>
                    <FormField label={t("invoices-editor-unit")} className="col-span-2 @md:col-span-1">
                      <SelectInput value={line.unit} onValueChange={(v) => updateLine(line.key, { unit: v as EditorLine["unit"] })} options={[{ value: "hour", label: t("invoices-unit-hour") }, { value: "day", label: t("invoices-unit-day") }, { value: "unit", label: t("invoices-unit-unit") }]} />
                    </FormField>
                    <FormField label={t("invoices-editor-rate", { currency: state.currency })} error={err(`lines.${index}.unitPrice`)} className="col-span-2 @md:col-span-3">
                      <Input inputMode="decimal" className="num text-right" value={line.unitPrice} onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })} />
                    </FormField>
                    <FormField label={t("invoices-editor-tasks")} hint={t("invoices-editor-tasks-hint")} className="col-span-6">
                      <Textarea rows={Math.min(8, Math.max(2, line.tasks.split("\n").length + 1))} value={line.tasks} onChange={(e) => updateLine(line.key, { tasks: e.target.value })} />
                    </FormField>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={t("invoices-editor-move-up")} disabled={index === 0} onClick={() => update({ lines: move(state.lines, index, -1) })}>
                        <ArrowUp />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={t("invoices-editor-move-down")} disabled={index === state.lines.length - 1} onClick={() => update({ lines: move(state.lines, index, 1) })}>
                        <ArrowDown />
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={t("invoices-editor-remove-line")} onClick={() => update({ lines: state.lines.filter((l) => l.key !== line.key) })}>
                        <Trash2 />
                      </Button>
                    </div>
                    <span className="num text-control font-medium">{formatMoney(totals.lines[index] ?? "0", state.currency, intl)}</span>
                  </div>
                </li>
              ))}
            </ol>
            <div>
              <Button variant="secondary"
                size="sm"
                onClick={() =>
                  update({
                    lines: [
                      ...state.lines,
                      { key: lineKey(), description: client?.defaultDescription ?? "", workOrder: "", tasks: "", quantity: "1", unit: "hour", unitPrice: client?.hourlyRate ?? "0" },
                    ],
                  })
                }
              >
                <Plus /> {t("invoices-editor-add-line")}
              </Button>
            </div>
          </Group>

          <Group title={t("invoices-editor-terms")}>
            <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
              <FormField label={t("invoices-editor-reference")} hint={t("invoices-editor-reference-hint")}>
                <Input value={state.reference} onChange={(e) => update({ reference: e.target.value })} />
              </FormField>
              <FormField label={t("invoices-editor-language")}>
                <SelectInput value={state.language} onValueChange={(v) => update({ language: v as "en" | "fr" })} options={languageOptions(t)} />
              </FormField>
              <FormField label={t("invoices-editor-currency")}>
                <SelectInput value={state.currency} onValueChange={(v) => update({ currency: v })} disabled={isCredit} options={[...new Set([state.currency, ...CURRENCIES])].map((c) => ({ value: c, label: c }))} />
              </FormField>
              {!isCredit && (
                <FormField label={t("invoices-editor-payment-days")}>
                  <Input type="number" min={0} max={365} value={state.paymentTermsDays} onChange={(e) => update({ paymentTermsDays: Number(e.target.value) || 0 })} />
                </FormField>
              )}
              <FormField label={t("invoices-editor-regime")} className="@sm:col-span-2">
                <SelectInput value={state.taxRegime} onValueChange={(v) => update({ taxRegime: v as TaxRegime })} options={TAX_REGIMES.map((r) => ({ value: r, label: taxRegimeLabel(t, r) }))} />
              </FormField>
              {chargesVat && (
                <FormField label={t("invoices-editor-vat-rate")} error={err("vatRate")}>
                  <Input inputMode="decimal" value={state.vatRate} onChange={(e) => update({ vatRate: e.target.value })} />
                </FormField>
              )}
              {!isCredit && (
                <FormField label={t("invoices-editor-payment-text")} hint={t("invoices-editor-payment-text-hint")} className="@sm:col-span-2">
                  <Textarea rows={2} value={state.paymentTerms} onChange={(e) => update({ paymentTerms: e.target.value })} />
                </FormField>
              )}
              <FormField label={t("invoices-editor-notes")} hint={t("invoices-editor-notes-hint")} className="@sm:col-span-2">
                <Textarea rows={2} value={state.notes} onChange={(e) => update({ notes: e.target.value })} />
              </FormField>
              {timesheet && !isCredit && (
                <Label className="text-control font-normal text-foreground @sm:col-span-2">
                  <Checkbox checked={state.includeTimesheet} onCheckedChange={(v) => update({ includeTimesheet: v === true })} />
                  {t("invoices-editor-timesheet", { sessions: timesheet.rows.length, hours: formatQuantity(timesheet.totalHours, 2, intl) })}
                </Label>
              )}
            </div>
            {client && state.taxRegime === "eu_reverse_charge" && !client.profile.vatNumber && (
              <Alert variant="bad">{t("invoices-editor-reverse-charge-vat")}</Alert>
            )}
          </Group>
        </div>

        <div className={cn("min-w-0", view === "edit" && "hidden @4xl:block")}>
          <div className="sticky-top">
            {doc ? <InvoicePreview doc={doc} draft={mode !== "import"} /> : <Alert>{t("invoices-editor-choose-client")}</Alert>}
          </div>
        </div>
      </div>

      <ActionBar className="block">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="num flex items-baseline gap-5 text-control">
            <span className="text-muted-foreground">
              {t("invoices-subtotal")} <span className="text-foreground">{formatMoney(totals.subtotal, state.currency, intl)}</span>
            </span>
            {chargesVat && (
              <span className="text-muted-foreground">
                {t("invoices-vat")} <span className="text-foreground">{formatMoney(totals.vatAmount, state.currency, intl)}</span>
              </span>
            )}
            <span className="text-lead font-semibold tracking-[-0.01em]">{formatMoney(totals.total, state.currency, intl)}</span>
            <span className="hidden text-meta text-muted-foreground @xl:inline">
              {t("invoices-editor-total-hours", { hours: formatQuantity(sumHours(state.lines), 2, intl) })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {dirty && <span className="text-meta text-muted-foreground">{t("invoices-editor-unsaved")}</span>}
            {mode === "import" ? (
              <Button disabled={pending} onClick={recordImport}>
                {t("invoices-editor-record")}
              </Button>
            ) : (
              <>
                <Button variant="secondary" disabled={pending} onClick={save}>
                  {t("invoices-editor-save")}
                </Button>
                <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                  <DialogTrigger asChild>
                    <Button disabled={pending || !business}>
                      {t("invoices-editor-issue", { kind })}
                    </Button>
                  </DialogTrigger>
                  <ConfirmIssue
                    pending={pending}
                    onConfirm={issue}
                    kind={kind}
                    total={formatMoney(totals.total, state.currency, intl)}
                    clientName={client?.name ?? ""}
                  />
                </Dialog>
              </>
            )}
          </div>
        </div>
      </ActionBar>
    </div>
  );
}

function sumHours(lines: EditorLine[]): string {
  return sum(lines.filter((l) => l.unit === "hour").map((l) => safeDecimal(l.quantity))).toFixed();
}

function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item!);
  return next;
}

function Group({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-body font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-small text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function ConfirmIssue({ pending, onConfirm, kind, total, clientName }: { pending: boolean; onConfirm: () => void; kind: "invoice" | "credit_note"; total: string; clientName: string }) {
  const { t } = useI18n();
  return (
    <DialogContent className="sm:max-w-[440px]" showCloseButton={false}>
      <DialogHeader>
        <DialogTitle>{t("invoices-issue-confirm", { kind })}</DialogTitle>
        <DialogDescription className="leading-relaxed">
          <span className="num font-medium text-foreground">{total}</span> {t("invoices-issue-confirm-body", { client: clientName, kind })}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="secondary">{t("action-cancel")}</Button>
        </DialogClose>
        <Button disabled={pending} onClick={onConfirm}>
          {pending ? t("invoices-editor-issuing") : t("invoices-editor-issue", { kind })}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
