import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { getBusinessProfile } from "@/server/services/workspace/settings";
import { readFileById } from "@/server/storage";

/** Authenticated file download. "logo" resolves to the current logo. */
export async function GET(_request: Request, { params }: RouteContext<"/files/[id]">) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  let fileId: string | null = id;
  if (id === "logo") fileId = (await getBusinessProfile(db()))?.logoFileId ?? null;
  if (!fileId || !z.uuid().safeParse(fileId).success) return new Response("Not found", { status: 404 });
  try {
    const { file, data } = await readFileById(db(), fileId);
    const inline = file.contentType.startsWith("image/") || file.contentType === "application/pdf";
    return new Response(Buffer.from(data), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Length": String(data.byteLength),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${file.filename.replace(/"/g, "")}"`,
        // A file never changes under its id; logos show on every list, so the browser keeps them.
        "Cache-Control": file.kind === "client_logo" ? "private, max-age=86400, immutable" : "private, no-store",
        // Uploaded SVGs can't run scripts even when opened directly.
        "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
