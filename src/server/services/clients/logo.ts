/**
 * A client's logo: one the user uploads, else the icon of the client's website, else none (the
 * initials show). An upload wins until it is removed; the website's icon follows the website.
 */
import "server-only";
import { eq } from "drizzle-orm";
import type { DbOrTx } from "../../db/client";
import { clients } from "../../db/schema";
import { imageType, saveFile } from "../../storage";
import { audit, type Actor } from "../workspace/audit";
import { getClient } from "./clients";
import { fetchSiteIcon } from "./site-icon";

async function setLogo(db: DbOrTx, id: string, logo: { fileId: string; source: "upload" | "website" } | null) {
  await db
    .update(clients)
    .set({ logoFileId: logo?.fileId ?? null, logoSource: logo?.source ?? null })
    .where(eq(clients.id, id));
}

export async function uploadClientLogo(db: DbOrTx, actor: Actor, id: string, file: { name: string; data: Uint8Array }): Promise<void> {
  await getClient(db, id);
  const stored = await saveFile(db, { kind: "client_logo", filename: file.name, data: file.data, contentType: imageType(file.data, "client_logo") });
  await setLogo(db, id, { fileId: stored.id, source: "upload" });
  await audit(db, actor, "set_logo", "client", id);
}

/** Removes an uploaded logo; the website's icon, if any, takes its place. */
export async function removeClientLogo(db: DbOrTx, actor: Actor, id: string): Promise<void> {
  await setLogo(db, id, null);
  await audit(db, actor, "remove_logo", "client", id);
  await logoFromWebsite(db, id);
}

/**
 * Looks the logo up on the client's website, unless one was uploaded. A site without a usable icon
 * leaves no logo. Never throws: the initials are a fine fallback.
 */
export async function logoFromWebsite(db: DbOrTx, id: string): Promise<void> {
  const client = await getClient(db, id).catch(() => null);
  if (!client || client.logoSource === "upload") return;
  const icon = client.website ? await fetchSiteIcon(client.website).catch(() => null) : null;
  if (!icon) {
    if (client.logoFileId) await setLogo(db, id, null);
    return;
  }
  const stored = await saveFile(db, { kind: "client_logo", filename: icon.filename, data: icon.data, contentType: icon.contentType });
  await setLogo(db, id, { fileId: stored.id, source: "website" });
}
