import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { archivedPdf, draftPdf } from "@/server/services/invoicing/documents";
import { getInvoice } from "@/server/services/invoicing/invoices";

export const GET = api<RouteContext<"/api/v1/invoices/[id]/pdf">>("read", async ({ context }) => {
  const id = z.uuid().parse((await context.params).id);
  const invoice = await getInvoice(db(), id);
  const { data, filename } = invoice.state === "issued" ? await archivedPdf(db(), id) : await draftPdf(db(), id);
  return new Response(Buffer.from(data), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" },
  });
});
