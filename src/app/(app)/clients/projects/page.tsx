import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/data/empty-state";
import { PageHeader } from "@/components/app/layout/page-header";
import { ClientProjects } from "@/components/clients/client-projects";
import { ClientsNav } from "@/components/clients/clients-nav";
import { Button } from "@/components/ui/button";
import { todayIn } from "@/core/dates";
import { getI18n } from "@/i18n/server";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { listClients } from "@/server/services/clients/clients";
import { listContracts } from "@/server/services/time/contracts";
import { listProjects } from "@/server/services/time/projects";
import { getPreferences } from "@/server/services/workspace/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("time-projects") };
}

/** Every active client's projects and volumes, the ones with projects first. */
export default async function ProjectsPage() {
  await requireUser();
  const [{ t }, prefs] = await Promise.all([getI18n(), getPreferences(db())]);
  const today = todayIn(prefs.timezone);
  const [clients, projects, contracts] = await Promise.all([listClients(db()), listProjects(db(), { includeArchived: true }), listContracts(db())]);
  const ordered = [...clients].sort((a, b) => Number(projects.some((p) => p.clientId === b.id)) - Number(projects.some((p) => p.clientId === a.id)));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader className="mb-0" title={t("time-projects")} actions={<ClientsNav active="projects" />} />
      {clients.length === 0 ? (
        <EmptyState
          title={t("time-projects-no-clients")}
          action={
            <Button asChild>
              <Link href="/clients/new">{t("clients-new")}</Link>
            </Button>
          }
        >
          {t("time-projects-no-clients-body")}
        </EmptyState>
      ) : (
        ordered.map((c) => (
          <ClientProjects
            key={c.id}
            client={c}
            projects={projects.filter((p) => p.clientId === c.id)}
            contracts={contracts.filter((x) => x.clientId === c.id)}
            today={today}
            linked
          />
        ))
      )}
    </div>
  );
}
