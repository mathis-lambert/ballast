import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { archivedPdf } from "@/server/services/invoicing/documents";
import { issueDocument } from "@/server/services/invoicing/invoices";

export const POST = api<RouteContext<"/api/v1/invoices/[id]/issue">>("issue", async ({ context, actor }) => {
  const id = z.uuid().parse((await context.params).id);
  const issued = await issueDocument(db(), actor, id);
  await archivedPdf(db(), issued.id).catch(() => {});
  return Response.json({ data: { id: issued.id, number: issued.number, total: issued.total, currency: issued.currency } });
});
