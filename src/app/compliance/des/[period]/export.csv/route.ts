import { desCsv } from "@/core/compliance/des";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { desView } from "@/server/services/compliance/des";

export async function GET(_request: Request, { params }: RouteContext<"/compliance/des/[period]/export.csv">) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const { period } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return new Response("Not found", { status: 404 });
  const view = await desView(db(), period);
  const summary = view.saved?.status === "filed" ? view.saved.summary : view.computed;
  return new Response("﻿" + desCsv(summary), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="des-${period}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
