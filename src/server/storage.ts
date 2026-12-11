/**
 * File storage. The interface allows swapping the local disk for S3-compatible storage later;
 * the local implementation writes content-addressed files under DATA_DIR/files.
 */
import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { DbOrTx } from "./db/client";
import { files } from "./db/schema";
import { env } from "./env";
import { NotFoundError, UserError } from "./errors";

export interface BlobStore {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export class LocalBlobStore implements BlobStore {
  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    if (!/^[a-z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("Invalid storage key");
    return path.join(this.root, key);
  }

  async put(key: string, data: Uint8Array): Promise<void> {
    const target = this.resolve(key);
    await mkdir(path.dirname(target), { recursive: true });
    // Write then rename: a crash never leaves a half-written file under the final name.
    const tmp = `${target}.${randomUUID()}.tmp`;
    await writeFile(tmp, data, { mode: 0o640 });
    await rename(tmp, target);
  }

  async get(key: string): Promise<Uint8Array> {
    return readFile(this.resolve(key));
  }
}

let store: BlobStore | undefined;
export function blobStore(): BlobStore {
  store ??= new LocalBlobStore(path.join(env().DATA_DIR, "files"));
  return store;
}

export type StoredFile = typeof files.$inferSelect;
export type FileKind = StoredFile["kind"];

export const ALLOWED_UPLOADS: Record<string, string[]> = {
  logo: ["image/png", "image/jpeg", "image/svg+xml", "image/webp"],
  /** Site icons come as .ico and .gif too. */
  client_logo: ["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/x-icon", "image/gif"],
  receipt: ["application/pdf", "image/png", "image/jpeg"],
  original_pdf: ["application/pdf"],
  attachment: ["application/pdf", "image/png", "image/jpeg"],
};

/** Checks magic bytes so a renamed file can't pass as a PDF or image. */
export function sniffContentType(data: Uint8Array): string | null {
  const head = Buffer.from(data.subarray(0, 12));
  if (head.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (head[0] === 0x89 && head.subarray(1, 4).toString("latin1") === "PNG") return "image/png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if (head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (head.subarray(0, 4).toString("latin1") === "GIF8") return "image/gif";
  if (head[0] === 0 && head[1] === 0 && head[2] === 1 && head[3] === 0) return "image/x-icon";
  const text = Buffer.from(data.subarray(0, 512)).toString("utf8").trimStart();
  if (text.startsWith("<svg") || (text.startsWith("<?xml") && text.includes("<svg"))) return "image/svg+xml";
  return null;
}

export async function saveFile(
  db: DbOrTx,
  input: { kind: FileKind; filename: string; data: Uint8Array; contentType?: string },
): Promise<StoredFile> {
  const sha256 = createHash("sha256").update(input.data).digest("hex");
  const contentType = input.contentType ?? sniffContentType(input.data) ?? "application/octet-stream";
  const id = randomUUID();
  const key = `${input.kind}/${sha256.slice(0, 2)}/${id}`;
  await blobStore().put(key, input.data);
  const [row] = await db
    .insert(files)
    .values({
      id,
      kind: input.kind,
      storageKey: key,
      filename: input.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file",
      contentType,
      size: input.data.byteLength,
      sha256,
    })
    .returning();
  return row!;
}

/** File metadata only (no blob read): for pages that show a hash or type. */
export async function getFileMeta(db: DbOrTx, id: string): Promise<StoredFile | null> {
  const [file] = await db.select().from(files).where(eq(files.id, id));
  return file ?? null;
}

export async function readFileById(db: DbOrTx, id: string): Promise<{ file: StoredFile; data: Uint8Array }> {
  const [file] = await db.select().from(files).where(eq(files.id, id));
  if (!file) throw new NotFoundError("errors-file-not-found");
  const data = await blobStore().get(file.storageKey);
  const actual = createHash("sha256").update(data).digest("hex");
  if (actual !== file.sha256) throw new Error(`Integrity check failed for file ${id}`);
  return { file, data };
}

/**
 * The type of an image to store as a logo, from its bytes, or a UserError: not an allowed image, or
 * an SVG carrying script.
 */
export function imageType(data: Uint8Array, kind: "logo" | "client_logo"): string {
  const type = sniffContentType(data);
  if (!type || !ALLOWED_UPLOADS[kind]!.includes(type)) throw new UserError("settings-error-logo-type");
  if (type === "image/svg+xml" && /<script|on\w+=|javascript:/i.test(Buffer.from(data).toString("utf8"))) throw new UserError("settings-error-logo-script");
  return type;
}
