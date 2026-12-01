"use client";

import type { InvoiceStatus } from "@/core/invoice/status";
import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/i18n/domain/invoice";
import { useI18n } from "@/i18n/client";

const TONES = {
  draft: "secondary",
  issued: "brand",
  sent: "info",
  partially_paid: "warn",
  paid: "ok",
  overdue: "bad",
  credited: "secondary",
} as const;

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant={TONES[status]} dot={status !== "draft"}>
      {statusLabel(t, status)}
    </Badge>
  );
}
