import type { ReactNode } from "react";
import { Expandable } from "@/components/app/data/expandable";
import { boxClass } from "@/components/app/layout/styles";
import { monthLabel } from "@/core/dates";
import { groupBy } from "@/core/group";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/utils";

/**
 * A long list split by month, latest first: each month a heading (count and total) over a box of
 * rows, six months at a time. `month` gives an item's YYYY-MM.
 */
export async function MonthGroups<T>({ items, month, total, children }: { items: T[]; month: (item: T) => string; total: (rows: T[]) => ReactNode; children: (row: T, month: string) => ReactNode }) {
  const { t, locale } = await getI18n();
  const groups = [...groupBy(items, month)].sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <Expandable plain initial={6} className="@container" listClassName="flex flex-col gap-6" noun={[t("noun-month-one"), t("noun-month-other")]}>
      {groups.map(([m, rows]) => (
        <section key={m}>
          <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
            <h3 className="text-small font-medium text-soft-foreground">
              {monthLabel(m, locale)} <span className="font-normal text-faint">· {rows.length}</span>
            </h3>
            <span className="num text-meta text-muted-foreground">{total(rows)}</span>
          </div>
          <ul className={cn(boxClass, "divide-y")}>{rows.map((row) => children(row, m))}</ul>
        </section>
      ))}
    </Expandable>
  );
}
