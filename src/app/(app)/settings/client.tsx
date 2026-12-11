"use client";

import { Check, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CopyCode } from "@/components/app/actions/copy";
import { useRef, useState } from "react";
import { EMAIL_PLACEHOLDERS, renderEmailTemplate, type EmailTemplateDoc } from "@/core/document/email";
import { boxClass } from "@/components/app/layout/styles";
import { ActionButton, ActionForm, SubmitButton, useFieldError } from "@/components/form/action-form";
import { CheckboxField, FormField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/client";
import { scopeDescription, scopeLabel } from "@/i18n/domain/access";
import { cn } from "@/lib/utils";
import {
  createTokenAction,
  disconnectAppAction,
  removeLogoAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  revokeTokenAction,
  uploadLogoAction,
} from "./actions";

export function LogoForm({ hasLogo }: { hasLogo: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-4">
      {hasLogo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/files/logo" alt={t("settings-logo-current")} className="h-10 max-w-40 rounded object-contain" />
      )}
      <ActionForm action={uploadLogoAction} success={t("settings-logo-updated")} className="flex min-w-0 max-w-md flex-1 basis-64 items-center gap-2" resetOnSuccess>
        <Input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="min-w-0 flex-1" />
        <SubmitButton variant="secondary">{t("settings-logo-upload")}</SubmitButton>
      </ActionForm>
      {hasLogo && (
        <ActionButton action={removeLogoAction} variant="ghost" success={t("settings-logo-removed")}>
          {t("settings-logo-remove")}
        </ActionButton>
      )}
    </div>
  );
}

