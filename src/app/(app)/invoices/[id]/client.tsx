"use client";

import { Hint } from "@/components/app/data/hint";
import { Check, ChevronDown, Mail, MoreHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/app/actions/confirm";
import { CopyButton, CopyIconButton } from "@/components/app/actions/copy";
import { ActionButton, ActionForm, SubmitButton } from "@/components/form/action-form";
import { SelectField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { paymentMethodLabel } from "@/i18n/domain/invoice";
import { useI18n } from "@/i18n/client";
import {
  creditNoteAction,
  deleteDraftAction,
  deletePaymentAction,
  duplicateAction,
  recordPaymentAction,
  setSentAction,
} from "../actions";

export function InvoiceActions({ id, kind, canCredit }: { id: string; kind: "invoice" | "credit_note"; canCredit: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; data?: { id: string } }>, message: string) =>
    start(async () => {
      const result = await fn();
      if (result.ok && result.data) {
        toast.success(message);
        router.push(`/invoices/${result.data.id}`);
      } else if (!result.ok) toast.error(result.error ?? t("invoices-action-failed"));
    });

  if (kind !== "invoice") return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="icon" aria-label={t("invoices-more-actions")} disabled={pending}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-[220px]">
        <DropdownMenuItem onSelect={() => run(() => duplicateAction(id), t("invoices-duplicated"))}>{t("invoices-duplicate")}</DropdownMenuItem>
        {canCredit && (
          <DropdownMenuItem
            onSelect={async () => {
              const ok = await ask({
                title: t("invoices-credit-confirm"),
                description: t("invoices-credit-confirm-description"),
                confirmLabel: t("invoices-credit-confirm-action"),
              });
              if (ok) run(() => creditNoteAction(id), t("invoices-credit-created"));
            }}
          >
            {t("invoices-create-credit")}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DeleteDraft({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <ActionButton
      action={() => deleteDraftAction(id)}
      confirm={{ title: t("invoices-delete-draft-confirm"), description: t("invoices-delete-draft-description"), confirmLabel: t("invoices-delete-draft"), tone: "danger" }}
      variant="ghost"
      success={t("invoices-draft-deleted")}
      onSuccess={() => router.push("/invoices")}
    >
      <Trash2 /> {t("invoices-delete-draft")}
    </ActionButton>
  );
}

export function PaymentForm({ invoiceId, currency, outstanding, today }: { invoiceId: string; currency: string; outstanding: string; today: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div>
        <Button onClick={() => setOpen(true)}>
          {t("invoices-record-payment")}
        </Button>
      </div>
    );
  }
  return (
    <ActionForm
      action={recordPaymentAction.bind(null, invoiceId)}
      success={t("invoices-payment-recorded")}
      onSuccess={() => setOpen(false)}
      className="flex flex-col gap-4 rounded-xl bg-muted p-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <TextField name="receivedOn" type="date" label={t("invoices-payment-received-on")} defaultValue={today} required />
        <TextField name="amount" label={t("invoices-payment-amount", { currency })} defaultValue={outstanding} inputMode="decimal" className="num" required />
        {currency !== "EUR" && (
          <TextField
            name="amountEur"
            label={t("invoices-payment-amount-eur")}
            inputMode="decimal"
            className="num col-span-2"
            hint={t("invoices-payment-amount-eur-hint")}
          />
        )}
        <TextField name="feesEur" label={t("invoices-payment-fees")} inputMode="decimal" className="num" defaultValue="0" hint={t("invoices-payment-fees-hint")} />
        <SelectField
          name="method"
          label={t("invoices-payment-method")}
          defaultValue="bank_transfer"
          options={[
            { value: "bank_transfer", label: t("payment-method-bank_transfer") },
            { value: "card", label: t("payment-method-card") },
            { value: "other", label: t("payment-method-other") },
          ]}
        />
        <TextField name="bankReference" label={t("invoices-payment-reference")} className="col-span-2" />
      </div>
      <div className="flex gap-2">
        <SubmitButton>{t("invoices-payment-save")}</SubmitButton>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t("action-cancel")}
        </Button>
      </div>
    </ActionForm>
  );
}

export function PaymentRow({
  payment,
}: {
  payment: { id: string; receivedOn: string; amount: string; amountEur: string | null; source: string | null; fees: string | null; method: string };
}) {
  const { t } = useI18n();
  const details = [
    paymentMethodLabel(t, payment.method),
    payment.amountEur && `${payment.amountEur} (${payment.source})`,
    payment.fees && t("invoices-payment-fees-line", { amount: payment.fees }),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="group flex h-8 items-center gap-2.5 text-control">
      <Check className="size-3.5 shrink-0 text-ok" strokeWidth={2.5} aria-hidden />
      <Hint hint={details} className="num min-w-0 flex-1 truncate">
        <span className="font-medium">{payment.amount}</span> <span className="text-muted-foreground">· {payment.receivedOn}</span>
      </Hint>
      <ActionButton
        action={() => deletePaymentAction(payment.id)}
        confirm={{ title: t("invoices-payment-remove-confirm"), description: t("invoices-payment-remove-description"), confirmLabel: t("invoices-payment-remove"), tone: "danger" }}
        variant="ghost"
        size="icon-sm"
        label={t("invoices-payment-remove")}
        className="size-6 text-faint opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        success={t("invoices-payment-removed")}
      >
        <Trash2 />
      </ActionButton>
    </li>
  );
}

export function EmailPanel({ id, to, cc, subject, body, sentAt }: { id: string; to: string; cc: string[]; subject: string; body: string; sentAt: string | null }) {
  const { t } = useI18n();
  const [text, setText] = useState(body);
  const [showMessage, setShowMessage] = useState(false);
  const mailto = `mailto:${encodeURIComponent(to)}?${[cc.length ? `cc=${encodeURIComponent(cc.join(","))}` : "", `subject=${encodeURIComponent(subject)}`, `body=${encodeURIComponent(text)}`]
    .filter(Boolean)
    .join("&")}`;
  return (
    <div className="flex flex-col gap-4 text-control">
      {sentAt && (
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-ok">
            <Check className="size-3.5" strokeWidth={2.5} /> {t("invoices-sent-on", { date: sentAt })}
          </span>
          <ActionButton action={() => setSentAction(id, false)} variant="ghost" size="xs" className="text-muted-foreground" success={t("invoices-marked-not-sent")}>
            {t("invoices-undo")}
          </ActionButton>
        </div>
      )}
      <dl className="flex flex-col divide-y rounded-lg bg-card shadow-control">
        <Row label={t("invoices-email-to")} copyLabel={t("invoices-email-copy-to")} value={to || "—"} />
        {cc.length > 0 && <Row label={t("invoices-email-cc")} copyLabel={t("invoices-email-copy-cc")} value={cc.join(", ")} />}
        <Row label={t("invoices-email-subject")} copyLabel={t("invoices-email-copy-subject")} value={subject} />
        <Collapsible open={showMessage} onOpenChange={setShowMessage} className="px-3 py-2">
          <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-sm text-left">
            <span className="w-14 shrink-0 text-muted-foreground">{t("invoices-email-message")}</span>
            <span className="min-w-0 flex-1 truncate text-soft-foreground">{showMessage ? "" : text.split("\n").find((l) => l.trim() && !/^(hi|hello|bonjour)\b/i.test(l.trim())) ?? text}</span>
            <ChevronDown className={`size-3.5 shrink-0 text-faint transition-transform ${showMessage ? "rotate-180" : ""}`} />
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 flex flex-col gap-2">
            <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex justify-end">
              <CopyButton value={text} label={t("invoices-email-copy-message")} />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="secondary">
          <a href={mailto}>
            <Mail /> {t("invoices-email-open")}
          </a>
        </Button>
        {!sentAt && (
          <ActionButton action={() => setSentAction(id, true)} variant="default" success={t("invoices-marked-sent")}>
            {t("invoices-mark-sent")}
          </ActionButton>
        )}
      </div>
    </div>
  );
}

function Row({ label, copyLabel, value }: { label: string; copyLabel: string; value: string }) {
  return (
    <div className="group flex items-center gap-3 px-3 py-2">
      <dt className="w-14 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 truncate">{value}</dd>
      {value !== "—" && (
        <CopyIconButton value={value} label={copyLabel} className="size-6 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100" />
      )}
    </div>
  );
}
