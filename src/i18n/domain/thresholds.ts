/**
 * Threshold, tax regime and activity wording, for every area that shows them (revenue, compliance,
 * overview, assistant). The core keeps English sentences for the assistant; the interface uses these.
 */
import type { ActivityKind, TaxStatus, ThresholdId, ThresholdNote } from "@/core/compliance/thresholds";
import { DEFAULT_CONTRIBUTION_RATES } from "@/core/compliance/urssaf";
import { formatMoneyCompact } from "@/core/money";
import type { Translate } from "../translate";

export function thresholdLabel(t: Translate, id: ThresholdId): string {
  const labels: Record<ThresholdId, string> = {
    micro_ceiling: t("threshold-micro_ceiling"),
    vat_franchise: t("threshold-vat_franchise"),
    simplified_ceiling: t("threshold-simplified_ceiling"),
    retirement_quarters: t("threshold-retirement_quarters"),
    dedicated_account: t("threshold-dedicated_account"),
    cfe_exemption: t("threshold-cfe_exemption"),
    versement_liberatoire: t("threshold-versement_liberatoire"),
  };
  return labels[id];
}

/** A reading's sentence, its amounts (`…Eur` variables) formatted for `intl` ("en-GB", "fr-FR"). */
export function thresholdNote(t: Translate, note: ThresholdNote, intl: string): string {
  const args = Object.fromEntries(Object.entries(note.args ?? {}).map(([k, v]) => [k, k.endsWith("Eur") ? formatMoneyCompact(String(v), "EUR", intl) : v]));
  return t(note.id, args);
}

export function taxStatusLabel(t: Translate, status: TaxStatus): string {
  return status === "micro" ? t("tax-status-micro") : t("tax-status-real");
}

export function activityKindLabel(t: Translate, kind: ActivityKind): string {
  const labels: Record<ActivityKind, string> = {
    services_bnc: t("activity-kind-services_bnc"),
    services_bic: t("activity-kind-services_bic"),
    sales: t("activity-kind-sales"),
  };
  return labels[kind];
}

/** A contribution rate's name: a default one in the interface language, one the person renamed as they wrote it. */
export function contributionLabel(t: Translate, rate: { id: string; label: string }): string {
  const labels: Record<string, string> = { social: t("contribution-social"), cfp: t("contribution-cfp"), vl: t("contribution-vl") };
  const untouched = DEFAULT_CONTRIBUTION_RATES.some((r) => r.id === rate.id && r.label === rate.label);
  return untouched ? (labels[rate.id] ?? rate.label) : rate.label;
}
