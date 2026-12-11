"use client";

import Link from "next/link";
import { Check, FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type PointerEvent } from "react";
import { toast } from "sonner";
import { saveEntryAction } from "@/app/(app)/time/actions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { addDays } from "@/core/dates";
import { DAY_START, spanFromWallClock, wallClock, workClock } from "@/core/time/zone";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { projectTone } from "./colors";
import { durationLabel } from "@/core/time/entries";
import { EntryDialog, hhmm, type CalendarSession, type EntryDraft } from "./entry-dialog";
import { useNow, type TimerProject } from "./timer";

export type ActivitySession = CalendarSession & { clientName: string; invoiceState: "draft" | "issued" | null };

interface Segment {
  session: ActivitySession;
  day: string;
  from: number;
  to: number;
  lane: number;
}

const LANE = 26;
const SNAP = 15;

/** One segment per working day a session covers, with overlap lanes per day. */
function segmentsOf(sessions: ActivitySession[], timeZone: string, now: number): Map<string, Segment[]> {
  const byDay = new Map<string, Segment[]>();
  const push = (seg: Omit<Segment, "lane">) => byDay.set(seg.day, [...(byDay.get(seg.day) ?? []), { ...seg, lane: 0 }]);
  for (const s of sessions) {
    const a = workClock(new Date(s.startedAt), timeZone);
    const b = workClock(new Date(s.endedAt ? Date.parse(s.endedAt) : now), timeZone);
    if (a.day === b.day) push({ session: s, day: a.day, from: a.minutes, to: Math.max(b.minutes, a.minutes + 1) });
    else {
      push({ session: s, day: a.day, from: a.minutes, to: DAY_START + 1440 });
      if (b.minutes > DAY_START) push({ session: s, day: b.day, from: DAY_START, to: b.minutes });
    }
  }
  for (const list of byDay.values()) {
    list.sort((x, y) => x.from - y.from);
    const ends: number[] = [];
    for (const seg of list) {
      let lane = ends.findIndex((end) => end <= seg.from);
      if (lane === -1) lane = ends.length;
      ends[lane] = seg.to;
      seg.lane = lane;
    }
  }
  return byDay;
}

/** Hours worked on (plus a 9–18 frame), in runs; the empty stretches between them fold to a narrow gap. */
const FOLD = 0.7;
function axisOf(segments: Segment[], marks: number[]) {
  const hours = new Set<number>();
  for (let h = 9; h < 18; h++) hours.add(h);
  for (const s of segments) for (let h = Math.floor(s.from / 60); h < Math.ceil(s.to / 60); h++) hours.add(h);
  for (const m of marks) hours.add(Math.floor(m / 60));
  const sorted = [...hours].sort((x, y) => x - y);
  const runs: { from: number; to: number; at: number }[] = [];
  for (const h of sorted) {
    const last = runs.at(-1);
    if (last && h - last.to <= 1) last.to = h + 1; // a one-hour gap is shown, not folded
    else runs.push({ from: h, to: h + 1, at: 0 });
  }
  let at = 0;
  for (const r of runs) {
    r.at = at;
    at += r.to - r.from + FOLD;
  }
  const total = at - FOLD;
  /** Minutes → % of the track. */
  const pct = (minutes: number) => {
    const h = minutes / 60;
    const r = runs.find((x) => h <= x.to) ?? runs.at(-1)!;
    return ((r.at + Math.min(Math.max(h, r.from), r.to) - r.from) / total) * 100;
  };
  /** % of the track → minutes (a fold maps to the start of the next run). */
  const minutesAt = (ratio: number) => {
    const u = ratio * total;
    const r = runs.find((x) => u <= x.at + (x.to - x.from)) ?? runs.at(-1)!;
    return (r.from + Math.max(0, u - r.at)) * 60;
  };
  const folds = runs.slice(1).map((r, i) => ({ from: pct(runs[i]!.to * 60), to: pct(r.from * 60), label: `${runs[i]!.to % 24}h–${r.from % 24}h` }));
  // Hour marks inside each run; a run's end shows only on the last one (the next run's start sits beside it).
  const ticks = runs.flatMap((r, k) => {
    const step = r.to - r.from > 8 ? 2 : 1;
    const end = k === runs.length - 1 ? r.to : r.to - 1;
    return Array.from({ length: Math.floor((end - r.from) / step) + 1 }, (_, i) => r.from + i * step);
  });
  return { pct, minutesAt, folds, ticks };
}

