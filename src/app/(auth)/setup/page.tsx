import { connection } from "next/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasAnyUser } from "@/server/auth/session";
import { SetupForm } from "../forms";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("auth-setup-title") };
}

export default async function SetupPage() {
  await connection(); // per-request: reads the database
  if (await hasAnyUser()) redirect("/login");
  const { t } = await getI18n();
  return (
    <>
      <h1 className="text-title font-semibold tracking-[-0.02em]">{t("auth-setup-heading")}</h1>
      <p className="mb-6 mt-1.5 text-control text-muted-foreground">
        {t("auth-setup-intro")}
      </p>
      <SetupForm />
    </>
  );
}
