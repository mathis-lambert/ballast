/** Declaration periods (URSSAF, DES), for every area that shows them. */
import { monthLabel } from "@/core/dates";
import type { Locale } from "../config";
import type { Translate } from "../translate";

/** A declaration period: a month ("November 2026" / "novembre 2026") or a quarter ("Q4 2026" / "T4 2026"). */
export function declarationPeriodLabel(t: Translate, period: string, locale: Locale): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  return quarter ? t("period-quarter", { quarter: quarter[2]!, year: quarter[1]! }) : monthLabel(period, locale);
}
