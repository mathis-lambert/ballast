"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteEntryAction, saveEntryAction } from "@/app/(app)/time/actions";
import { useConfirm } from "@/components/app/actions/confirm";
import { CheckboxField, FormField, SelectInput } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fromWallClock, spanFromWallClock, wallClock } from "@/core/time/zone";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { projectTone, washClass } from "./colors";
import { durationLabel } from "@/core/time/entries";
import type { TimerProject } from "./timer";

export interface CalendarSession {
  id: string;
  projectId: string;
  projectName: string;
  color: string;
  clientName: string;
  title: string;
  startedAt: string;
  endedAt: string | null;
  billable: boolean;
  invoiceId: string | null;
}

/** What the dialog edits: an existing session, or a new one starting at a given day and minute. */
export type EntryDraft = { session: CalendarSession } | { day: string; minutes: number; endMinutes?: number; projectId?: string };

const pad = (n: number) => String(n).padStart(2, "0");
export const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(Math.floor(minutes % 60))}`;
function parseHhmm(value: string): number | null {
  const m = /^(\d{1,2})[:h.]?(\d{2})?$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  return h <= 24 && min < 60 ? h * 60 + min : null;
}

/**
 * Creates or edits one session, in the business time zone: a day, a start and an end (an end
 * earlier than the start means the next day). A session an issued invoice bills is read-only.
 */
export function EntryDialog({
  draft,
  onClose,
  projects,
  timeZone,
}: {
  draft: EntryDraft | null;
  onClose: () => void;
  projects: TimerProject[];
  timeZone: string;
}) {
  return (
    <Dialog open={draft !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="isolate overflow-hidden sm:max-w-[460px]">{draft && <EntryForm key={"session" in draft ? draft.session.id : `${draft.day}-${draft.minutes}`} draft={draft} onClose={onClose} projects={projects} timeZone={timeZone} />}</DialogContent>
    </Dialog>
  );
}

function EntryForm({ draft, onClose, projects, timeZone }: { draft: EntryDraft; onClose: () => void; projects: TimerProject[]; timeZone: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const session = "session" in draft ? draft.session : null;
  const running = session !== null && session.endedAt === null;
  const billed = session?.invoiceId != null;

  const fresh = "session" in draft ? null : draft;
  const initialStart = session ? wallClock(new Date(session.startedAt), timeZone) : { day: fresh!.day, minutes: fresh!.minutes };
  const initialEnd = session ? (session.endedAt ? wallClock(new Date(session.endedAt), timeZone).minutes : null) : (fresh!.endMinutes ?? initialStart.minutes + 60);

  const [projectId, setProjectId] = useState(session?.projectId ?? fresh?.projectId ?? projects[0]?.id ?? "");
  const [title, setTitle] = useState(session?.title ?? "");
  const [day, setDay] = useState(initialStart.day);
  const [from, setFrom] = useState(hhmm(initialStart.minutes));
  const [to, setTo] = useState(initialEnd === null ? "" : hhmm(initialEnd));
  const [billable, setBillable] = useState(session?.billable ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const startMin = parseHhmm(from);
  const endMin = parseHhmm(to);
  const startAt = startMin === null || !day ? null : fromWallClock(day, startMin, timeZone);
  // 22:00 → 01:00 runs past midnight.
  // An end equal to the start is a typo, not a 24-hour session.
  const endAt = startMin === null || endMin === null || endMin === startMin || !day ? null : spanFromWallClock(day, startMin, endMin, timeZone).endedAt;
  const seconds = startAt && endAt ? (endAt.getTime() - startAt.getTime()) / 1000 : null;

  // Projects archived since keep showing for the sessions that used them.
  const dot = (color: string) => <span className={cn("size-2 shrink-0 rounded-full", projectTone(color).dot)} />;
  const options = projects.map((p) => ({ value: p.id, label: `${p.name} · ${p.clientName}`, icon: dot(p.color) }));
  if (session && !projects.some((p) => p.id === session.projectId)) options.unshift({ value: session.projectId, label: `${session.projectName} · ${session.clientName}`, icon: dot(session.color) });
  const color = projects.find((p) => p.id === projectId)?.color ?? session?.color ?? "slate";

  function save() {
    if (!startAt) return setErrors({ startedAt: t("time-entry-time-invalid") });
    if (!running && !endAt) return setErrors({ endedAt: t("time-entry-time-invalid") });
    start(async () => {
      const result = await saveEntryAction(session?.id ?? null, {
        projectId,
        title,
        startedAt: startAt.toISOString(),
        endedAt: running ? null : endAt!.toISOString(),
        billable,
      });
      if (!result.ok) {
        setErrors(result.fields ?? {});
        return void toast.error(result.error);
      }
      toast.success(session ? t("time-entry-saved") : t("time-entry-added"));
      onClose();
      router.refresh();
    });
  }

  async function remove() {
    if (!session) return;
    const ok = await confirm({ title: t("time-entry-delete-title"), description: t("time-entry-delete-body"), confirmLabel: t("time-entry-delete"), tone: "danger" });
    if (!ok) return;
    start(async () => {
      const result = await deleteEntryAction(session.id);
      if (!result.ok) return void toast.error(result.error);
      toast.success(t("time-entry-deleted"));
      onClose();
      router.refresh();
    });
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!billed) save();
      }}
    >
      {/* The project's colour washes the top of the dialog, following the select. */}
      <span className={cn(washClass, projectTone(color).wash)} aria-hidden />
      <DialogHeader>
        <DialogTitle>{session ? t("time-entry-edit-title") : t("time-entry-new-title")}</DialogTitle>
        {/* Said only when the session can't be edited freely. */}
        <DialogDescription className={cn(!billed && !running && "sr-only")}>
          {billed ? (
            <>
              {t("time-entry-billed")}{" "}
              <Link className="underline underline-offset-2" href={`/invoices/${session!.invoiceId}`}>
                {t("time-entry-open-invoice")}
              </Link>
            </>
          ) : running ? (
            t("time-entry-running")
          ) : (
            t("time-entry-description")
          )}
        </DialogDescription>
      </DialogHeader>

      <fieldset disabled={billed || pending} className="flex flex-col gap-4">
        <FormField label={t("time-entry-project")} error={errors.projectId}>
          <SelectInput options={options} value={projectId} onValueChange={setProjectId} disabled={billed} />
        </FormField>
        <FormField label={t("time-entry-work")} htmlFor="entry-title" error={errors.title}>
          <Input id="entry-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("timer-title.placeholder")} autoFocus={!session} />
        </FormField>
        <div className="grid grid-cols-[1fr_88px_88px] gap-3">
          <FormField label={t("time-entry-day")} htmlFor="entry-day">
            <Input id="entry-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </FormField>
          <FormField label={t("time-entry-from")} htmlFor="entry-from" error={errors.startedAt}>
            <Input id="entry-from" className="num" value={from} onChange={(e) => setFrom(e.target.value)} inputMode="numeric" aria-invalid={startMin === null || undefined} />
          </FormField>
          <FormField label={t("time-entry-to")} htmlFor="entry-to" error={errors.endedAt}>
            <Input
              id="entry-to"
              className="num"
              value={running ? "" : to}
              placeholder={running ? t("time-entry-now") : undefined}
              disabled={running}
              onChange={(e) => setTo(e.target.value)}
              inputMode="numeric"
              aria-invalid={(!running && (endMin === null || endMin === startMin)) || undefined}
            />
          </FormField>
        </div>
        <div className="flex items-center justify-between gap-3">
          <CheckboxField name="billable" label={t("time-entry-billable")} checked={billable} onCheckedChange={setBillable} />
          {seconds !== null && seconds > 0 && <span className="num text-small text-muted-foreground">{durationLabel(seconds)}</span>}
        </div>
      </fieldset>

      <DialogFooter className="sm:justify-between">
        {session && !billed ? (
          <Button type="button" variant="ghost" className="text-bad hover:bg-bad-soft hover:text-bad" disabled={pending} onClick={remove}>
            {t("time-entry-delete")}
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {billed ? t("action-close") : t("action-cancel")}
          </Button>
          {!billed && (
            <Button type="submit" disabled={pending}>
              {session ? t("action-save") : t("time-entry-add")}
            </Button>
          )}
        </div>
      </DialogFooter>
    </form>
  );
}
