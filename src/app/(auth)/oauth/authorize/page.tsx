import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { OAuthError, validateAuthorizeRequest } from "@/server/auth/oauth";
import { mcpResource } from "@/server/base-url";
import { ConsentForm } from "./consent-form";
import { Alert } from "@/components/ui/alert";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth-oauth-title") };
}

export default async function AuthorizePage({ searchParams }: PageProps<"/oauth/authorize">) {
  await connection();
  const { t } = await getI18n();
  const raw = await searchParams;
  const params = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" ? [[k, v] as [string, string]] : [])),
  );
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${params}`)}`);

  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const request = new Request(`${proto}://${host}/oauth/authorize`);

  const validated = await validateAuthorizeRequest(params, mcpResource(request)).then(
    (v) => ({ ok: true as const, ...v }),
    (error: unknown) => ({ ok: false as const, message: error instanceof OAuthError ? error.message : t("auth-oauth-invalid") }),
  );
  if (!validated.ok) {
    return (
      <>
        <h1 className="mb-4 text-title font-semibold tracking-[-0.02em]">{t("auth-oauth-cannot")}</h1>
        <Alert variant="bad">{validated.message}</Alert>
      </>
    );
  }
  const target = new URL(validated.request.redirectUri);
  return (
    <ConsentForm
      query={params.toString()}
      clientName={validated.clientName}
      redirectUri={validated.request.redirectUri}
      redirectHost={target.host || target.protocol}
      nativeScheme={target.protocol !== "https:" && target.protocol !== "http:"}
      scopes={validated.request.scopes}
      userEmail={user.email}
    />
  );
}
