"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { endContractAction, saveProjectAction, setContractAction } from "@/app/(app)/clients/projects/actions";
import { useConfirm } from "@/components/app/actions/confirm";
import { FormField, SelectInput, CheckboxField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PROJECT_COLORS } from "@/core/time/entries";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { projectTone, washClass } from "@/components/time/colors";

export interface ProjectValues {
  id: string;
  clientId: string;
  name: string;
  color: string;
  billable: boolean;
  hourlyRate: string | null;
  currency: string | null;
  archived: boolean;
}

function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const run = (action: () => Promise<{ ok: boolean; error?: string; fields?: Record<string, string> }>, success: string, done: () => void) =>
    start(async () => {
      const result = await action();
      if (!result.ok) {
        setErrors(result.fields ?? {});
        return void toast.error(result.error, { duration: 7000 });
      }
      toast.success(success);
      done();
      router.refresh();
    });
  return { pending, errors, run };
}

/** Creates or edits a project: name, colour, billable, and a rate that overrides the client's. */
export function ProjectDialog({ clients, project, clientId, children }: { clients: { id: string; name: string; currency: string }[]; project?: ProjectValues; clientId?: string; children: ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { pending, errors, run } = useSave();
  const [values, setValues] = useState(() => ({
    clientId: project?.clientId ?? clientId ?? clients[0]?.id ?? "",
    name: project?.name ?? "",
    color: project?.color ?? PROJECT_COLORS[1],
    billable: project?.billable ?? true,
    hourlyRate: project?.hourlyRate ?? "",
    archived: project?.archived ?? false,
  }));
  const set = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));
  const client = clients.find((c) => c.id === values.clientId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="isolate overflow-hidden sm:max-w-[440px]">
        <span className={cn(washClass, projectTone(values.color).wash)} aria-hidden />
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => saveProjectAction(project?.id ?? null, { ...values, hourlyRate: values.hourlyRate || null, currency: values.hourlyRate ? (project?.currency ?? null) : null }),
              project ? t("time-project-saved") : t("time-project-created"),
              () => setOpen(false),
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>{project ? t("time-project-edit") : t("time-project-new")}</DialogTitle>
            <DialogDescription className="sr-only">{t("time-project-description")}</DialogDescription>
          </DialogHeader>
          {!project && clients.length > 1 && (
            <FormField label={t("time-project-client")} error={errors.clientId}>
              <SelectInput options={clients.map((c) => ({ value: c.id, label: c.name }))} value={values.clientId} onValueChange={(v) => set({ clientId: v })} />
            </FormField>
          )}
          <FormField label={t("time-project-name")} htmlFor="p-name" error={errors.name}>
            <Input id="p-name" value={values.name} onChange={(e) => set({ name: e.target.value })} autoFocus placeholder={t("time-project-name.placeholder")} />
          </FormField>
          <FormField label={t("time-project-color")}>
            <div className="flex flex-wrap gap-1.5" role="radiogroup">
              {PROJECT_COLORS.map((c) => (
                <Button
                  key={c}
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  role="radio"
                  aria-checked={values.color === c}
                  aria-label={t(`time-color-${c}`)}
                  onClick={() => set({ color: c })}
                  className={cn("rounded-full", values.color === c && cn("ring-2", projectTone(c).ring))}
                >
                  <span className={cn("size-4 rounded-full", projectTone(c).dot)} />
                </Button>
              ))}
            </div>
          </FormField>
          <FormField label={t("time-project-rate")} htmlFor="p-rate" hint={t("time-project-rate-hint", { currency: client?.currency ?? "" })} error={errors.hourlyRate}>
            <Input id="p-rate" className="num" inputMode="decimal" value={values.hourlyRate} onChange={(e) => set({ hourlyRate: e.target.value })} />
          </FormField>
          <div className="flex flex-col gap-2.5">
            <CheckboxField name="billable" label={t("time-project-billable")} checked={values.billable} onCheckedChange={(v) => set({ billable: v })} />
            {project && (
              <CheckboxField name="archived" label={t("time-project-archived")} checked={values.archived} onCheckedChange={(v) => set({ archived: v })} />
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t("action-cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {project ? t("action-save") : t("time-project-create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sets a client's volume (e.g. 40 h a month) from a date: the terms it replaces end the day
 * before, so months already invoiced keep theirs.
 */
export function ContractDialog({
  client,
  projects,
  today,
  current,
  children,
}: {
  client: { id: string; name: string; currency: string };
  projects: { id: string; name: string }[];
  today: string;
  current?: { hours: string; period: string; hourlyRate: string | null; overLimit: string; warnAtPercent: number; projectId: string | null; notes: string | null };
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { pending, errors, run } = useSave();
  const [values, setValues] = useState(() => ({
    projectId: current?.projectId ?? "",
    hours: current?.hours ?? "40",
    period: current?.period ?? "month",
    startsOn: `${today.slice(0, 7)}-01`,
    hourlyRate: current?.hourlyRate ?? "",
    overLimit: current?.overLimit ?? "ask",
    warnAtPercent: String(current?.warnAtPercent ?? 80),
    notes: current?.notes ?? "",
  }));
  const set = (patch: Partial<typeof values>) => setValues((v) => ({ ...v, ...patch }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                setContractAction({
                  clientId: client.id,
                  projectId: values.projectId || null,
                  hours: values.hours,
                  period: values.period,
                  startsOn: values.startsOn,
                  hourlyRate: values.hourlyRate || null,
                  currency: null,
                  overLimit: values.overLimit,
                  warnAtPercent: values.warnAtPercent,
                  notes: values.notes,
                }),
              t("time-contract-saved"),
              () => setOpen(false),
            );
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("time-contract-title", { client: client.name })}</DialogTitle>
            <DialogDescription>{t("time-contract-description")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <FormField label={t("time-contract-hours")} htmlFor="c-hours" error={errors.hours}>
              <Input id="c-hours" className="num" inputMode="decimal" value={values.hours} onChange={(e) => set({ hours: e.target.value })} autoFocus />
            </FormField>
            <FormField label={t("time-contract-period")}>
              <SelectInput
                value={values.period}
                onValueChange={(v) => set({ period: v })}
                options={(["week", "month", "quarter"] as const).map((p) => ({ value: p, label: t(`time-contract-per-${p}`) }))}
              />
            </FormField>
          </div>
          {projects.length > 0 && (
            <FormField label={t("time-contract-scope")} error={errors.projectId}>
              <SelectInput
                value={values.projectId || "all"}
                onValueChange={(v) => set({ projectId: v === "all" ? "" : v })}
                options={[{ value: "all", label: t("time-contract-all-projects") }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
              />
            </FormField>
          )}
          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <FormField label={t("time-contract-starts")} htmlFor="c-start" error={errors.startsOn}>
              <Input id="c-start" type="date" value={values.startsOn} onChange={(e) => set({ startsOn: e.target.value })} />
            </FormField>
            <FormField label={t("time-contract-rate")} htmlFor="c-rate" hint={client.currency} error={errors.hourlyRate}>
              <Input id="c-rate" className="num" inputMode="decimal" value={values.hourlyRate} onChange={(e) => set({ hourlyRate: e.target.value })} />
            </FormField>
          </div>
          <FormField label={t("time-contract-over")} hint={t(`time-contract-over-${values.overLimit}-hint`)}>
            <SelectInput
              value={values.overLimit}
              onValueChange={(v) => set({ overLimit: v })}
              options={(["ask", "billable", "not_billable"] as const).map((r) => ({ value: r, label: t(`time-contract-over-${r}`) }))}
            />
          </FormField>
          <FormField label={t("time-contract-notes")} htmlFor="c-notes">
            <Textarea id="c-notes" rows={2} value={values.notes} onChange={(e) => set({ notes: e.target.value })} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t("action-cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {t("time-contract-save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Ends a contract today: hours from tomorrow have no volume. */
export function EndContractButton({ id, today }: { id: string; today: string }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { pending, run } = useSave();
  return (
    <Button
      size="xs"
      variant="ghost"
      disabled={pending}
      onClick={async () => {
        if (!(await confirm({ title: t("time-contract-end-title"), description: t("time-contract-end-body"), confirmLabel: t("time-contract-end") }))) return;
        run(() => endContractAction(id, today), t("time-contract-ended"), () => {});
      }}
    >
      {t("time-contract-end")}
    </Button>
  );
}
