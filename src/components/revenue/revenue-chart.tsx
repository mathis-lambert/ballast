"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney, formatQuantity, sum } from "@/core/money";
import { monthLabel, monthName } from "@/core/dates";
import { useI18n } from "@/i18n/client";

export interface ChartMonth {
  month: string; // YYYY-MM
  invoiced: string; // EUR
  received: string; // EUR
  hours?: string;
  fees?: string; // EUR
}

// Colours: the --chart-1 / --chart-2 tokens (a validated blue / orange pair, see globals.css).
const SERIES = [
  { key: "invoiced", label: "revenue-chart-invoiced", fill: "fill-chart-1", bg: "bg-chart-1" },
  { key: "received", label: "revenue-chart-received", fill: "fill-chart-2", bg: "bg-chart-2" },
] as const;

const H = 220;
const PAD = { top: 12, right: 8, bottom: 26, left: 52 };
const GAP = 2;

function niceMax(v: number): number {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}

/** Monthly invoiced vs received, in EUR. Grouped bars on one axis, hover per month, table view. */
export function RevenueChart({ months }: { months: ChartMonth[] }) {
  // The plot keeps a fixed height and takes the container's width, so it reads the same in a side column and full width.
  const { t, locale, intl } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  // Display-only geometry: amounts are converted to numbers for pixel positions, never for sums.
  const values = months.map((m) => ({ invoiced: Number(m.invoiced), received: Number(m.received) }));
  const max = niceMax(Math.max(...values.flatMap((v) => [v.invoiced, v.received])));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const step = plotW / months.length;
  const BAR = Math.min(11, Math.max(4, (step - 6) / 2));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const extra = months.some((m) => m.hours !== undefined);
  const short = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString(intl, { maximumFractionDigits: 2 })}k` : String(v));

  return (
    <div ref={box}>
      <div className="mb-3 flex items-start justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-small text-soft-foreground" aria-label={t("revenue-chart-legend")}>
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className={cn("size-2.5 rounded-sm", s.bg)} />
              {t(s.label)}
            </span>
          ))}
          <span className="whitespace-nowrap text-muted-foreground">{t("revenue-chart-unit")}</span>
        </div>
        <Button variant="ghost" size="xs" onClick={() => setTable((t) => !t)} className="shrink-0 font-normal text-muted-foreground">
          {table ? t("revenue-chart-show-chart") : t("revenue-chart-show-table")}
        </Button>
      </div>

      {table ? (
        <Table density="compact" inset="none">
          <TableHeader>
            <TableRow>
              <TableHead>{t("revenue-chart-month")}</TableHead>
              <TableHead className="text-right">{t("revenue-chart-invoiced")}</TableHead>
              <TableHead className="text-right">{t("revenue-chart-received")}</TableHead>
              {extra && <TableHead className="hidden text-right @xl:table-cell">{t("revenue-chart-hours")}</TableHead>}
              {extra && <TableHead className="hidden text-right @xl:table-cell">{t("revenue-chart-fees")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr:last-child]:border-b">
            {months.map((m) => (
              <TableRow key={m.month}>
                <TableCell>{monthLabel(m.month, locale)}</TableCell>
                <TableCell className="num text-right">{formatMoney(m.invoiced, "EUR", intl)}</TableCell>
                <TableCell className="num text-right">{formatMoney(m.received, "EUR", intl)}</TableCell>
                {extra && <TableCell className="num hidden text-right text-soft-foreground @xl:table-cell">{m.hours && m.hours !== "0.00" ? formatQuantity(m.hours, 2, intl) : "—"}</TableCell>}
                {extra && <TableCell className="num hidden text-right text-muted-foreground @xl:table-cell">{m.fees && m.fees !== "0.00" ? formatMoney(m.fees, "EUR", intl) : "—"}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>{t("revenue-chart-total")}</TableCell>
              <TableCell className="num text-right">{formatMoney(sum(months.map((m) => m.invoiced)), "EUR", intl)}</TableCell>
              <TableCell className="num text-right">{formatMoney(sum(months.map((m) => m.received)), "EUR", intl)}</TableCell>
              {extra && <TableCell className="num hidden text-right @xl:table-cell">{formatQuantity(sum(months.map((m) => m.hours ?? "0")), 2, intl)}</TableCell>}
              {extra && <TableCell className="num hidden text-right text-muted-foreground @xl:table-cell">{formatMoney(sum(months.map((m) => m.fees ?? "0")), "EUR", intl)}</TableCell>}
            </TableRow>
          </TableFooter>
        </Table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t("revenue-chart-description")} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
                <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--faint)" className="num">
                  {short(t)}
                </text>
              </g>
            ))}
            {months.map((m, i) => {
              const cx = PAD.left + step * i + step / 2;
              const v = values[i]!;
              return (
                <g key={m.month}>
                  {hover === i && <rect x={cx - step / 2 + 2} y={PAD.top} width={step - 4} height={plotH} rx={4} fill="var(--muted)" />}
                  {SERIES.map((s, j) => {
                    const val = v[s.key];
                    const top = y(val);
                    const h = Math.max(0, PAD.top + plotH - top);
                    const x = cx - BAR - GAP / 2 + j * (BAR + GAP);
                    return h > 0 ? (
                      <path
                        key={s.key}
                        d={`M${x},${PAD.top + plotH} V${top + Math.min(4, h)} q0,-${Math.min(4, h)} ${Math.min(4, BAR / 2)},-${Math.min(4, h)} H${x + BAR - Math.min(4, BAR / 2)} q${Math.min(4, BAR / 2)},0 ${Math.min(4, BAR / 2)},${Math.min(4, h)} V${PAD.top + plotH} Z`}
                        className={s.fill}
                      />
                    ) : null;
                  })}
                  <text x={cx} y={H - 8} textAnchor="middle" fontSize={11} fill={hover === i ? "var(--foreground)" : "var(--faint)"}>
                    {monthName(m.month, locale, step < 30 ? "narrow" : "short")}
                  </text>
                  <rect x={cx - step / 2} y={0} width={step} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-lg bg-card px-3 py-2 text-small shadow-pop"
              style={{ left: `${((PAD.left + step * hover + step / 2) / W) * 100}%` }}
            >
              <p className="mb-1 font-medium">{monthLabel(months[hover]!.month, locale)}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className={cn("size-2 rounded-xs", s.bg)} />
                    {t(s.label)}
                  </span>
                  <span className="num">{formatMoney(months[hover]![s.key], "EUR", intl)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
