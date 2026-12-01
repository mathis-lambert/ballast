"use client";

import { checkVatAction } from "../actions";
import { CopyValue } from "@/components/app/actions/copy";
import { ActionButton } from "@/components/form/action-form";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/client";
import { VIES_TONE, viesStatusLabel, type ViesStatus } from "@/i18n/domain/vies";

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
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <CopyValue value={vatNumber} label={t("clients-vat-number")} className="text-control font-medium" />
        {last ? (
          <Badge variant={VIES_TONE[last.status]} dot>
            {viesStatusLabel(t, last.status)}
          </Badge>
        ) : (
          <Badge variant="warn">{viesStatusLabel(t, null)}</Badge>
        )}
      </div>
      {last && (
        <p className="text-meta leading-relaxed text-muted-foreground">
          {t("clients-vies-checked", { date: last.checkedOn })}
          {last.name && ` · ${last.name}`}
          {last.requestIdentifier && (
            <>
              {" "}· {t("clients-vies-ref")} <CopyValue value={last.requestIdentifier} label={t("clients-vies-ref-copy")} />
            </>
          )}
          {last.status !== "valid" && last.message && ` · ${last.message}`}
        </p>
      )}
      <div>
        <ActionButton action={() => checkVatAction(clientId, vatNumber)} size="sm" success={t("clients-vies-recorded")}>
          {last ? t("clients-vies-check-again") : t("clients-vies-check")}
        </ActionButton>
      </div>
    </div>
  );
}
