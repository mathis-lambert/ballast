import { sql } from "drizzle-orm";
import { DEFAULT_CONTRIBUTION_RATES } from "@/core/compliance/urssaf";
import { DEFAULT_MENTIONS } from "@/core/tax/regimes";
import type { Db } from "../../db/client";
import { documentSeries, preferences } from "../../db/schema";

export const DEFAULT_EMAIL_SUBJECT = "{{documentType}} {{number}} – {{period}}";
export const DEFAULT_EMAIL_BODY = `Hi,

Please find attached my invoice for the consultancy services provided during {{period}}.

Payment can be made via bank transfer using the bank details provided on the invoice.

Many thanks,

{{senderName}}`;

/** Idempotent: creates singleton rows and default numbering series on first start. */
export async function ensureDefaults(db: Db): Promise<void> {
  await db
    .insert(preferences)
    .values({
      id: 1,
      legalMentions: DEFAULT_MENTIONS,
      contributionRates: DEFAULT_CONTRIBUTION_RATES,
      emailSubjectTemplate: DEFAULT_EMAIL_SUBJECT,
      emailBodyTemplate: DEFAULT_EMAIL_BODY,
    })
    .onConflictDoNothing();
  await db
    .insert(documentSeries)
    .values([
      { kind: "invoice", template: "INV-{YYYY}-{SEQ:3}", resetPolicy: "yearly" },
      { kind: "credit_note", template: "CN-{YYYY}-{SEQ:3}", resetPolicy: "yearly" },
    ])
    .onConflictDoNothing({ target: documentSeries.kind });
  // Mentions added in later versions are appended without touching user edits.
  const [row] = await db.select({ mentions: preferences.legalMentions }).from(preferences).where(sql`id = 1`);
  if (row) {
    const known = new Set(row.mentions.map((m) => m.id));
    const missing = DEFAULT_MENTIONS.filter((m) => !known.has(m.id));
    if (missing.length > 0) {
      await db
        .update(preferences)
        .set({ legalMentions: [...row.mentions, ...missing] })
        .where(sql`id = 1`);
    }
  }
}
