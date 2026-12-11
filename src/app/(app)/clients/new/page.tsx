import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { getBusinessProfile } from "@/server/services/workspace/settings";
import { createClientAction } from "../actions";
import { ClientForm } from "../client-form";
import { PageHeader } from "@/components/app/layout/page-header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("clients-new") };
}

export default async function NewClientPage() {
  await requireUser();
  const { t } = await getI18n();
  const profile = await getBusinessProfile(db());
  return (
    <div className="max-w-[920px]">
      <PageHeader title={t("clients-new")} back={{ href: "/clients", label: t("clients-title") }} />
      <ClientForm part="new" action={createClientAction} sellerVatFranchise={profile?.vatFranchise ?? true} submitLabel={t("clients-create")} />
    </div>
  );
}
