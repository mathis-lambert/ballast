"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_SCOPES, type ApiScope } from "@/server/db/schema";
import { issueCode, validateAuthorizeRequest } from "@/server/auth/oauth";
import { requireUser } from "@/server/auth/session";
import { baseUrl, mcpResource } from "@/server/base-url";

async function currentRequest(): Promise<Request> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  return new Request(`${proto}://${host}/oauth/authorize`);
}

/**
 * The owner's decision. Parameters are re-validated server-side (never trusted from the form),
 * and the user may only narrow the requested scopes.
 */
export async function decideAction(query: string, form: FormData): Promise<void> {
  const user = await requireUser();
  const request = await currentRequest();
  const params = new URLSearchParams(query);
  const { request: auth } = await validateAuthorizeRequest(params, mcpResource(request));
  const target = new URL(auth.redirectUri);
  if (auth.state) target.searchParams.set("state", auth.state);
  target.searchParams.set("iss", baseUrl(request));

  if (form.get("decision") !== "approve") {
    target.searchParams.set("error", "access_denied");
    redirect(target.toString());
  }
  const granted = API_SCOPES.filter((s): s is ApiScope => auth.scopes.includes(s) && form.get(`scope.${s}`) === "on");
  if (granted.length === 0) {
    target.searchParams.set("error", "access_denied");
    redirect(target.toString());
  }
  const code = await issueCode(user.id, { ...auth, scopes: granted });
  target.searchParams.set("code", code);
  redirect(target.toString());
}
