import type { Metadata } from "next";
import Link from "next/link";
import { PillNav } from "@/components/app/navigation/tab-nav";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { activityLog, ACTOR_KINDS, type ActorKind } from "@/server/services/workspace/security";
import { getPreferences } from "@/server/services/workspace/settings";
import { ActivityList } from "../activity-list";
import { PageHeader } from "@/components/app/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings-activity-title") };
}

const filters = (t: Translate): [ActorKind | "all", string][] => [
  ["all", t("settings-activity-filter-all")],
  ["user", t("settings-actor-you")],
  ["assistant", t("settings-actor-assistant")],
  ["oauth", t("settings-activity-filter-oauth")],
  ["token", t("settings-activity-filter-token")],
];

export default async function ActivityPage({ searchParams }: PageProps<"/settings/activity">) {
  await requireUser();
  const { t } = await getI18n();
  const params = await searchParams;
  const actor = ACTOR_KINDS.find((k) => k === params.actor);
  const page = Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);
  const [log, prefs] = await Promise.all([activityLog(db(), { actor, page }), getPreferences(db())]);
  const href = (q: { actor?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const a = q.actor ?? actor;
    if (a && a !== "all") sp.set("actor", a);
    if ((q.page ?? 1) > 1) sp.set("page", String(q.page));
    return `/settings/activity${sp.size ? `?${sp}` : ""}`;
  };
  const from = (log.page - 1) * log.perPage + 1;
  const to = from + log.rows.length - 1;

  return (
    <div className="max-w-[880px]">
      <PageHeader
        title={t("settings-activity-title")}
        back={{ href: "/settings?tab=security", label: t("settings-tab-security") }}
        description={t("settings-activity-description")}
      />
      <PillNav label={t("settings-activity-filter")} className="mb-5" items={filters(t).map(([key, label]) => ({ href: href({ actor: key, page: 1 }), label, active: (actor ?? "all") === key }))} />

      <ActivityList entries={log.rows} timeZone={prefs.timezone} />

      {log.total > 0 && (
        <div className="mt-5 flex items-center justify-between gap-3 text-small text-muted-foreground">
          <span className="num">
            {t("settings-activity-range", { from, to, total: log.total })}
          </span>
          <div className="flex gap-2">
            {log.page > 1 ? (
              <Link href={href({ page: log.page - 1 })} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                <ChevronLeft /> {t("settings-activity-newer")}
              </Link>
            ) : null}
            {log.page < log.pages ? (
              <Link href={href({ page: log.page + 1 })} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                {t("settings-activity-older-page")} <ChevronRight />
              </Link>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