function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

const range = (from: number, to: number) => `${hhmm(from)}–${hhmm(to)}`;
/** "09:00–12:15", or "22:30–now" while it runs. */
const segmentRange = (seg: Segment, now: string) => (seg.session.endedAt ? range(seg.from, seg.to) : `${hhmm(seg.from)}–${now}`);
const daySeconds = (list: Segment[]) => list.reduce((n, s) => n + (s.to - s.from) * 60, 0);
const dayLongFormat = (intl: string) => new Intl.DateTimeFormat(intl, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function useSessionsView(sessions: ActivitySession[], timeZone: string) {
  const running = sessions.some((s) => s.endedAt === null);
  // Bars and lengths read to the minute: a running session redraws every 15 s, not every second.
  const now = useNow(running ? 15_000 : 60_000);
  const segments = useMemo(() => segmentsOf(sessions, timeZone, now), [sessions, timeZone, now]);
  return { now, segments };
}

/**
 * The week as seven ribbons on one time axis: each session is a bar where it happened, overlaps
 * stack in lanes, so many clients, short calls and late nights all stay readable. Click a bar to
 * edit it, click the track to add a session there.
 */
export function WeekRibbons({ days, sessions, projects, timeZone }: { days: string[]; sessions: ActivitySession[]; projects: TimerProject[]; timeZone: string }) {
  const { t, intl } = useI18n();
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const router = useRouter();
  const [, startSaving] = useTransition();

  // Sessions being dragged, or saved and waiting for the server: shown where they were dropped.
  const [overrides, setOverrides] = useState<Record<string, { startedAt: string; endedAt: string }>>({});
  const [seen, setSeen] = useState(sessions);
  if (seen !== sessions) {
    setSeen(sessions);
    setOverrides({});
  }
  const shown = useMemo(() => sessions.map((s) => (overrides[s.id] ? { ...s, ...overrides[s.id] } : s)), [sessions, overrides]);
  const { now, segments } = useSessionsView(shown, timeZone);
  // The axis follows the stored sessions, so it holds still under a drag.
  const dragged = Object.keys(overrides).length > 0;
  const base = useMemo(() => (dragged ? segmentsOf(sessions, timeZone, now) : segments), [dragged, sessions, timeZone, now, segments]);
  const nowAt = workClock(new Date(now), timeZone);
  const { pct, minutesAt, folds, ticks } = axisOf(
    days.flatMap((d) => base.get(d) ?? []),
    days.includes(nowAt.day) ? [nowAt.minutes] : [],
  );

  const { weekday, dayNum } = useMemo(
    () => ({ weekday: new Intl.DateTimeFormat(intl, { weekday: "short", timeZone: "UTC" }), dayNum: new Intl.DateTimeFormat(intl, { day: "numeric", timeZone: "UTC" }) }),
    [intl],
  );

  // Drag a session to move it (to another day too), or its edges to change its start or end.
  type Drag = { session: ActivitySession; mode: "move" | "start" | "end"; x: number; y: number; grab: number; from: number; to: number; day: string; box: DOMRect; moved: boolean; at: { day: string; from: number; to: number } };
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const snapAt = (clientX: number, box: DOMRect) => Math.round(minutesAt(Math.min(1, Math.max(0, (clientX - box.left) / box.width))) / SNAP) * SNAP;
  // A session cut in two by the 05:00 day change is edited in the dialog.
  const split = useMemo(() => {
    const seen = new Set<string>();
    const twice = new Set<string>();
    for (const list of segments.values()) for (const seg of list) (seen.has(seg.session.id) ? twice : seen).add(seg.session.id);
    return twice;
  }, [segments]);
  const movable = (seg: Segment) => !seg.session.invoiceId && seg.session.endedAt !== null && !split.has(seg.session.id);
  const isoSpan = ({ day, from, to }: { day: string; from: number; to: number }) => {
    const span = spanFromWallClock(day, from, to, timeZone);
    return { startedAt: span.startedAt.toISOString(), endedAt: span.endedAt.toISOString() };
  };

  function grab(seg: Segment, day: string, e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (!movable(seg)) return;
    const track = e.currentTarget.closest<HTMLElement>("[data-day]");
    if (!track) return;
    const box = track.getBoundingClientRect();
    const mode = ((e.target as HTMLElement).dataset.handle as Drag["mode"] | undefined) ?? "move";
    drag.current = { session: seg.session, mode, x: e.clientX, y: e.clientY, grab: snapAt(e.clientX, box), from: seg.from, to: seg.to, day, box, moved: false, at: { day, from: seg.from, to: seg.to } };
    // Followed on the window: moved to another day, the bar is drawn anew in that row.
    const move = (ev: globalThis.PointerEvent) => pull(ev);
    const end = (ev: globalThis.PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (ev.type === "pointercancel") {
        drag.current = null;
        setDragging(null);
        setOverrides((o) => withoutKey(o, seg.session.id));
      } else drop();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }
  function pull(e: { clientX: number; clientY: number }) {
    const g = drag.current;
    if (!g) return;
    if (!g.moved && Math.abs(e.clientX - g.x) < 4 && Math.abs(e.clientY - g.y) < 4) return;
    if (!g.moved) setDragging(g.session.id);
    g.moved = true;
    const m = snapAt(e.clientX, g.box);
    const min = DAY_START;
    const max = DAY_START + 1440;
    let { from, to } = g;
    let day = g.at.day;
    if (g.mode === "move") {
      const length = g.to - g.from;
      from = Math.min(Math.max(g.from + m - g.grab, min), max - length);
      to = from + length;
      const row = document.elementsFromPoint(e.clientX, e.clientY).find((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.day);
      if (row) day = row.dataset.day!;
    } else if (g.mode === "start") from = Math.max(min, Math.min(m, g.to - SNAP));
    else to = Math.min(max, Math.max(m, g.from + SNAP));
    // Most moves stay within the same quarter hour: nothing to redraw.
    if (day === g.at.day && from === g.at.from && to === g.at.to) return;
    g.at = { day, from, to };
    const s = g.session;
    setOverrides((o) => ({ ...o, [s.id]: isoSpan(g.at) }));
  }
  function drop() {
    const g = drag.current;
    drag.current = null;
    setDragging(null);
    if (!g) return;
    const s = g.session;
    if (!g.moved) return setDraft({ session: s });
    if (g.at.day === g.day && g.at.from === g.from && g.at.to === g.to) return setOverrides((o) => withoutKey(o, s.id));
    const save = (startedAt: string, endedAt: string) => saveEntryAction(s.id, { projectId: s.projectId, title: s.title, startedAt, endedAt, billable: s.billable });
    const next = isoSpan(g.at);
    startSaving(async () => {
      const result = await save(next.startedAt, next.endedAt);
      if (!result.ok) {
        setOverrides((o) => withoutKey(o, s.id));
        return void toast.error(result.error);
      }
      toast.success(t("time-entry-moved"), {
        action: {
          label: t("action-undo"),
          onClick: () =>
            void save(s.startedAt, s.endedAt!).then((undo) => {
              if (!undo.ok) toast.error(undo.error);
              router.refresh();
            }),
        },
      });
      router.refresh();
    });
  }

  // Press on a day's track and drag to draw a session; a plain click drafts an hour from there.
  const [drawing, setDrawing] = useState<{ day: string; anchor: number; at: number } | null>(null);
  const minuteAt = (e: PointerEvent<HTMLDivElement>) => snapAt(e.clientX, e.currentTarget.getBoundingClientRect());
  function startDraw(day: string, e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const m = minuteAt(e);
    setDrawing({ day, anchor: m, at: m });
  }
  function endDraw() {
    if (!drawing) return;
    const from = Math.min(drawing.anchor, drawing.at);
    const to = drawing.anchor === drawing.at ? from + 60 : Math.max(drawing.anchor, drawing.at);
    setDrawing(null);
    // Past midnight (minutes ≥ 1440) is the next calendar day.
    const next = from >= 1440;
    setDraft({ day: next ? addDays(drawing.day, 1) : drawing.day, minutes: from % 1440, endMinutes: to % 1440, projectId: projects[0]?.id });
  }

  return (
    <div className="@container flex flex-col">
      {/* Time axis */}
      <div className="grid grid-cols-[64px_1fr_56px] gap-3 pb-1.5">
        <span />
        <div className="relative h-4">
          {ticks.map((h, i) => (
            <span key={h} className={cn("num absolute -translate-x-1/2 text-caption text-faint first:translate-x-0 last:-translate-x-full", i % 2 === 1 && i !== ticks.length - 1 && "@max-xl:hidden")} style={{ left: `${pct(h * 60)}%` }}>
              {String(h % 24).padStart(2, "0")}h
            </span>
          ))}
        </div>
        <span />
      </div>

      {days.map((d) => {
        const list = segments.get(d) ?? [];
        const lanes = Math.max(1, ...list.map((s) => s.lane + 1));
        const seconds = daySeconds(list);
        // The working day of now (after midnight, still the evening before).
        const isToday = d === nowAt.day;
        const date = new Date(`${d}T00:00:00Z`);
        const weekend = [0, 6].includes(date.getUTCDay());
        return (
          <div key={d} className="grid grid-cols-[64px_1fr_56px] items-center gap-3 border-t border-dashed py-1.5 first-of-type:border-t-0">
            <span className={cn("text-small leading-tight", isToday ? "font-semibold text-foreground" : weekend ? "text-faint" : "text-muted-foreground")}>
              <span className="first-letter:uppercase">{weekday.format(date).replace(".", "")}</span>{" "}
              <span className="num">{dayNum.format(date)}</span>
            </span>
            <div
              role="presentation"
              data-day={d}
              onPointerDown={(e) => startDraw(d, e)}
              onPointerMove={(e) => {
                if (drawing?.day !== d) return;
                const at = minuteAt(e);
                if (at !== drawing.at) setDrawing({ ...drawing, at });
              }}
              onPointerUp={endDraw}
              onPointerCancel={() => setDrawing(null)}
              className={cn("group/track relative cursor-crosshair touch-pan-y rounded-md transition-colors select-none hover:bg-accent/60", isToday ? "bg-accent/50" : "bg-muted/40")}
              style={{ height: lanes * LANE + 6 }}
            >
              {ticks.slice(1, -1).map((h) => (
                <span key={h} className="pointer-events-none absolute inset-y-1 w-px bg-border/70" style={{ left: `${pct(h * 60)}%` }} />
              ))}
              {folds.map((f) => (
                <span key={f.label} className="pointer-events-none absolute inset-y-0 border-x border-dashed border-border bg-background" style={{ left: `${f.from}%`, width: `${f.to - f.from}%` }} />
              ))}
              {drawing?.day === d && drawing.at !== drawing.anchor && (
                <span
                  className="pointer-events-none absolute inset-y-0.5 z-20 flex items-center justify-center rounded-sm border border-dashed border-ring bg-ring/15 text-caption font-medium whitespace-nowrap text-foreground"
                  style={{ left: `${pct(Math.min(drawing.anchor, drawing.at))}%`, width: `${pct(Math.max(drawing.anchor, drawing.at)) - pct(Math.min(drawing.anchor, drawing.at))}%` }}
                >
                  <span className="num rounded-sm bg-popover px-1 shadow-control">
                    {range(Math.min(drawing.anchor, drawing.at), Math.max(drawing.anchor, drawing.at))}
                  </span>
                </span>
              )}
              {d === nowAt.day && (
                <span className="pointer-events-none absolute -inset-y-0.5 z-10 w-0.5 rounded-full bg-bad" style={{ left: `${pct(nowAt.minutes)}%` }} />
              )}
              {list.map((seg) => {
                const s = seg.session;
                const tone = projectTone(s.color);
                const canMove = movable(seg);
                const active = dragging === s.id;
                return (
                  <Tooltip key={`${s.id}-${d}`} open={dragging ? false : undefined}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onPointerDown={(e) => grab(seg, d, e)}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Pointer clicks are handled on release; this is the keyboard's Enter or Space.
                          if (e.detail === 0 || !canMove) setDraft({ session: s });
                        }}
                        className={cn(
                          "group/bar absolute flex touch-none items-center overflow-hidden rounded-sm text-left @xl:pr-1.5 @xl:pl-2 text-caption leading-none font-medium whitespace-nowrap transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                          tone.fill,
                          canMove && "cursor-grab",
                          active && "z-30 cursor-grabbing shadow-pop ring-1 ring-ring/50",
                          !s.billable && "opacity-60",
                        )}
                        style={{ left: `${pct(seg.from)}%`, width: `max(4px, ${pct(seg.to) - pct(seg.from)}%)`, maxWidth: `${100 - pct(seg.from)}%`, top: 3 + seg.lane * LANE, height: LANE - 4 }}
                      >
                        <span className={cn("absolute inset-y-0 left-0 w-[3px]", tone.dot)} aria-hidden />
                        <span className="hidden truncate @xl:inline">{active ? range(seg.from, seg.to) : s.title || s.projectName}</span>
                        {canMove && (
                          <>
                            <span data-handle="start" className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize" aria-hidden />
                            <span data-handle="end" className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize rounded-r-sm group-hover/bar:bg-foreground/10" aria-hidden />
                          </>
                        )}
                        {s.endedAt === null && <span className={cn("absolute top-1/2 right-1 size-1.5 -translate-y-1/2 animate-pulse rounded-full", tone.dot)} />}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="flex flex-col gap-0.5">
                      <span className="font-medium">{s.title || s.projectName}</span>
                      <span className="opacity-80">
                        {s.projectName} · {s.clientName}
                      </span>
                      <span className="num opacity-80">
                        {segmentRange(seg, t("time-entry-now"))} · {durationLabel((seg.to - seg.from) * 60)}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
            <span className={cn("num text-right text-small", seconds ? "font-medium text-foreground" : "text-faint")}>{seconds ? durationLabel(seconds) : "–"}</span>
          </div>
        );
      })}
      <EntryDialog draft={draft} onClose={() => setDraft(null)} projects={projects} timeZone={timeZone} />
    </div>
  );
}

type MonthDay = { day: string; seconds: number; projects: { id: string; name: string; clientName: string; color: string; seconds: number }[] };

/**
 * The month as a calendar: in each day, a column as tall as the hours worked, stacked by project
 * in their colours; hover for the detail, click to open the week. Weeks are totalled on the right
 * and the month's projects are listed underneath.
 */
export function MonthHeatmap({ month, today, days }: { month: string; today: string; days: MonthDay[] }) {
  const { t, intl } = useI18n();
  const byDay = new Map(days.map((d) => [d.day, d]));
  const first = new Date(`${month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const short = new Intl.DateTimeFormat(intl, { weekday: "short", timeZone: "UTC" });
  const weekdays = Array.from({ length: 7 }, (_, i) => short.format(new Date(Date.UTC(2026, 0, 5 + i))).replace(".", ""));
  const dayLong = dayLongFormat(intl);
  // Column heights against a full day (8 h) or the month's longest, whichever is more.
  const scale = Math.max(8 * 3600, ...days.map((d) => d.seconds));

  const legend = new Map<string, { name: string; clientName: string; color: string; seconds: number }>();
  for (const d of days) for (const p of d.projects) {
    const l = legend.get(p.id);
    if (l) l.seconds += p.seconds;
    else legend.set(p.id, { ...p });
  }

  return (
    <div className="@container flex flex-col gap-4">
      <div className="grid grid-cols-[repeat(7,minmax(0,1fr))_40px] gap-1 @lg:grid-cols-[repeat(7,minmax(0,1fr))_56px] @lg:gap-1.5">
        {weekdays.map((w) => (
          <span key={w} className="px-1 text-caption text-faint first-letter:uppercase">
            {w}
          </span>
        ))}
        <span className="text-right text-caption text-faint">{t("time-month-week")}</span>
        {weeks.map((week, i) => {
          const total = week.reduce((n, d) => n + (d ? (byDay.get(d)?.seconds ?? 0) : 0), 0);
          const anchor = week.find(Boolean)!;
          return [
            ...week.map((day, j) => {
              if (!day) return <span key={`blank-${i}-${j}`} />;
              const data = byDay.get(day);
              const weekend = j >= 5;
              const cell = (
                <Link
                  href={`/time?view=week&date=${day}`}
                  className={cn(
                    "relative flex h-20 flex-col overflow-hidden rounded-md border p-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none @lg:h-24",
                    data ? "bg-card hover:bg-accent/60" : weekend ? "border-transparent bg-muted/25" : "border-transparent bg-muted/50 hover:bg-accent/60",
                    day === today && "border-ring",
                    day > today && "border-dashed bg-transparent",
                  )}
                >
                  <span className="relative z-10 flex flex-col items-start @lg:flex-row @lg:items-baseline @lg:justify-between @lg:gap-1">
                    <span className={cn("num text-caption", day === today ? "font-semibold text-foreground" : "text-muted-foreground")}>{Number(day.slice(8))}</span>
                    {data && (
                      <span className="num text-caption font-semibold whitespace-nowrap text-foreground @lg:text-small">
                        {/* Whole hours where the cell is narrow. */}
                        <span className="@lg:hidden">{Math.round(data.seconds / 3600)} h</span>
                        <span className="hidden @lg:inline">{durationLabel(data.seconds)}</span>
                      </span>
                    )}
                  </span>
                  {data && (
                    <span className="absolute inset-x-1.5 bottom-1.5 flex flex-col-reverse overflow-hidden rounded-sm" style={{ height: `calc(${Math.min(1, data.seconds / scale)} * (100% - 26px))` }} aria-hidden>
                      {data.projects.map((p) => (
                        <span key={p.id} className={cn("w-full border-t border-card first:border-t-0", projectTone(p.color).dot)} style={{ height: `${(p.seconds / data.seconds) * 100}%` }} />
                      ))}
                    </span>
                  )}
                </Link>
              );
              if (!data) return <div key={day}>{cell}</div>;
              return (
                <Tooltip key={day}>
                  <TooltipTrigger asChild>{cell}</TooltipTrigger>
                  <TooltipContent side="top" className="flex min-w-64 max-w-80 flex-col gap-1.5 py-2">
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="font-medium first-letter:uppercase">{dayLong.format(new Date(`${day}T00:00:00Z`))}</span>
                      <span className="num font-semibold">{durationLabel(data.seconds)}</span>
                    </span>
                    {data.projects.map((p) => (
                      <span key={p.id} className="flex items-center gap-2">
                        <span className={cn("size-2 shrink-0 rounded-full", projectTone(p.color).dot)} />
                        <span className="min-w-0 flex-1 truncate">
                          {p.name} <span className="opacity-60">· {p.clientName}</span>
                        </span>
                        <span className="num opacity-80">{durationLabel(p.seconds)}</span>
                      </span>
                    ))}
                    <span className="pt-0.5 opacity-60">{t("time-month-open-week")}</span>
                  </TooltipContent>
                </Tooltip>
              );
            }),
            <Link
              key={`week-${i}`}
              href={`/time?view=week&date=${anchor}`}
              className={cn("num flex h-20 items-center justify-end rounded-md pr-1 text-small whitespace-nowrap transition-colors hover:text-foreground @lg:h-24", total ? "font-medium text-foreground" : "text-faint")}
            >
              {total ? durationLabel(total) : "–"}
            </Link>,
          ];
        })}
      </div>
      {legend.size > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {[...legend.entries()]
            .sort((a, b) => b[1].seconds - a[1].seconds)
            .map(([id, p]) => (
              <li key={id} className="flex items-center gap-1.5 text-meta text-muted-foreground">
                <span className={cn("size-2 rounded-full", projectTone(p.color).dot)} />
                <span className="text-foreground">{p.name}</span> {p.clientName}
                <span className="num text-faint">{durationLabel(p.seconds)}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

/** Every session of the period by day, most useful facts on one line; click to edit. */
/** `recent`: newest day first, the last 7 days with a button for the rest (a month is long). */
export function SessionList({ sessions, projects, timeZone, recent = false }: { sessions: ActivitySession[]; projects: TimerProject[]; timeZone: string; recent?: boolean }) {
  const { t, intl } = useI18n();
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [all, setAll] = useState(false);
  const { segments } = useSessionsView(sessions, timeZone);
  const days = [...segments.keys()].sort();
  if (recent) days.reverse();
  const shown = recent && !all ? days.slice(0, 7) : days;
  const dayLong = useMemo(() => dayLongFormat(intl), [intl]);

  return (
    <div className="flex flex-col gap-5">
      {shown.map((d) => {
        const list = segments.get(d)!;
        const seconds = daySeconds(list);
        return (
          <section key={d}>
            <div className="flex items-baseline justify-between border-b pb-1.5">
              <h3 className="text-small font-medium text-foreground first-letter:uppercase">{dayLong.format(new Date(`${d}T00:00:00Z`))}</h3>
              <span className="num text-small font-medium text-muted-foreground">{durationLabel(seconds)}</span>
            </div>
            <ul>
              {list.map((seg) => {
                const s = seg.session;
                return (
                  <li key={`${s.id}-${d}`}>
                    <button
                      type="button"
                      onClick={() => setDraft({ session: s })}
                      className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-md px-1.5 py-2 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none @2xl:grid-cols-[92px_auto_1fr_auto_52px]"
                    >
                      <span className="num hidden text-meta text-muted-foreground @2xl:block">
                        {segmentRange(seg, t("time-entry-now"))}
                      </span>
                      <span className={cn("size-2 rounded-full", projectTone(s.color).dot)} />
                      <span className="min-w-0">
                        <span className={cn("block truncate text-control", s.title ? "text-foreground" : "text-muted-foreground")}>{s.title || t("timer-untitled")}</span>
                        <span className="block truncate text-meta text-muted-foreground">
                          {s.projectName} · {s.clientName}
                          <span className="num @2xl:hidden">
                            {" · "}
                            {segmentRange(seg, t("time-entry-now"))}
                          </span>
                        </span>
                      </span>
                      <span className="hidden @2xl:block">
                        {s.invoiceState === "issued" ? (
                          <span className="inline-flex items-center gap-1 text-meta text-ok">
                            <Check className="size-3" /> {t("time-session-invoiced")}
                          </span>
                        ) : s.invoiceState === "draft" ? (
                          <span className="inline-flex items-center gap-1 text-meta text-muted-foreground">
                            <FileText className="size-3" /> {t("time-session-draft")}
                          </span>
                        ) : !s.billable ? (
                          <span className="text-meta text-faint">{t("time-project-not-billable")}</span>
                        ) : null}
                      </span>
                      <span className="num text-right text-small font-medium">{durationLabel((seg.to - seg.from) * 60)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {shown.length < days.length && (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setAll(true)}>
          {t("time-sessions-more", { count: days.length - shown.length })}
        </Button>
      )}
      <EntryDialog draft={draft} onClose={() => setDraft(null)} projects={projects} timeZone={timeZone} />
    </div>
  );
}

/** "Add a session": today (or the period's first day) at the next quarter hour before now. */
export function AddSessionButton({ day, projects, timeZone }: { day: string; projects: TimerProject[]; timeZone: string }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          const minutes = wallClock(new Date(), timeZone).minutes;
          setDraft({ day, minutes: Math.max(0, Math.floor((minutes - 60) / SNAP) * SNAP), projectId: projects[0]?.id });
        }}
      >
        <Plus /> {t("time-add-session")}
      </Button>
      <EntryDialog draft={draft} onClose={() => setDraft(null)} projects={projects} timeZone={timeZone} />
    </>
  );
}
