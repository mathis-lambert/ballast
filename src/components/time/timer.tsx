"use client";

import { Play, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { startTimerAction, stopTimerAction, timerStateAction, updateRunningAction } from "@/app/(app)/time/actions";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useI18n } from "@/i18n/client";
import { cn, typingIn } from "@/lib/utils";
import { projectTone } from "./colors";
import { clockLabel, entrySeconds } from "@/core/time/entries";

export interface TimerProject {
  id: string;
  name: string;
  color: string;
  clientName: string;
}
export interface RunningSession {
  id: string;
  projectId: string;
  title: string;
  startedAt: string;
}

interface TimerApi {
  running: RunningSession | null;
  projects: TimerProject[];
  pending: boolean;
  /** Opens the picker: start a session, or switch the running one to another project. */
  openPicker: () => void;
  stop: () => void;
}

const TimerContext = createContext<TimerApi | null>(null);
export const useTimer = () => useContext(TimerContext);

/** The current time, refreshed every `intervalMs` (not at all with null). */
export function useNow(intervalMs: number | null = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (intervalMs === null) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Seconds since `startedAt`, ticking every second while there is one. */
export function useElapsed(startedAt: string | null): number {
  const now = useNow(startedAt ? 1000 : null);
  return startedAt ? entrySeconds({ startedAt: new Date(startedAt), endedAt: null }, new Date(now)) : 0;
}

/**
 * The one timer of the workspace, shared by the sidebar, the time page and the palette. Press T
 * anywhere to start or switch. The state is re-read when the tab comes back to the front, since a
 * timer may have started on another device.
 */
export function TimerProvider({ initial, projects, children }: { initial: RunningSession | null; projects: TimerProject[]; children: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const [running, setRunning] = useState(initial);
  // A server render (after an action or navigation) brings the latest state.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setRunning(initial);
  }
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      const state = await timerStateAction().catch(() => undefined);
      if (state === undefined) return;
      setRunning((current) => {
        const same = (current?.id ?? null) === (state?.id ?? null) && current?.title === state?.title && current?.projectId === state?.projectId && current?.startedAt === state?.startedAt;
        if (same) return current; // nothing to redraw
        router.refresh();
        return state;
      });
    };
    document.addEventListener("visibilitychange", refresh);
    const id = window.setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(id);
    };
  }, [router]);

  const openPicker = useCallback(() => {
    setTitle(running?.title ?? "");
    setOpen(true);
  }, [running]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typingIn(e.target) || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== "t") return;
      e.preventDefault();
      openPicker();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPicker]);

  const stop = useCallback(() => {
    start(async () => {
      const result = await stopTimerAction();
      if (!result.ok) return void toast.error(result.error);
      setRunning(null);
      router.refresh();
    });
  }, [router]);

  function choose(projectId: string) {
    setOpen(false);
    start(async () => {
      // Same project: only the title changes, the session keeps running.
      if (running && running.projectId === projectId) {
        const result = await updateRunningAction({ projectId, title });
        if (!result.ok) return void toast.error(result.error);
        setRunning({ ...running, title });
      } else {
        const result = await startTimerAction({ projectId, title });
        if (!result.ok) return void toast.error(result.error);
        setRunning({ id: result.data.id, projectId, title, startedAt: result.data.startedAt });
      }
      router.refresh();
    });
  }

  const api = useMemo(() => ({ running, projects, pending, openPicker, stop }), [running, projects, pending, openPicker, stop]);

  const ordered = useMemo(() => {
    if (!running) return projects;
    const current = projects.find((p) => p.id === running.projectId);
    return current ? [current, ...projects.filter((p) => p !== current)] : projects;
  }, [projects, running]);

  return (
    <TimerContext.Provider value={api}>
      {children}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        shouldFilter={false}
        title={t("timer-picker-title")}
        description={t("timer-picker-description")}
        showCloseButton={false}
        className="top-[14vh] translate-y-0 rounded-2xl sm:max-w-[520px]"
      >
        <CommandInput value={title} onValueChange={setTitle} placeholder={t("timer-title.placeholder")} />
        <CommandList className="max-h-[min(360px,55vh)] p-1.5">
          <CommandEmpty className="px-3 py-8 text-muted-foreground">{t("timer-no-projects")}</CommandEmpty>
          <CommandGroup heading={running ? t("timer-switch-to") : t("timer-start-on")}>
            {ordered.map((p) => (
              <CommandItem key={p.id} value={p.id} onSelect={() => choose(p.id)}>
                <span className={cn("size-2 shrink-0 rounded-full", projectTone(p.color).dot)} />
                <span className="min-w-0 flex-1 truncate">
                  {p.name} <span className="text-muted-foreground">· {p.clientName}</span>
                </span>
                {running?.projectId === p.id && <span className="text-meta text-faint">{t("timer-running-here")}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        <div className="flex items-center gap-3 border-t px-4 py-2 text-caption text-faint">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> {t("timer-pick-project")}
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> {running ? t("timer-switch") : t("timer-start")}
          </span>
          <span className="ml-auto">
            <Kbd>T</Kbd>
          </span>
        </div>
      </CommandDialog>
    </TimerContext.Provider>
  );
}

/** The sidebar's timer: what runs and since when, one click to stop; idle, a button to start. */
/** The timer with its running project, colour and elapsed seconds. */
function useRunningTimer() {
  const timer = useTimer();
  const elapsed = useElapsed(timer?.running?.startedAt ?? null);
  const project = timer?.running ? timer.projects.find((p) => p.id === timer.running!.projectId) : undefined;
  return { timer, project, tone: projectTone(project?.color ?? "slate"), elapsed };
}

export function SidebarTimer({ onNavigate }: { onNavigate?: () => void }) {
  const { timer, project, tone, elapsed } = useRunningTimer();
  const { t } = useI18n();
  if (!timer) return null;
  const { running } = timer;
  const pick = () => {
    onNavigate?.();
    timer.openPicker();
  };

  if (!running) {
    return (
      <Button
        variant="ghost"
        onClick={pick}
        className="group w-full justify-start gap-2.5 px-2.5 font-normal text-muted-foreground"
      >
        <Play className="size-[15px] text-faint group-hover:text-muted-foreground" strokeWidth={1.8} />
        <span className="flex-1 text-left">{t("timer-start")}</span>
        <Kbd>T</Kbd>
      </Button>
    );
  }

  return (
    <div className={cn("flex items-center gap-1 rounded-lg p-1 shadow-card", tone.soft)}>
      <Button
        variant="ghost"
        onClick={pick}
        className="h-auto min-w-0 flex-1 justify-start gap-2.5 px-1.5 py-1 text-left font-normal hover:bg-card/50"
        title={t("timer-switch-hint")}
      >
        <span className={cn("size-2 shrink-0 animate-pulse rounded-full", tone.dot)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small font-medium text-foreground">{running.title || project?.name || t("timer-untitled")}</span>
          <span className="block truncate text-caption text-muted-foreground">{running.title ? project?.name : project?.clientName}</span>
        </span>
        <span className="num text-small font-medium text-foreground" aria-live="off">
          {clockLabel(elapsed)}
        </span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={timer.stop}
        disabled={timer.pending}
        aria-label={t("timer-stop")}
        title={t("timer-stop")}
        className="size-7 text-muted-foreground hover:bg-bad-soft hover:text-bad"
      >
        <Square className="size-3 fill-current" />
      </Button>
    </div>
  );
}

/** Narrow screens: the running timer in the top bar, so it shows without opening the menu. */
export function HeaderTimer() {
  const { timer, tone, elapsed } = useRunningTimer();
  const { t } = useI18n();
  if (!timer?.running) return null;
  return (
    <div className={cn("flex items-center gap-1 rounded-full py-0.5 pr-0.5 pl-2.5 shadow-card", tone.soft)}>
      <span className={cn("size-2 animate-pulse rounded-full", tone.dot)} />
      <span className="num text-small font-medium">{clockLabel(elapsed)}</span>
      <Button variant="ghost" size="icon-sm" className="rounded-full text-muted-foreground hover:bg-bad-soft hover:text-bad" onClick={timer.stop} disabled={timer.pending} aria-label={t("timer-stop")}>
        <Square className="size-3 fill-current" />
      </Button>
    </div>
  );
}
