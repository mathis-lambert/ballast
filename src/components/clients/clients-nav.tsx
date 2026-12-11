import { SegmentedNav } from "@/components/app/navigation/tab-nav";
import { getI18n } from "@/i18n/server";

/** Clients, or the projects of every client. */
export async function ClientsNav({ active }: { active: "clients" | "projects" }) {
  const { t } = await getI18n();
  return (
    <SegmentedNav
      label={t("clients-nav-label")}
      items={[
        { href: "/clients", label: t("clients-title"), active: active === "clients" },
        { href: "/clients/projects", label: t("time-projects"), active: active === "projects" },
      ]}
    />
  );
}
