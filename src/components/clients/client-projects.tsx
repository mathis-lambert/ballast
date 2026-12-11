import Link from "next/link";
import { Gauge, Pencil, Plus } from "lucide-react";
import { Hint } from "@/components/app/data/hint";
import { ClientAvatar } from "@/components/app/identity/client-avatar";
import { boxClass } from "@/components/app/layout/styles";
import { projectTone } from "@/components/time/colors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateShort } from "@/core/dates";
import { formatMoney, formatQuantity } from "@/core/money";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { clientLabel, type Client } from "@/server/services/clients/clients";
import type { listContracts } from "@/server/services/time/contracts";
import type { Project } from "@/server/services/time/projects";
import { ContractDialog, EndContractButton, ProjectDialog } from "./project-dialogs";

type Contract = Awaited<ReturnType<typeof listContracts>>[number];

/**
 * One client's projects and agreed volume: what time is tracked on, and at which rate. The rate a
 * session gets is the contract's, else the project's, else the client's default.
 */
export async function ClientProjects({
  client,
  projects,
  contracts,
  today,
  linked = false,
}: {
  client: Client;
  /** This client's projects, archived ones included. */
  projects: Project[];
  /** This client's contracts, oldest first. */
  contracts: Contract[];
  today: string;
  /** In the list of every client: the client's name heads the block and links to it. */
  linked?: boolean;
}) {
  const { t, locale, intl } = await getI18n();
  const name = clientLabel(client);
  const dialogClient = { id: client.id, name, currency: client.currency };
  const active = contracts.filter((c) => c.startsOn <= today && (!c.endsOn || c.endsOn >= today));
  const past = contracts.filter((c) => !active.includes(c)).reverse();
  const activeProjects = projects.filter((p) => !p.archivedAt).map((p) => ({ id: p.id, name: p.name }));
  const rate = (amount: string, currency: string | null) => t("time-rate-per-hour", { rate: formatMoney(amount, currency ?? client.currency, intl) });
  const addProject = (
    <ProjectDialog clients={[dialogClient]} clientId={client.id}>
      <Button size="sm" variant={linked ? "ghost" : "secondary"}>
        <Plus /> {t("time-project-add")}
      </Button>
    </ProjectDialog>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        {linked ? (
          <Link href={`/clients/${client.id}?tab=projects`} className="flex min-w-0 items-center gap-2.5 text-body font-semibold hover:underline">
            <ClientAvatar name={name} logo={client.logoFileId} /> <span className="truncate">{name}</span>
          </Link>
        ) : (
          <p className="num text-small text-muted-foreground">
            {client.hourlyRate ? t("clients-projects-default-rate", { rate: rate(client.hourlyRate, client.currency) }) : t("clients-projects-no-rate")}{" "}
            <Link href={`/clients/${client.id}?tab=billing`} className="text-foreground underline-offset-2 hover:underline">
              {t("action-edit")}
            </Link>
          </p>
        )}
        {addProject}
      </div>

      <div className={cn(boxClass, "divide-y")}>
        {projects.length === 0 && <p className="px-4 py-3 text-small text-muted-foreground">{t("time-projects-none")}</p>}
        {projects.map((p) => (
          <div key={p.id} className={cn("group flex h-11 items-center gap-3 px-4", p.archivedAt && "opacity-60")}>
            <span className={cn("size-2.5 shrink-0 rounded-full", projectTone(p.color).dot)} />
            <span className="min-w-0 flex-1 truncate text-control font-medium text-foreground">{p.name}</span>
            {!p.billable && <Badge variant="secondary">{t("time-project-not-billable")}</Badge>}
            {p.archivedAt && <Badge variant="secondary">{t("time-project-archived-badge")}</Badge>}
            {/* The project's own rate, else the client's (fainter). */}
            {p.billable && (p.hourlyRate ?? client.hourlyRate) && (
              <span className={cn("num text-small", p.hourlyRate ? "text-muted-foreground" : "text-faint")}>{p.hourlyRate ? rate(p.hourlyRate, p.currency) : rate(client.hourlyRate!, null)}</span>
            )}
            <ProjectDialog
              clients={[dialogClient]}
              project={{ id: p.id, clientId: p.clientId, name: p.name, color: p.color, billable: p.billable, hourlyRate: p.hourlyRate, currency: p.currency, archived: !!p.archivedAt }}
            >
              <Button size="icon-sm" variant="ghost" aria-label={t("action-edit")} className="text-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100">
                <Pencil />
              </Button>
            </ProjectDialog>
          </div>
        ))}
      </div>

      {active.map((c) => (
        <div key={c.id} className="flex items-center gap-2.5 px-4 text-small">
          <Gauge className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <Hint
            hint={[c.hourlyRate && rate(c.hourlyRate, c.currency), t(`time-contract-over-${c.overLimit}`), t("time-contract-since", { date: formatDateShort(c.startsOn, locale) })].filter(Boolean).join(" · ")}
            className="truncate font-medium text-foreground"
          >
            {t(`time-contract-summary-${c.period}`, { hours: formatQuantity(c.hours, 0, intl) })}
            {c.projectId && ` · ${projects.find((p) => p.id === c.projectId)?.name ?? ""}`}
          </Hint>
          <span className="ml-auto flex gap-1">
            <ContractDialog client={dialogClient} projects={activeProjects} today={today} current={c}>
              <Button size="xs" variant="ghost">
                {t("time-contract-change")}
              </Button>
            </ContractDialog>
            <EndContractButton id={c.id} today={today} />
          </span>
        </div>
      ))}
      {active.length === 0 && (
        <ContractDialog client={dialogClient} projects={activeProjects} today={today}>
          <Button size="xs" variant="ghost" className="self-start text-muted-foreground">
            <Plus /> {t("time-contract-add")}
          </Button>
        </ContractDialog>
      )}
      {past.length > 0 && (
        <Hint
          hint={past.map((c) => `${t(`time-contract-summary-${c.period}`, { hours: formatQuantity(c.hours, 0, intl) })} (${formatDateShort(c.startsOn, locale)} → ${c.endsOn ? formatDateShort(c.endsOn, locale) : "…"})`).join(" · ")}
          className="self-start px-4 text-caption text-faint"
        >
          {t("time-contract-history")}
        </Hint>
      )}
    </section>
  );
}
