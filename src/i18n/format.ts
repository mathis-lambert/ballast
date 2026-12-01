/**
 * Wording and formats that need a little logic around Fluent (Fluent selects plurals, it doesn't do
 * arithmetic or Intl lookups). Pure: pass the `t` and `intl` from getI18n() or useI18n().
 */
import { COUNTRY_NAMES } from "@/core/countries";
import { dec, formatMoney } from "@/core/money";
import type { Translate } from "./translate";

/** A deadline in words from the number of days left (deadline − today): "Due today", "Due in 3 days", "2 days late". */
export function dueLabel(t: Translate, daysLeft: number): string {
  if (daysLeft === 0) return t("due-today");
  return daysLeft > 0 ? t("due-in", { days: daysLeft }) : t("due-late", { days: -daysLeft });
}

/** Amounts per currency in the interface's number format ("1 200,00 EUR + 300,00 USD"); zero ones are left out, "" when all are. */
export function amountsLabel(byCurrency: Record<string, string>, intl: string): string {
  return Object.entries(byCurrency)
    .filter(([, v]) => !dec(v).eq("0"))
    .map(([c, v]) => formatMoney(v, c, intl))
    .join(" + ");
}

const regionNames = new Map<string, Intl.DisplayNames>();
const countryLists = new Map<string, { value: string; label: string }[]>();

/** A country's name in the interface language, from its ISO code. */
export function countryLabel(code: string, intl: string): string {
  let names = regionNames.get(intl);
  if (!names) regionNames.set(intl, (names = new Intl.DisplayNames(intl, { type: "region" })));
  return names.of(code.toUpperCase()) ?? code;
}

/** Every country we know, named and sorted for the interface language (built once per language). */
export function countryOptions(intl: string): { value: string; label: string }[] {
  let list = countryLists.get(intl);
  if (!list) {
    const collator = new Intl.Collator(intl);
    list = Object.keys(COUNTRY_NAMES)
      .map((value) => ({ value, label: countryLabel(value, intl) }))
      .sort((a, b) => collator.compare(a.label, b.label));
    countryLists.set(intl, list);
  }
  return list;
}
