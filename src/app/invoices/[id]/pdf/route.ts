import { log } from "@/server/log";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { archivedPdf, draftPdf } from "@/server/services/invoicing/documents";
import { getInvoice } from "@/server/services/invoicing/invoices";

/**
 * PDF of an invoice. Issued documents are served from the archive (rendered once, then frozen);
 * drafts are rendered on the fly with a "Draft" marker. Always behind authentication.
 */
export async function GET(request: Request, { params }: RouteContext<"/invoices/[id]/pdf">) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });
  const download = new URL(request.url).searchParams.has("download");
  try {
    const invoice = await getInvoice(db(), id);
    const { data, filename } = invoice.state === "issued" ? await archivedPdf(db(), id) : await draftPdf(db(), id);
    return new Response(Buffer.from(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(data.byteLength),
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as Error).name === "NotFoundError") return new Response("Not found", { status: 404 });
    log.error("pdf failed:", (error as Error).name, (error as Error).message.split("\n")[0]);
    return new Response("The PDF could not be generated. Is Chromium installed? See the server logs.", { status: 500 });
  }
}
