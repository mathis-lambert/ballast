"use client";

import { BadgeCheck, RefreshCw } from "lucide-react";
import { checkVatAction } from "../actions";
import { Hint } from "@/components/app/data/hint";
import { textTone } from "@/components/app/layout/styles";
import { ActionButton } from "@/components/form/action-form";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { VIES_TONE, viesStatusLabel, type ViesStatus } from "@/i18n/domain/vies";

/** The VAT number as a property: its last VIES answer in colour, the details on hover, a check on the right. */
export function VatCheck({
  clientId,
  vatNumber,
  last,
}: {
  clientId: string;
  vatNumber: string;
  last: { status: ViesStatus; /** The check's date, already formatted (business time zone). */
    checkedOn: string; name: string | null; requestIdentifier: string | null; message: string | null } | null;
}) {
  const { t } = useI18n();
  const status = viesStatusLabel(t, last?.status ?? null);
  const details = last
    ? [t("clients-vies-checked", { date: last.checkedOn }), last.name, last.requestIdentifier && `${t("clients-vies-ref")} ${last.requestIdentifier}`, last.status !== "valid" && last.message]
        .filter(Boolean)
        .join(" · ")
    : undefined;
  return (
    <div className="flex min-h-8 items-center gap-2.5 text-control">
      <Hint hint={t("clients-vat-number")} side="left" focusable={false} className="flex">
        <BadgeCheck className="size-4 text-faint" aria-hidden />
      </Hint>
      <span className="sr-only">{t("clients-vat-number")}</span>
      <Hint hint={details} className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="num truncate">{vatNumber}</span>
        <span className={cn("shrink-0 text-small", textTone[last ? VIES_TONE[last.status] : "warn"])}>{status}</span>
      </Hint>
      <Hint hint={last ? t("clients-vies-check-again") : t("clients-vies-check")} focusable={false}>
        <ActionButton
          action={() => checkVatAction(clientId, vatNumber)}
          variant="ghost"
          size="icon-sm"
          className="size-6 text-faint"
          label={last ? t("clients-vies-check-again") : t("clients-vies-check")}
          success={t("clients-vies-recorded")}
        >
          <RefreshCw />
        </ActionButton>
      </Hint>
    </div>
  );
}
