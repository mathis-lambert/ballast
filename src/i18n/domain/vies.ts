/** VIES check wording, shared by the client page and compliance. */
import type { Translate } from "../translate";

export type ViesStatus = "valid" | "invalid" | "unavailable" | "error";

/** Valid is good, refused is bad, anything we couldn't settle is a warning. */
export const VIES_TONE = { valid: "ok", invalid: "bad", unavailable: "warn", error: "warn" } as const satisfies Record<ViesStatus, string>;

/** The last check's result, or "Never checked" without one. */
export function viesStatusLabel(t: Translate, status: ViesStatus | null): string {
  const labels: Record<ViesStatus, string> = {
    valid: t("vies-status-valid"),
    invalid: t("vies-status-invalid"),
    unavailable: t("vies-status-unavailable"),
    error: t("vies-status-error"),
  };
  return status ? labels[status] : t("vies-status-never");
}
