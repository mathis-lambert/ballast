/** Invoice wording shared across areas (lists, editor, clients, palette, assistant blocks). */
import type { InvoiceStatus } from "@/core/invoice/status";
import type { TaxRegime } from "@/core/tax/regimes";
import type { Translate } from "../translate";

export function statusLabel(t: Translate, status: InvoiceStatus): string {
  const labels: Record<InvoiceStatus, string> = {
    draft: t("invoice-status-draft"),
    issued: t("invoice-status-issued"),
    sent: t("invoice-status-sent"),
    partially_paid: t("invoice-status-partially_paid"),
    paid: t("invoice-status-paid"),
    overdue: t("invoice-status-overdue"),
    credited: t("invoice-status-credited"),
  };
  return labels[status];
}

/** A VAT regime in full: "France — VAT franchise (art. 293 B CGI)". */
export function taxRegimeLabel(t: Translate, regime: TaxRegime): string {
  const labels: Record<TaxRegime, string> = {
    fr_franchise: t("regime-fr_franchise"),
    fr_vat: t("regime-fr_vat"),
    eu_reverse_charge: t("regime-eu_reverse_charge"),
    non_eu_export: t("regime-non_eu_export"),
  };
  return labels[regime];
}

/** A VAT regime for a list row: "EU · reverse charge". */
export function taxRegimeShort(t: Translate, regime: TaxRegime): string {
  const labels: Record<TaxRegime, string> = {
    fr_franchise: t("regime-short-fr_franchise"),
    fr_vat: t("regime-short-fr_vat"),
    eu_reverse_charge: t("regime-short-eu_reverse_charge"),
    non_eu_export: t("regime-short-non_eu_export"),
  };
  return labels[regime];
}

/** Short unit after a quantity: "12 h", "3 d" / "3 j"; nothing for plain quantities. */
export function unitShortLabel(t: Translate, unit: string): string {
  return unit === "hour" ? t("unit-short-hour") : unit === "day" ? t("unit-short-day") : "";
}

export function paymentMethodLabel(t: Translate, method: string): string {
  return method === "bank_transfer" ? t("payment-method-bank_transfer") : method === "card" ? t("payment-method-card") : t("payment-method-other");
}

/** The languages an invoice can be written in, named in the interface language. */
export function languageLabel(t: Translate, language: "en" | "fr"): string {
  return language === "en" ? t("language-en") : t("language-fr");
}

export function languageOptions(t: Translate): { value: "en" | "fr"; label: string }[] {
  return [
    { value: "en", label: languageLabel(t, "en") },
    { value: "fr", label: languageLabel(t, "fr") },
  ];
}
