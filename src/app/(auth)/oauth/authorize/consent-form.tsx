"use client";

import { Eye, FilePen, Stamp } from "lucide-react";
import { useFormStatus } from "react-dom";
import { decideAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/i18n/client";
import { scopeDescription, scopeLabel } from "@/i18n/domain/access";
import type { ApiScope } from "@/server/db/schema";

const SCOPE_ICON = { read: Eye, write: FilePen, issue: Stamp } as const satisfies Record<ApiScope, unknown>;

function Submit({ value, children, variant }: { value: string; children: React.ReactNode; variant: "default" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" name="decision" value={value} variant={variant} disabled={pending} className="flex-1">
      {children}
    </Button>
  );
}

export function ConsentForm({
  query,
  clientName,
  redirectHost,
  redirectUri,
  nativeScheme,
  scopes,
  userEmail,
}: {
  query: string;
  clientName: string;
  redirectHost: string;
  redirectUri: string;
  nativeScheme: boolean;
  scopes: ApiScope[];
  userEmail: string;
}) {
  const { t } = useI18n();
  return (
    <form action={decideAction.bind(null, query)} className="flex flex-col gap-6">
      <div>
        <h1 className="text-title font-semibold tracking-[-0.02em]">{t("auth-oauth-connect", { app: clientName })}</h1>
        <p className="mt-1.5 text-control text-muted-foreground">
          {t("auth-oauth-intro", { email: userEmail })}
        </p>
        <div className="mt-3 rounded-lg bg-muted px-3 py-2 text-small">
          <span className="text-muted-foreground">{t("auth-oauth-returns-to")} </span>
          <span className="font-medium text-foreground">{redirectHost}</span>
          <span className="mt-0.5 block break-all font-mono text-caption text-muted-foreground">{redirectUri}</span>
        </div>
        {nativeScheme && (
          <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-small text-warn">
            {t("auth-oauth-native-scheme")}
          </p>
        )}
      </div>
      <fieldset className="flex flex-col divide-y rounded-xl bg-card shadow-card">
        <legend className="sr-only">{t("auth-oauth-permissions")}</legend>
        {scopes.map((s) => {
          const Icon = SCOPE_ICON[s];
          const [title, text] = [scopeLabel(t, s), scopeDescription(t, s)];
          return (
            <label key={s} className="flex cursor-pointer items-start gap-3 px-4 py-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">
                <span className="block text-control font-medium">{title}</span>
                <span className="block text-small text-muted-foreground">{text}</span>
              </span>
              <Checkbox name={`scope.${s}`} defaultChecked className="mt-0.5" />
            </label>
          );
        })}
      </fieldset>
      <p className="text-meta text-muted-foreground">{t("auth-oauth-disconnect-later")}</p>
      <div className="flex gap-2">
        <Submit value="deny" variant="secondary">
          {t("action-cancel")}
        </Submit>
        <Submit value="approve" variant="default">
          {t("auth-oauth-allow")}
        </Submit>
      </div>
    </form>
  );
}