/** "New token" button and its dialog: name and permissions, then the token, shown once. */
export function TokenDialog() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setToken(null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="xs" variant="secondary">
          <Plus /> {t("settings-token-new")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{t("settings-token-new")}</DialogTitle>
        </DialogHeader>
        {token ? (
          <div className="flex flex-col gap-3">
            <p className="text-control text-soft-foreground">{t("settings-token-created")}</p>
            <CopyCode value={token} label={t("settings-token-copy")} />
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>{t("action-close")}</Button>
            </DialogFooter>
          </div>
        ) : (
          <ActionForm action={createTokenAction} onSuccess={(d) => setToken(d.token)} resetOnSuccess className="flex flex-col gap-5">
            <TextField name="name" label={t("settings-token-name")} placeholder={t("settings-token-name.placeholder")} autoFocus />
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2 text-small font-medium text-soft-foreground">{t("settings-token-permissions")}</legend>
              <CheckboxField name="scope.read" defaultChecked label={scopeLabel(t, "read")} hint={scopeDescription(t, "read")} />
              <CheckboxField name="scope.write" label={scopeLabel(t, "write")} hint={scopeDescription(t, "write")} />
              <CheckboxField name="scope.issue" label={scopeLabel(t, "issue")} hint={scopeDescription(t, "issue")} />
            </fieldset>
            <DialogFooter>
              <SubmitButton>{t("settings-token-create")}</SubmitButton>
            </DialogFooter>
          </ActionForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function TokenRevoke({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <ActionButton action={() => revokeTokenAction(id)} confirm={{ title: t("settings-token-revoke-title"), description: t("settings-token-revoke-description"), confirmLabel: t("settings-token-revoke"), tone: "danger" }} variant="ghost" size="xs" className="text-muted-foreground" success={t("settings-token-revoked")}>
      {t("settings-token-revoke")}
    </ActionButton>
  );
}

export function AppDisconnect({ id, name }: { id: string; name: string }) {
  const { t } = useI18n();
  return (
    <ActionButton
      action={() => disconnectAppAction(id)}
      confirm={{ title: t("settings-app-disconnect-title", { name }), description: t("settings-app-disconnect-description"), confirmLabel: t("settings-app-disconnect"), tone: "danger" }}
      variant="ghost"
      size="xs"
      className="text-muted-foreground"
      success={t("settings-app-disconnected")}
    >
      {t("settings-app-disconnect")}
    </ActionButton>
  );
}

export function SessionRevoke({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <ActionButton action={() => revokeSessionAction(id)} variant="ghost" size="xs" className="text-muted-foreground" success={t("settings-session-signed-out")}>
      {t("settings-session-sign-out")}
    </ActionButton>
  );
}

export function SignOutOthers() {
  const { t } = useI18n();
  return (
    <ActionButton
      action={() => revokeOtherSessionsAction()}
      confirm={{ title: t("settings-sessions-others-title"), confirmLabel: t("settings-sessions-others-confirm"), tone: "danger" }}
      size="xs"
      success={t("settings-sessions-others-done")}
    >
      {t("settings-sessions-others")}
    </ActionButton>
  );
}

/** Accent presets: user data printed on the invoice, not UI colours. */
const SWATCHES = ["#111111", "#1d4ed8", "#0f766e", "#7c3aed", "#b45309", "#be123c"];
const PAPER_INK = "#111111";

/** Accent color with presets, a native picker and a preview of where it shows on the invoice. */
export function AccentColorField({ defaultValue, sample }: { defaultValue: string; sample: string }) {
  const { t } = useI18n();
  const [color, setColor] = useState(defaultValue);
  const error = useFieldError("accentColor");
  const valid = /^#[0-9a-fA-F]{6}$/.test(color);
  return (
    <div className="grid grid-cols-1 gap-4 @xl:grid-cols-[minmax(0,1fr)_220px] @xl:items-start">
      <FormField label={t("settings-accent")} htmlFor="f-accentColor" hint={t("settings-accent.hint")} error={error}>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={t("settings-accent-use", { color: c })}
              aria-pressed={color.toLowerCase() === c}
              className="grid size-7 place-items-center rounded-full ring-offset-2 ring-offset-card aria-pressed:ring-2 aria-pressed:ring-foreground"
              style={{ background: c }}
            >
              {color.toLowerCase() === c && <Check className="size-3.5 text-white" />}
            </button>
          ))}
          {/* The native picker is invisible over the swatch, so the swatch shows its focus ring. */}
          <label
            className="relative grid size-7 cursor-pointer place-items-center rounded-full border border-dashed border-input text-micro text-muted-foreground has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
            title={t("settings-accent-custom")}
          >
            +
            <input type="color" value={valid ? color : PAPER_INK} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={t("settings-accent-pick")} />
          </label>
          <Input id="f-accentColor" name="accentColor" value={color} onChange={(e) => setColor(e.target.value)} className="num w-24" spellCheck={false} />
        </div>
      </FormField>
      {/* A miniature of the PDF, which is always printed black on white. */}
      <div className="rounded-xl bg-white p-4 text-black shadow-control" aria-hidden>
        <div className="mb-3 h-1.5 w-16 rounded-full bg-black/10" />
        <div className="mb-1 h-1 w-full rounded-full bg-black/5" />
        <div className="mb-3 h-1 w-2/3 rounded-full bg-black/5" />
        <div className="flex items-baseline justify-between border-t border-black/10 pt-2">
          <span className="text-[10px] text-black/50">{t("settings-accent-total-due")}</span>
          <span className="num text-control font-semibold" style={{ color: valid ? color : PAPER_INK }}>
            {sample}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Subject and body with clickable placeholders and a live preview on a real (or sample) invoice. */
export function EmailTemplateEditor({ subject: initialSubject, body: initialBody, sample }: { subject: string; body: string; sample: EmailTemplateDoc }) {
  const { t } = useI18n();
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const el = bodyRef.current;
    const token = `{{${key}}}`;
    if (!el) return setBody((b) => b + token);
    const { selectionStart: a, selectionEnd: b } = el;
    const next = body.slice(0, a) + token + body.slice(b);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + token.length, a + token.length);
    });
  };
  return (
    <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-2">
      <div className="flex flex-col gap-4">
        <TextField name="emailSubjectTemplate" label={t("settings-email-subject")} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <FormField label={t("settings-email-body")} htmlFor="f-emailBodyTemplate">
          <Textarea id="f-emailBodyTemplate" ref={bodyRef} name="emailBodyTemplate" value={body} onChange={(e) => setBody(e.target.value)} rows={11} className="leading-relaxed" />
        </FormField>
        <div>
          <p className="mb-1.5 text-meta text-muted-foreground">{t("settings-email-insert")}</p>
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_PLACEHOLDERS.map((p) => (
              <Button key={p} variant="secondary" size="xs" onClick={() => insert(p)} className="font-mono text-caption font-normal">
                {p}
              </Button>
            ))}
          </div>
        </div>
      </div>
      <div className={cn(boxClass, "flex flex-col")}>
        <div className="border-b bg-muted/60 px-4 py-2.5 text-meta text-muted-foreground">
          {sample.number ? t("settings-email-preview", { number: sample.number, client: sample.buyer.name }) : t("settings-email-preview-sample", { client: sample.buyer.name })}
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-body font-semibold">{renderEmailTemplate(subject, sample)}</p>
          <p className="whitespace-pre-wrap text-control leading-relaxed text-soft-foreground">{renderEmailTemplate(body, sample)}</p>
        </div>
      </div>
    </div>
  );
}

/** On narrow screens the section tabs scroll sideways: bring the current one into view. */
