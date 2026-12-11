import { meterTone, textTone } from "@/components/app/layout/styles";
import { formatQuantity } from "@/core/money";
import { cn } from "@/lib/utils";

const FILL = { ok: meterTone.ink, warn: meterTone.warn, over: meterTone.bad } as const;
const NOTE = { ok: textTone.muted, warn: textTone.warn, over: textTone.bad } as const;

/** How much of a contract volume the current period has used: a bar, and the hours left or over in `note`. */
export function BudgetMeter({
  label,
  period,
  usedHours,
  volumeHours,
  percent,
  state,
  intl,
  note,
}: {
  label: string;
  period: string;
  usedHours: string;
  volumeHours: string;
  percent: string;
  state: "ok" | "warn" | "over";
  intl: string;
  note: string;
}) {
  const width = Math.min(100, Math.max(0, Number(percent)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-small font-medium text-foreground">{label}</span>
        <span className="num shrink-0 text-small">
          <span className="font-medium text-foreground">{formatQuantity(usedHours, 2, intl)}</span>
          <span className="text-muted-foreground"> / {formatQuantity(volumeHours, 0, intl)} h</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-label={label}>
        <div className={cn("h-full rounded-full", FILL[state])} style={{ width: `${width}%` }} />
      </div>
      <div className="flex justify-between gap-3 text-caption text-muted-foreground">
        <span>{period}</span>
        <span className={cn("num", NOTE[state])}>{note}</span>
      </div>
    </div>
  );
}
