import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, hasAnyUser } from "@/server/auth/session";
import { LoginForm } from "../forms";
import { safeNext } from "@/server/safe-redirect";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth-sign-in") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await connection(); // per-request: reads the database
  if (!(await hasAnyUser())) redirect("/setup");
  const next = (await searchParams).next;
  const safe = safeNext(next) ?? undefined;
  if (await getCurrentUser()) redirect(safe ?? "/");
  const { t } = await getI18n();
  return (
    <>
      <h1 className="mb-6 text-title font-semibold tracking-[-0.02em]">{t("auth-sign-in")}</h1>
      <LoginForm next={safe} />
    </>
  );
}
