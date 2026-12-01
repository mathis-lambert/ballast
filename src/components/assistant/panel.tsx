"use client";

import { getToolOrDynamicToolName, isToolUIPart, type UIMessage } from "ai";
import { ArrowUp, CircleAlert, RotateCcw, ShieldCheck, Square, SquarePen, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "@/components/app/actions/icon-button";
import { frameClass } from "@/components/app/layout/styles";
import { TextLink } from "@/components/app/navigation/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@/components/ui/input-group";
import { ASSISTANT_NAME, pageSubject } from "@/core/agent";
import { useI18n } from "@/i18n/client";
import type { Translate } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { useAssistant, useAssistantChat } from "./assistant";
import { AgentMark, toolLabel } from "./identity";
import { Message } from "./message";

/**
 * Tally's panel, a tile of the shell. From `dock:` it sits in the shell's last column (the page
 * narrows to make room, see AppShell); below, it floats over the page.
 * Once mounted it stays so closing slides it out the way it came in: `data-open` drives a
 * translate + opacity transition, and `visibility` (transitioned too) only flips to hidden once
 * the slide has finished. Closed, it is `inert`.
 */
export function Panel() {
  const { open, setOpen, ask, busy, info } = useAssistant();
  const { t } = useI18n();
  const chat = useAssistantChat();
  const { messages, status, error, sendMessage, addToolApprovalResponse } = chat;
  const textarea = useRef<HTMLTextAreaElement>(null);
  const reply = useCallback((text: string) => void sendMessage({ text }), [sendMessage]);

  useEffect(() => {
    if (open) textarea.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <aside
      aria-label={ASSISTANT_NAME}
      data-open={open}
      inert={!open}
      className={cn(
        frameClass,
        "fixed inset-y-0 right-0 z-50 flex w-full flex-col shadow-pop max-sm:rounded-none sm:inset-y-(--shell-gap) sm:right-(--shell-gap) sm:w-(--assistant-w) dock:z-30 dock:shadow-card",
        // Off-screen to the right as it enters (`starting:`) and once closed.
        "transition-[translate,opacity,visibility] duration-300 ease-shell starting:translate-x-[calc(100%+var(--shell-gap)*2)] starting:opacity-0",
        "data-[open=false]:invisible data-[open=false]:translate-x-[calc(100%+var(--shell-gap)*2)] data-[open=false]:opacity-0 data-[open=false]:duration-200 data-[open=false]:ease-in",
      )}
    >
      <header className="flex h-(--shell-header-h) shrink-0 items-center justify-between gap-2 px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <AgentMark busy={busy} />
          <div className="min-w-0 leading-tight">
            <p className="text-body font-semibold">{ASSISTANT_NAME}</p>
            <p className="truncate text-caption text-muted-foreground" aria-live="polite">
              {activityOf(t, status, messages) ?? (info.enabled ? info.model : t("assistant-not-set-up"))}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {messages.length > 0 && (
            <IconButton label={t("assistant-new-conversation")} onClick={() => chat.setMessages([])} disabled={busy}>
              <SquarePen />
            </IconButton>
          )}
          <IconButton label={t("assistant-close")} onClick={() => setOpen(false)}>
            <X />
          </IconButton>
        </div>
      </header>

      <Thread messages={messages} status={status}>
        {!info.enabled ? (
          <NotConfigured />
        ) : messages.length === 0 ? (
          <Welcome onPick={ask} />
        ) : (
          <div className="flex flex-col gap-6">
            {messages.map((m) => (
              <Message key={m.id} message={m} today={info.today} onReply={reply} onApprove={addToolApprovalResponse} />
            ))}
            {status === "submitted" && <Typing />}
            {error && (
              <Alert variant="bad">
                <CircleAlert />
                <span className="col-start-2 flex items-start justify-between gap-3">
                  <span>{error.message || t("assistant-error")}</span>
                  <Button
                    variant="link"
                    size="inline"
                    className="text-bad"
                    onClick={() => {
                      chat.clearError();
                      void chat.regenerate();
                    }}
                  >
                    <RotateCcw /> {t("action-retry")}
                  </Button>
                </span>
              </Alert>
            )}
          </div>
        )}
      </Thread>

      {info.enabled && <Composer ref={textarea} busy={busy} onSend={ask} onStop={() => void chat.stop()} />}
    </aside>
  );
}

/** Scrolls with new content only while the reader is already at the bottom. */
function Thread({ messages, status, children }: { messages: UIMessage[]; status: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, status]);
  return (
    <div
      ref={ref}
      onScroll={(e) => {
        const el = e.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
      }}
      className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-2 [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-20px),transparent)]"
    >
      {children}
    </div>
  );
}

function Typing() {
  return (
    <div className="flex gap-1 py-1" aria-hidden>
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1.5 animate-pulse rounded-full bg-faint" style={{ animationDelay: `${d}ms` }} />
      ))}
    </div>
  );
}

