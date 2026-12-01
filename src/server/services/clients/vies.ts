/**
 * EU VAT number validation through the European Commission's VIES REST service.
 *
 * VIES answers HTTP 200 even for invalid numbers: the outcome is in `userError`.
 * "VALID"/"INVALID" are answers; everything else (member state down, timeouts, throttling) means
 * "unknown, retry later" and must never be shown as an invalid number.
 */
import { desc, eq } from "drizzle-orm";
import { splitVatNumber, viesCountryCode } from "@/core/countries";
import type { DbOrTx } from "../../db/client";
import { vatChecks } from "../../db/schema";
import { audit, type Actor } from "../workspace/audit";

const VIES_URL = "https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number";

export type VatCheckStatus = "valid" | "invalid" | "unavailable" | "error";

export interface VatCheckResult {
  status: VatCheckStatus;
  name: string | null;
  address: string | null;
  requestIdentifier: string | null;
  message: string | null;
}

const UNAVAILABLE = new Set([
  "MS_UNAVAILABLE",
  "SERVICE_UNAVAILABLE",
  "TIMEOUT",
  "MS_MAX_CONCURRENT_REQ",
  "GLOBAL_MAX_CONCURRENT_REQ",
  "SERVER_BUSY",
]);

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v === "" || v === "---" ? null : v;
}

export async function queryVies(vatNumber: string, requester?: string | null): Promise<VatCheckResult> {
  const parts = splitVatNumber(vatNumber);
  if (!parts) {
    return { status: "invalid", name: null, address: null, requestIdentifier: null, message: "Malformed VAT number" };
  }
  const requesterParts = requester ? splitVatNumber(requester) : null;
  const body: Record<string, string> = { countryCode: viesCountryCode(parts.country), vatNumber: parts.number };
  if (requesterParts) {
    // Supplying our own VAT number makes VIES return a consultation number (proof of the check).
    body.requesterMemberStateCode = viesCountryCode(requesterParts.country);
    body.requesterNumber = requesterParts.number;
  }

  let response: Response;
  try {
    response = await fetch(VIES_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    return { status: "unavailable", name: null, address: null, requestIdentifier: null, message: `VIES unreachable: ${(error as Error).name}` };
  }

  const json = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const code =
    (json?.userError as string | undefined) ??
    ((json?.errorWrappers as { error?: string }[] | undefined)?.[0]?.error as string | undefined);

  if (json && (json.valid === true || json.isValid === true)) {
    return {
      status: "valid",
      name: clean(json.name),
      address: clean(json.address),
      requestIdentifier: clean(json.requestIdentifier),
      message: null,
    };
  }
  if (code && UNAVAILABLE.has(code)) {
    return { status: "unavailable", name: null, address: null, requestIdentifier: null, message: code };
  }
  if (code === "INVALID_REQUESTER_INFO" && requesterParts) {
    // Our own number isn't (yet) recognised by VIES: retry without requester, no consultation number.
    return queryVies(vatNumber, null);
  }
  if (json && (json.valid === false || json.isValid === false || code === "INVALID" || code === "INVALID_INPUT")) {
    return { status: "invalid", name: null, address: null, requestIdentifier: null, message: code ?? "INVALID" };
  }
  return {
    status: response.ok ? "error" : "unavailable",
    name: null,
    address: null,
    requestIdentifier: null,
    message: code ?? `HTTP ${response.status}`,
  };
}

export async function checkVatNumber(
  db: DbOrTx,
  actor: Actor,
  input: { vatNumber: string; clientId?: string | null; requester?: string | null },
) {
  const result = await queryVies(input.vatNumber, input.requester);
  const [row] = await db
    .insert(vatChecks)
    .values({
      clientId: input.clientId ?? null,
      vatNumber: input.vatNumber.replace(/\s/g, "").toUpperCase(),
      status: result.status,
      name: result.name,
      address: result.address,
      requestIdentifier: result.requestIdentifier,
      message: result.message,
    })
    .returning();
  await audit(db, actor, "vies_check", "vat_check", row!.id, { status: result.status });
  return row!;
}

export async function recentVatChecks(db: DbOrTx, limit = 20) {
  return db.select().from(vatChecks).orderBy(desc(vatChecks.checkedAt)).limit(limit);
}

export async function vatChecksFor(db: DbOrTx, vatNumber: string) {
  return db.select().from(vatChecks).where(eq(vatChecks.vatNumber, vatNumber)).orderBy(desc(vatChecks.checkedAt));
}
