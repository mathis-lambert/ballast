"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/form/action-form";
import { FormField, TextField } from "@/components/form/fields";
import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { estimateContributions, type ContributionRate } from "@/core/compliance/urssaf";
import { formatDayMonth } from "@/core/dates";
import { dec, formatMoney, sum } from "@/core/money";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/server/actions";

export interface FilingReceipt {
  paymentId: string;
  receivedOn: string;
  invoiceNumber: string;
  clientName: string;
  amountEur: string;
}

/**
 * Marks a URSSAF period as declared, as it was on the URSSAF site: the receipts it included (its
 * own by default, plus any credited just after it closed), the revenue and the contributions shown
 * there. Both figures follow the ticked receipts until edited.
 */
export function UrssafFilingForm({
  action,
  own,
  next,
  nextPeriodLabel,
  rates,
  today,
}: {
  action: (form: FormData) => Promise<ActionResult<void>>;
  own: FilingReceipt[];
  next: FilingReceipt[];
  nextPeriodLabel: string;
  rates: ContributionRate[];
  today: string;
}) {
  const { t, locale, intl } = useI18n();
  const [ticked, setTicked] = useState(() => new Set(own.map((r) => r.paymentId)));
  const [revenueEdit, setRevenueEdit] = useState<string | null>(null);
  const [contributionsEdit, setContributionsEdit] = useState<string | null>(null);

  const receipts = [...own, ...next].filter((r) => ticked.has(r.paymentId));
  const computedRevenue = dec(sum(receipts.map((r) => r.amountEur))).round(0, 1).toFixed(0);
  const revenue = revenueEdit ?? computedRevenue;
  const computedContributions = /^\d+$/.test(revenue) ? estimateContributions(revenue, rates).total : "";
  const contributions = contributionsEdit ?? computedContributions;

  const toggle = (id: string, on: boolean) => {
    setTicked((current) => {
      const updated = new Set(current);
      if (on) updated.add(id);
      else updated.delete(id);
      return updated;
    });
    // A new set of receipts gives new figures, unless the person typed their own.
    setRevenueEdit(null);
    setContributionsEdit(null);
  };

  const row = (r: FilingReceipt) => (
    <li key={r.paymentId}>
      <label className="flex cursor-pointer items-baseline gap-3 rounded-md px-1.5 py-1 -mx-1.5 hover:bg-muted/60">
        <Checkbox
          name="payment"
          value={r.paymentId}
          checked={ticked.has(r.paymentId)}
          onCheckedChange={(v) => toggle(r.paymentId, v === true)}
          aria-label={`${r.invoiceNumber}, ${formatDayMonth(r.receivedOn, locale)}, ${formatMoney(r.amountEur, "EUR", intl)}`}
          className="translate-y-0.5"
        />
        <span className="min-w-0 flex-1 truncate text-soft-foreground">
          <span className="num text-muted-foreground">{formatDayMonth(r.receivedOn, locale)}</span> <span className="num">{r.invoiceNumber}</span>{" "}
          <span className="text-muted-foreground">· {r.clientName}</span>
        </span>
        <span className="num shrink-0">{formatMoney(r.amountEur, "EUR", intl)}</span>
      </label>
    </li>
  );

  return (
    <ActionForm action={action} success={t("revenue-recorded")} className="flex flex-col gap-4">
      {own.length > 0 && <ul className="flex flex-col text-control">{own.map(row)}</ul>}
      {next.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-meta text-muted-foreground">{t("revenue-filing-next", { period: nextPeriodLabel })}</p>
          <ul className="flex flex-col text-control">{next.map(row)}</ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 @md:grid-cols-3">
        <FormField label={t("revenue-filing-revenue")} htmlFor="revenueEur" hint={t("revenue-filing-revenue.hint")}>
          <InputGroup>
            <InputGroupInput id="revenueEur" name="revenueEur" value={revenue} onChange={(e) => setRevenueEdit(e.target.value)} inputMode="numeric" className="num text-right" required />
            <InputGroupAddon align="inline-end">
              <InputGroupText>€</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        </FormField>
        <FormField label={t("revenue-filing-contributions")} htmlFor="contributionsEur" hint={t("revenue-filing-contributions.hint")}>
          <InputGroup>
            <InputGroupInput id="contributionsEur" name="contributionsEur" value={contributions} onChange={(e) => setContributionsEdit(e.target.value)} inputMode="decimal" className="num text-right" />
            <InputGroupAddon align="inline-end">
              <InputGroupText>€</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        </FormField>
        <TextField name="filedAt" type="date" label={t("revenue-declared-on-field")} defaultValue={today} />
      </div>
      <div>
        <SubmitButton>{t("revenue-mark")}</SubmitButton>
      </div>
    </ActionForm>
  );
}
