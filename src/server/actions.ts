import "server-only";
import { log } from "@/server/log";
import { getI18n } from "@/i18n/server";
import { UserError } from "./errors";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string; fields?: Record<string, string> };

/**
 * Wraps a server action body: validation and business errors become form errors in the interface
 * language, anything unexpected is logged without payload (no personal or banking data in logs) and hidden.
 */
export async function attempt<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data } as ActionResult<T>;
  } catch (error) {
    // Let Next.js redirects/notFound propagate.
    if (error && typeof error === "object" && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_")) {
      throw error;
    }
    const { t } = await getI18n();
    const known = UserError.from(error);
    if (known) return { ok: false, ...known.localize(t) };
    // Drizzle error messages embed query parameters (names, IBANs…): log only the type and code.
    const e = error as { name?: string; code?: string; cause?: { code?: string; name?: string } };
    log.error("action failed:", e?.name, e?.code ?? e?.cause?.code ?? "", e?.cause?.name ?? "");
    if (process.env.NODE_ENV !== "production") console.error(error);
    return { ok: false, error: t("errors-unexpected") };
  }
}
