/** API permissions, as the token form, the token list and the OAuth consent screen name them. */
import type { ApiScope } from "@/server/db/schema";
import type { Translate } from "../translate";

/** A permission's name; an unknown one stays as stored. */
export function scopeLabel(t: Translate, scope: string): string {
  const labels: Record<string, string> = { read: t("scope-read"), write: t("scope-write"), issue: t("scope-issue") };
  return labels[scope] ?? scope;
}

export function scopeDescription(t: Translate, scope: ApiScope): string {
  const descriptions: Record<ApiScope, string> = {
    read: t("scope-read.description"),
    write: t("scope-write.description"),
    issue: t("scope-issue.description"),
  };
  return descriptions[scope];
}
