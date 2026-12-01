import { FileText, KeyRound, Plug, Sparkles, User, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { boxClass } from "@/components/app/layout/styles";
import { groupBy } from "@/core/group";
import type { auditLog } from "@/server/db/schema";
import { ListEmpty } from "@/components/app/data/list-empty";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";

type Entry = typeof auditLog.$inferSelect;

export function actorIcon(actor: string): LucideIcon {
  if (actor.startsWith("user:")) return User;
  if (actor.startsWith("assistant:")) return Sparkles;
  if (actor.startsWith("oauth:")) return Plug;
  if (actor.startsWith("token:")) return KeyRound;
  return FileText;
}

export function describeActor(t: Translate, actor: string): string {
  if (actor.startsWith("user:")) return t("settings-actor-you");
  if (actor.startsWith("assistant:")) return t("settings-actor-assistant");
  if (actor.startsWith("oauth:")) return actor.slice(6);
  if (actor.startsWith("token:")) return t("settings-actor-token", { name: actor.slice(6) });
  return actor;
}

/** Who acted, for wording that agrees with it (French: "Vous avez…" / "… a…"). */
function actorKind(actor: string): string {
  return actor.startsWith("user:") ? "user" : "other";
}

/** What was done, from the audit log's action names; unknown ones read as they are stored. */
function actionLabel(t: Translate, action: string, actor: string): string {
  const args = { actor: actorKind(actor) };
  const labels: Record<string, () => string> = {
    create: () => t("settings-log-action-create", args),
    update: () => t("settings-log-action-update", args),
    import: () => t("settings-log-action-import", args),
    archive: () => t("settings-log-action-archive", args),
    unarchive: () => t("settings-log-action-unarchive", args),
    create_draft: () => t("settings-log-action-create_draft", args),
    update_draft: () => t("settings-log-action-update_draft", args),
    delete_draft: () => t("settings-log-action-delete_draft", args),
    issue: () => t("settings-log-action-issue", args),
    mark_sent: () => t("settings-log-action-mark_sent", args),
    unmark_sent: () => t("settings-log-action-unmark_sent", args),
    archive_pdf: () => t("settings-log-action-archive_pdf", args),
    record_payment: () => t("settings-log-action-record_payment", args),
    delete_payment: () => t("settings-log-action-delete_payment", args),
    des_filed: () => t("settings-log-action-des_filed", args),
    des_receipt: () => t("settings-log-action-des_receipt", args),
    vies_check: () => t("settings-log-action-vies_check", args),
    set_logo: () => t("settings-log-action-set_logo", args),
    remove_logo: () => t("settings-log-action-remove_logo", args),
    create_token: () => t("settings-log-action-create_token", args),
    revoke_token: () => t("settings-log-action-revoke_token", args),
    revoke_session: () => t("settings-log-action-revoke_session", args),
    revoke_other_sessions: () => t("settings-log-action-revoke_other_sessions", args),
    revoke_all_agent_access: () => t("settings-log-action-revoke_all_agent_access", args),
    change_password: () => t("settings-log-action-change_password", args),
    oauth_consent: () => t("settings-log-action-oauth_consent", args),
    oauth_disconnect: () => t("settings-log-action-oauth_disconnect", args),
    oauth_refresh_reuse: () => t("settings-log-action-oauth_refresh_reuse", args),
  };
  return labels[action]?.() ?? action.replace(/_/g, " ");
}

/** What it was done to, from the audit log's entity names; unknown ones read as they are stored. */
function entityLabel(t: Translate, entity: string): string {
  const labels: Record<string, () => string> = {
    client: () => t("settings-log-entity-client"),
    invoice: () => t("settings-log-entity-invoice"),
    credit_note: () => t("settings-log-entity-credit_note"),
    payment: () => t("settings-log-entity-payment"),
    des_declaration: () => t("settings-log-entity-des_declaration"),
    vat_check: () => t("settings-log-entity-vat_check"),
    business_profile: () => t("settings-log-entity-business_profile"),
    document_series: () => t("settings-log-entity-document_series"),
    preferences: () => t("settings-log-entity-preferences"),
    api_token: () => t("settings-log-entity-api_token"),
    session: () => t("settings-log-entity-session"),
    security: () => t("settings-log-entity-security"),
    user: () => t("settings-log-entity-user"),
    oauth_client: () => t("settings-log-entity-oauth_client"),
  };
  return labels[entity]?.() ?? entity.replace(/_/g, " ");
}

const dayFormat = (intl: string, tz: string) => new Intl.DateTimeFormat(intl, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: tz });
const timeFormat = (intl: string, tz: string) => new Intl.DateTimeFormat(intl, { hour: "2-digit", minute: "2-digit", timeZone: tz });

/** Audit entries grouped by day, in the instance time zone. */
export async function ActivityList({ entries, timeZone, grouped = true }: { entries: Entry[]; timeZone: string; grouped?: boolean }) {
  const { t, intl } = await getI18n();
  if (entries.length === 0) return <ListEmpty className="py-8">{t("settings-activity-empty")}</ListEmpty>;
  const day = dayFormat(intl, timeZone);
  const time = timeFormat(intl, timeZone);
  const groups = grouped ? [...groupBy(entries, (e) => day.format(e.at))] : [["", entries] as const];
  return (
    <div className="flex flex-col gap-5">
      {groups.map(([label, rows]) => (
        <section key={label || "all"}>
          {label && <h3 className="mb-2 px-1 text-small font-medium text-soft-foreground">{label}</h3>}
          <ul className={cn(boxClass, "divide-y text-small")}>
            {rows.map((a) => {
              const Icon = actorIcon(a.actor);
              return (
                <li key={a.id} className="grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2">
                  <Icon className="size-3.5 text-faint" strokeWidth={2} aria-hidden />
                  <p className="min-w-0 truncate">
                    <span className="font-medium">{describeActor(t, a.actor)}</span> <span className="text-soft-foreground">{actionLabel(t, a.action, a.actor)}</span>{" "}
                    <span className="text-muted-foreground">{entityLabel(t, a.entity)}</span>
                  </p>
                  <span className="num whitespace-nowrap text-meta text-faint">{grouped ? time.format(a.at) : `${day.format(a.at)} ${time.format(a.at)}`}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