function Composer({ ref, busy, onSend, onStop }: { ref: React.Ref<HTMLTextAreaElement>; busy: boolean; onSend: (text: string) => void; onStop: () => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const submit = () => {
    if (busy || !input.trim()) return;
    onSend(input);
    setInput("");
  };
  return (
    <form
      className="shrink-0 px-3 pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <InputGroup className="h-auto flex-col items-stretch rounded-2xl bg-background shadow-control">
        <InputGroupTextarea
          ref={ref}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder={t("assistant-composer.placeholder")}
          aria-label={t("assistant-composer")}
          className="max-h-48 min-h-11 px-3.5 pt-3 pb-0 text-body leading-6"
        />
        <InputGroupAddon align="block-end" className="justify-end px-2 pb-2 pt-0">
          {busy ? (
            <IconButton label={t("assistant-stop")} variant="default" className="rounded-full" onClick={onStop}>
              <Square className="size-3 fill-current" />
            </IconButton>
          ) : (
            <IconButton label={t("assistant-send")} variant="default" className="rounded-full" type="submit" disabled={!input.trim()}>
              <ArrowUp />
            </IconButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

/** The panel's opening screen: Tally's mark, a title, then what fits the situation. */
function Intro({ title, muted, children }: { title: string; muted?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pt-4 text-control">
      <AgentMark className={cn("size-10 rounded-xl", muted && "opacity-60")} />
      <p className="text-lead font-semibold tracking-[-0.01em]">{title}</p>
      {children}
    </div>
  );
}

function Welcome({ onPick }: { onPick: (text: string) => void }) {
  const { t } = useI18n();
  const { hello, items } = startersFor(t, usePathname());
  return (
    <Intro title={t("assistant-hello")}>
      <p className="-mt-3 text-muted-foreground">{hello}</p>
      <div className="flex flex-col gap-1.5">
        {items.map((s) => (
          <Button key={s} variant="outline" onClick={() => onPick(s)} className="h-auto justify-start whitespace-normal px-3 py-2 text-left font-normal text-soft-foreground hover:text-foreground">
            {s}
          </Button>
        ))}
      </div>
      <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0" /> {t("assistant-safety")}
      </p>
    </Intro>
  );
}

function NotConfigured() {
  const { t } = useI18n();
  return (
    <Intro title={t("assistant-setup-title")} muted>
      <p className="text-muted-foreground">{t("assistant-setup-intro")}</p>
      <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-caption leading-relaxed text-soft-foreground">
        {`AI_API_KEY=sk-or-…            # OpenRouter key
AI_MODEL=anthropic/claude-sonnet-5.5
# AI_BASE_URL=https://openrouter.ai/api/v1`}
      </pre>
      <p className="text-muted-foreground">
        {t("assistant-setup-privacy")}{" "}
        <TextLink href="/settings?tab=agents" variant="brand" className="inline">
          {t("assistant-setup-link")}
        </TextLink>
        .
      </p>
    </Intro>
  );
}

/** One line for the header while a turn runs: the tool at work, or "Writing…" / "Thinking…". */
export function activityOf(t: Translate, status: string, messages: UIMessage[]): string | null {
  if (status === "submitted") return t("assistant-thinking");
  if (status !== "streaming") return null;
  const last = messages.at(-1);
  const part = last?.role === "assistant" ? last.parts.at(-1) : undefined;
  if (part && isToolUIPart(part) && (part.state === "input-streaming" || part.state === "input-available")) return t("assistant-tool-running", { tool: toolLabel(t, getToolOrDynamicToolName(part), false) });
  if (part?.type === "text") return t("assistant-writing");
  return t("assistant-thinking");
}

/** Opening line and starters, depending on the page the panel is opened from. Starters are sent as they read, in the interface's language. */
export function startersFor(t: Translate, path: string): { hello: string; items: string[] } {
  const subject = pageSubject(path);
  if (subject?.kind === "invoice")
    return { hello: t("assistant-hello-invoice"), items: [t("assistant-starter-invoice-paid"), t("assistant-starter-invoice-reminder"), t("assistant-starter-invoice-credit")] };
  if (subject?.kind === "client")
    return { hello: t("assistant-hello-client"), items: [t("assistant-starter-client-owes"), t("assistant-starter-client-invoice"), t("assistant-starter-client-vat")] };
  if (path.startsWith("/revenue")) return { hello: t("assistant-hello-revenue"), items: [t("assistant-starter-urssaf"), t("assistant-starter-year-months"), t("assistant-starter-franchise")] };
  if (path.startsWith("/compliance")) return { hello: t("assistant-hello-compliance"), items: [t("assistant-starter-file-now"), t("assistant-starter-des"), t("assistant-starter-vat-check")] };
  if (path.startsWith("/invoices")) return { hello: t("assistant-hello-invoices"), items: [t("assistant-starter-unpaid"), t("assistant-starter-main-client"), t("assistant-starter-awaiting")] };
  return {
    hello: t("assistant-hello-overview"),
    items: [t("assistant-starter-main-client"), t("assistant-starter-unpaid"), t("assistant-starter-year"), t("assistant-starter-declare")],
  };
}
