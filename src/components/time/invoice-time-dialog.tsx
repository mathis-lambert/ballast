"use client";

import { FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { invoiceTimeAction, previewTimeInvoiceAction } from "@/app/(app)/time/actions";
import { FormField, CheckboxField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { addMonths, endOfMonth, formatDateShort } from "@/core/dates";
import { formatMoney, formatQuantity } from "@/core/money";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Preview = Extract<Awaited<ReturnType<typeof previewTimeInvoiceAction>>, { ok: true }>["data"];

/**
 * "Invoice these hours": pick the period, see the lines, hours and contract overruns the draft
 * would hold, decide on the annex and on hours past a volume, then create the draft and open it.
 */
export function InvoiceTimeDialog({
  client,
  from: initialFrom,
  to: initialTo,
  today,
  children,
}: {
  client: { id: string; name: string; timesheetAnnex: boolean };
  from: string;
  to: string;
  today: string;
  children?: ReactNode;
}) {
  const { t, intl, locale } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [annex, setAnnex] = useState(client.timesheetAnnex);
  const [exclude, setExclude] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, start] = useTransition();

  const lastMonth = addMonths(today.slice(0, 7), -1);
  const presets = [
    { label: t("time-invoice-unbilled"), from: initialFrom, to: initialTo },
    { label: t("time-invoice-last-month"), from: `${lastMonth}-01`, to: endOfMonth(`${lastMonth}-01`) },
    { label: t("time-invoice-this-month"), from: `${today.slice(0, 7)}-01`, to: today },
  ];

  useEffect(() => {
    if (!open || !from || !to) return;
    let stale = false;
    const id = window.setTimeout(async () => {
      setLoading(true);
      const result = await previewTimeInvoiceAction({ clientId: client.id, from, to, overLimit: exclude ? "exclude" : undefined });
      if (stale) return;
      setLoading(false);
      if (result.ok) {
        setPreview(result.data);
        setError(null);
      } else {
        setPreview(null);
        setError(result.error);
      }
    }, 200);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [open, from, to, exclude, client.id]);

  const asks = preview?.overLimit.some((o) => o.rule === "ask") || exclude;

  function create() {
    start(async () => {
      const result = await invoiceTimeAction({ clientId: client.id, from, to, includeTimesheet: annex, overLimit: asks ? (exclude ? "exclude" : "include") : undefined });
      if (!result.ok) return void toast.error(result.error, { duration: 7000 });
      toast.success(t("time-invoice-created", { hours: formatQuantity(result.data.totalHours, 2, intl) }));
      setOpen(false);
      router.push(`/invoices/${result.data.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children ?? (
          <Button size="sm">
            <FileText /> {t("time-invoice-action")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>{t("time-invoice-title", { client: client.name })}</DialogTitle>
          <DialogDescription>{t("time-invoice-description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <Button
              key={p.label}
              size="xs"
              variant={p.from === from && p.to === to ? "default" : "secondary"}
              onClick={() => {
                setFrom(p.from);
                setTo(p.to);
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t("time-invoice-from")} htmlFor="ti-from">
            <Input id="ti-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label={t("time-invoice-to")} htmlFor="ti-to">
            <Input id="ti-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </FormField>
        </div>

        <div className={cn("min-h-28 overflow-y-auto rounded-lg border transition-opacity", loading && "opacity-60")}>
          {error ? (
            <p className="px-4 py-8 text-center text-small text-muted-foreground">{error}</p>
          ) : !preview ? (
            <div className="grid h-28 place-items-center">
              <Spinner />
            </div>
          ) : (
            <table className="w-full text-small">
              <tbody className="divide-y">
                {preview.lines.map((l, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-medium">{l.workOrder}</td>
                    <td className="num px-3 py-2 text-right text-muted-foreground">
                      {formatQuantity(l.quantity, 2, intl)} h × {formatMoney(l.unitPrice, preview.currency, intl)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t">
                  <td className="px-3 py-2 text-muted-foreground">{t("time-invoice-summary", { sessions: preview.sessions, hours: formatQuantity(preview.totalHours, 2, intl) })}</td>
                  <td className="num px-3 py-2 text-right font-semibold">{formatMoney(preview.total, preview.currency, intl)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {preview?.overLimit.map((o, i) => (
          <p key={i} className="rounded-lg bg-warn-soft px-3 py-2 text-small text-warn">
            {t("time-invoice-over", {
              excess: formatQuantity(o.excessHours, 2, intl),
              volume: formatQuantity(o.volumeHours, 2, intl),
              from: formatDateShort(o.from, locale),
              to: formatDateShort(o.to, locale),
              rule: o.applied,
            })}
          </p>
        ))}
        {!!preview?.otherCurrency && <p className="text-small text-muted-foreground">{t("time-invoice-other-currency", { count: preview.otherCurrency })}</p>}

        <div className="flex flex-col gap-2.5">
          {asks && (
            <CheckboxField name="excludeOver" label={t("time-invoice-exclude-over")} checked={exclude} onCheckedChange={(v) => setExclude(v)} />
          )}
          <CheckboxField name="timesheet" label={t("time-invoice-annex")} checked={annex} onCheckedChange={(v) => setAnnex(v)} />
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {t("action-cancel")}
          </Button>
          <Button onClick={create} disabled={pending || loading || !preview}>
            {pending ? t("time-invoice-creating") : t("time-invoice-create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
