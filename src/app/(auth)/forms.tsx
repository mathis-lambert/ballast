"use client";

import { useActionState } from "react";
import { login, setup, type AuthState } from "./actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/form/fields";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";

export function LoginForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<AuthState, FormData>(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <Alert variant="bad">{state.error}</Alert>}
      <FormField label={t("auth-email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </FormField>
      <FormField label={t("auth-password")} htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </FormField>
      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? t("auth-signing-in") : t("auth-sign-in")}
      </Button>
    </form>
  );
}

export function SetupForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<AuthState, FormData>(setup, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      {state?.error && <Alert variant="bad">{state.error}</Alert>}
      <FormField label={t("auth-setup-token")} htmlFor="token" hint={t("auth-setup-token-hint")}>
        <Input id="token" name="token" type="password" autoComplete="off" required />
      </FormField>
      <FormField label={t("auth-name")} htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required />
      </FormField>
      <FormField label={t("auth-email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </FormField>
      <FormField label={t("auth-password")} htmlFor="password" hint={t("auth-password-hint")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
      </FormField>
      <Button type="submit" disabled={pending} className="mt-1 w-full">
        {pending ? t("auth-creating-account") : t("auth-create-account")}
      </Button>
    </form>
  );
}
