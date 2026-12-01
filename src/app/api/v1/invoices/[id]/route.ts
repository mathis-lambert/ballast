import { z } from "zod";
import { api } from "@/server/api";
import { db } from "@/server/db/client";
import { getInvoiceDetail } from "@/server/services/invoicing/invoices";

export const GET = api<RouteContext<"/api/v1/invoices/[id]">>("read", async ({ context }) => {
  const id = z.uuid().parse((await context.params).id);
  const d = await getInvoiceDetail(db(), id);
  return Response.json({
    data: {
      ...d.invoice,
      status: d.status,
      paid: d.paid,
      outstanding: d.outstanding,
      lines: d.lines,
      payments: d.payments,
      creditNotes: d.creditNotes.map((c) => ({ id: c.id, number: c.number, state: c.state, total: c.total })),
    },
  });
});
