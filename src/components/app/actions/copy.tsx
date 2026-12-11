"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

function useCopy(timeout = 1400) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(
    async (text: string) => {
      // No Clipboard API outside secure contexts (e.g. the dev server opened by its LAN address).
      const ok = navigator.clipboard
        ? await navigator.clipboard.writeText(text).then(
            () => true,
            () => false,
          )
        : false;
      setState(ok ? "copied" : "failed");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), timeout);
    },
    [timeout],
  );
  /** Announces the result to screen readers. */
  const status = (
    <span aria-live="polite" className="sr-only">
      {state === "copied" ? t("action-copied") : state === "failed" ? t("action-copy-failed") : ""}
    </span>
  );
  return { state, copy, status, t };
}

/**
 * A value you click to copy: the text is the target, a small icon says it's copyable, and it
 * confirms in place. Use for figures and identifiers to paste elsewhere (VAT numbers, amounts…).
 */
export function CopyValue({ value, children, label, className, numeric = true }: { value: string; children?: ReactNode; label?: string; className?: string; numeric?: boolean }) {
  const { state, copy, status, t } = useCopy();
  return (
    <Button
      variant="ghost"
      size="inline"
      onClick={() => copy(value)}
      title={state === "idle" ? t("action-copy-value", { label: label ?? value }) : undefined}
      aria-label={t("action-copy-value", { label: label ?? value })}
      className={cn("group/copy max-w-[calc(100%+0.75rem)] justify-start text-inherit hover:text-inherit", state === "copied" && "bg-ok-soft hover:bg-ok-soft", className)}
    >
      {/* A long value (an email in a narrow column) ends in "…"; the tooltip and the copy keep all of it. The
          max width adds back the 0.375rem the inline size reaches past each side of its text. */}
      <span className={cn("min-w-0 truncate", numeric && "num")}>{children ?? value}</span>
      {state === "copied" ? (
        <Check className="size-3.5 text-ok" strokeWidth={2.4} aria-hidden />
      ) : (
        <Copy className="size-3.5 text-faint opacity-60 transition-opacity group-hover/copy:text-soft-foreground group-hover/copy:opacity-100 group-focus-visible/copy:opacity-100" aria-hidden />
      )}
      {status}
    </Button>
  );
}

/** Icon-only copy button, for code and long values shown in a box. */
export function CopyIconButton({ value, label: given, className }: { value: string; label?: string; className?: string }) {
  const { state, copy, status, t } = useCopy();
  const label = given ?? t("action-copy");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => copy(value)} aria-label={label} className={cn(state === "copied" && "text-ok hover:text-ok", className)}>
          {state === "copied" ? <Check strokeWidth={2.4} /> : <Copy />}
          {status}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{state === "copied" ? t("action-copied") : label}</TooltipContent>
    </Tooltip>
  );
}

/** A labelled copy button, for copying a whole block of text as an action. */
export function CopyButton({ value, label }: { value: string; label?: string }) {
  const { state, copy, t } = useCopy();
  return (
    <Button size="sm" variant="secondary" onClick={() => copy(value)}>
      {state === "copied" ? <Check className="text-ok" /> : <Copy />}
      {state === "copied" ? t("action-copied") : state === "failed" ? t("action-copy-failed") : (label ?? t("action-copy"))}
    </Button>
  );
}

/** Code or a secret on a muted bar, with its copy button: a URL, a command, a config, a token. */
export function CopyCode({ value, label, multiline = false }: { value: string; label?: string; multiline?: boolean }) {
  return (
    <div className={cn("flex w-full gap-1 rounded-md bg-muted py-1 pr-1 pl-2.5", multiline ? "items-start" : "items-center")}>
      <code className={cn("min-w-0 flex-1 font-mono text-caption text-soft-foreground", multiline ? "overflow-x-auto py-1 whitespace-pre" : "truncate")}>{value}</code>
      <CopyIconButton value={value} label={label} />
    </div>
  );
}
