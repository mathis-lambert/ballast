"use client";

/**
 * Tally's state: the conversation, whether the panel is open, and how to ask. The shell
 * (`AppShell`) decides where the panel goes; entry points (sidebar, palette, overview) use
 * `useAssistant()`. The chat itself sits in its own context so that streaming updates only
 * re-render the panel, not every entry point.
 */
import { BRAND } from "@/core/brand";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolOrDynamicToolName, isToolUIPart, lastAssistantMessageIsCompleteWithApprovalResponses, type UIMessage } from "ai";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { changesData } from "@/core/agent";
import { useI18n } from "@/i18n/client";
import { AgentMark } from "./identity";

interface AssistantInfo {
  enabled: boolean;
  model: string;
  /** Today in the business time zone, for "due in 3 days" in blocks. */
  today: string;
}

export type Chat = ReturnType<typeof useChat>;

interface AssistantApi {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Opens the panel and sends `text`, unless a turn is already running. */
  ask: (text: string) => void;
  busy: boolean;
  info: AssistantInfo;
}

const AssistantContext = createContext<AssistantApi | null>(null);
const ChatContext = createContext<Chat | null>(null);

export function useAssistant(): AssistantApi {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error("useAssistant needs AssistantProvider");
  return ctx;
}

export function useAssistantChat(): Chat {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useAssistantChat needs AssistantProvider");
  return ctx;
}

/** The conversation survives navigation and reloads within the tab, not beyond. */
const STORAGE_KEY = `${BRAND.slug}.assistant`;

function savedConversation(): UIMessage[] | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    return Array.isArray(saved) ? (saved as UIMessage[]) : undefined;
  } catch {
    return undefined;
  }
}

const changedData = (m: UIMessage) => m.parts.some((p) => isToolUIPart(p) && p.state === "output-available" && changesData(getToolOrDynamicToolName(p)));

export function AssistantProvider({ info, children }: { info: AssistantInfo; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [initial] = useState(savedConversation);
  const chat = useChat({
    // The server adds the current page (and the invoice or client it shows) to the instructions.
    transport: new DefaultChatTransport({ api: "/api/assistant", body: () => ({ page: window.location.pathname }) }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    throttle: 40,
    messages: initial,
    // Pages only need fresh data when a tool changed some.
    onFinish: ({ message }) => {
      if (changedData(message)) router.refresh();
    },
  });

  const { messages, status, sendMessage } = chat;
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (busy) return;
    try {
      if (messages.length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, [messages, busy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape" && open && !e.defaultPrevented) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = useCallback(
    (text: string) => {
      setOpen(true);
      if (info.enabled && text.trim() && !busy) void sendMessage({ text });
    },
    [sendMessage, info.enabled, busy],
  );

  const api = useMemo(() => ({ open, setOpen, ask, busy, info }), [open, ask, busy, info]);

  return (
    <AssistantContext.Provider value={api}>
      <ChatContext.Provider value={chat}>{children}</ChatContext.Provider>
    </AssistantContext.Provider>
  );
}

/** Inline prompt on the overview: type a request, it opens in the panel. */
export function AskBar() {
  const { ask, info } = useAssistant();
  const { t } = useI18n();
  const [value, setValue] = useState("");
  if (!info.enabled) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        ask(value);
        setValue("");
      }}
      className="mb-10"
    >
      <InputGroup className="h-11 rounded-xl">
        <InputGroupAddon className="pl-2.5">
          <AgentMark className="size-6 rounded-md" />
        </InputGroupAddon>
        <InputGroupInput
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("assistant-ask-bar.placeholder")}
          aria-label={t("assistant-ask")}
          className="text-body"
        />
        <InputGroupAddon align="inline-end" className="pr-3.5">
          <Kbd>↵</Kbd>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
