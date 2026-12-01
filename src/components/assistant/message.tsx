"use client";

import { getToolOrDynamicToolName, isToolUIPart, type UIMessage } from "ai";
import { Check, CircleAlert, ShieldCheck, X, type LucideIcon } from "lucide-react";
import { memo, useEffect, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { invoiceSummaryAction } from "@/app/(app)/invoices/actions";
import { IconTile } from "@/components/app/identity/icon-tile";
import { boxClass } from "@/components/app/layout/styles";
import { TextLink } from "@/components/app/navigation/text-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatDate, isIsoDate } from "@/core/dates";
import { formatMoney } from "@/core/money";
import { useI18n } from "@/i18n/client";
import type { Translate } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import type { ShowInput, ShowOutput } from "@/server/agent/ui";
import type { Chat } from "./assistant";
import { ShowBlocks } from "./blocks";
import { toolLabel } from "./identity";

type ToolPart = Extract<UIMessage["parts"][number], { toolCallId: string }>;
type Approve = Chat["addToolApprovalResponse"];

/**
 * One message. Assistant messages read as a flow: text and a quiet trail of tool calls, then the
 * blocks of `show`, always last so words written after the call still read first.
 * Callbacks must be stable: earlier messages don't re-render while the last one streams.
 */
export const Message = memo(function Message({ message, today, onReply, onApprove }: { message: UIMessage; today: string; onReply: (text: string) => void; onApprove: Approve }) {
  if (message.role === "user") {
    const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    return <div className="ml-10 self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-muted px-3.5 py-2 text-body leading-relaxed">{text}</div>;
  }

  const out: ReactNode[] = [];
  const blocks: ReactNode[] = [];
  let trail: ToolPart[] = [];
  const flush = () => {
    if (trail.length) out.push(<Trail key={`trail-${out.length}`} parts={trail} />);
    trail = [];
  };
  message.parts.forEach((part, i) => {
    if (part.type === "text") {
      flush();
      if (part.text) out.push(<Markdown key={i} text={part.text} />);
      return;
    }
    if (!isToolUIPart(part)) return;
    const name = getToolOrDynamicToolName(part);
    if (name === "show") {
      blocks.push(
        <ShowBlocks
          key={part.toolCallId}
          input={part.input as Partial<ShowInput> | undefined}
          output={part.state === "output-available" ? (part.output as ShowOutput) : undefined}
          onReply={onReply}
          today={today}
        />,
      );
      return;
    }
    if (part.state === "approval-requested") {
      flush();
      out.push(<ApprovalCard key={part.toolCallId} name={name} input={part.input as Record<string, unknown>} approvalId={part.approval.id} onApprove={onApprove} />);
      return;
    }
    trail.push(part);
  });
  flush();
  return <div className="flex flex-col gap-2.5">{[...out, ...blocks]}</div>;
});

const TRAIL: Partial<Record<ToolPart["state"], { Icon: LucideIcon; className: string; text: (t: Translate, name: string, part: ToolPart) => string }>> = {
  "output-available": { Icon: Check, className: "text-ok", text: (t, name) => toolLabel(t, name, true) },
  "output-error": { Icon: CircleAlert, className: "text-bad", text: (t, name, part) => t("assistant-tool-failed", { tool: toolLabel(t, name, false), error: (part as { errorText?: string }).errorText ?? t("assistant-tool-error") }) },
  "output-denied": { Icon: X, className: "text-faint", text: (t, name) => t("assistant-tool-declined", { tool: toolLabel(t, name, false) }) },
};

/** Tools whose result is a document worth opening from the trail. */
const OPENS_DOCUMENT = /invoice|draft|credit/;

function Trail({ parts }: { parts: ToolPart[] }) {
  const { t } = useI18n();
  return (
    <ul className="flex flex-col gap-1 text-meta text-muted-foreground">
      {parts.map((part) => {
        const name = getToolOrDynamicToolName(part);
        const done = TRAIL[part.state];
        const output = (part as { output?: { url?: unknown } }).output;
        const href = part.state === "output-available" && OPENS_DOCUMENT.test(name) ? internalPath(typeof output?.url === "string" ? output.url : null) : null;
        return (
          <li key={part.toolCallId} className="flex items-center gap-1.5">
            {done ? <done.Icon className={cn("size-3", done.className)} /> : <Spinner className="size-3" />}
            <span className="truncate">{done ? done.text(t, name, part) : t("assistant-tool-running", { tool: toolLabel(t, name, false) })}</span>
            {href && (
              <TextLink href={href} variant="brand">
                {t("action-open")}
              </TextLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function internalPath(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    return u.origin === window.location.origin ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}

const REMARK = [remarkGfm];
const MARKDOWN: Components = {
  a: ({ href, children }) => {
    const path = internalPath(href ?? "");
    if (path)
      return (
        <TextLink href={path} variant="brand" className="inline">
          {children}
        </TextLink>
      );
    try {
      const parsed = new URL(href ?? "");
      if (parsed.protocol === "https:") {
        // External links always show where they lead (injected text could disguise them).
        return (
          <a href={parsed.href} target="_blank" rel="noopener noreferrer nofollow" className="text-brand hover:underline">
            {children} <span className="text-caption text-muted-foreground">({parsed.host} ↗)</span>
          </a>
        );
      }
    } catch {}
    return <span>{children}</span>;
  },
  img: () => null,
};

/** Text parts don't change once streamed: memoised, earlier ones aren't parsed again. */
const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="assistant-md text-body leading-relaxed text-foreground">
      <ReactMarkdown remarkPlugins={REMARK} components={MARKDOWN}>
        {text}
      </ReactMarkdown>
    </div>
  );
});

/** What an approval card says for each sensitive tool. */
function approvalCopy(t: Translate, name: string): { title: string; note?: string; action?: string } {
  switch (name) {
    case "issue_invoice":
      return { title: t("assistant-approve-issue"), note: t("assistant-approve-issue-note"), action: t("assistant-approve-issue-action") };
    case "record_payment":
      return { title: t("assistant-approve-payment") };
    case "update_client":
      return { title: t("assistant-approve-client"), note: t("assistant-approve-client-note") };
    case "update_invoice_draft":
      return { title: t("assistant-approve-draft"), note: t("assistant-approve-draft-note") };
    case "delete_invoice_draft":
      return { title: t("assistant-approve-delete-draft"), note: t("assistant-approve-delete-draft-note") };
    case "mark_invoice_sent":
      return { title: t("assistant-approve-sent") };
    default:
      return { title: t("assistant-approve-default") };
  }
}

function ApprovalCard({ name, input, approvalId, onApprove }: { name: string; input: Record<string, unknown>; approvalId: string; onApprove: Approve }) {
  const { t, locale, intl } = useI18n();
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof invoiceSummaryAction>> | null>(null);
  const invoiceId = typeof input.invoiceId === "string" ? input.invoiceId : null;
  useEffect(() => {
    if (invoiceId) invoiceSummaryAction(invoiceId).then(setSummary);
  }, [invoiceId]);
  const inv = summary?.ok ? summary.data : null;
  const payment = (input.payment ?? null) as { amount?: string; receivedOn?: string; amountEur?: string | null; feesEur?: string } | null;
  const copy = approvalCopy(t, name);
  const answer = (approved: boolean) => onApprove({ id: approvalId, approved, ...(approved ? {} : { reason: "The user declined." }) });

  return (
    <div className={cn(boxClass, "flex gap-3 p-3.5")}>
      <IconTile icon={ShieldCheck} tone="warn" />
      <div className="min-w-0 flex-1">
        <p className="text-control font-semibold">{copy.title}</p>
        <div className="mt-0.5 flex flex-col gap-1 text-small text-soft-foreground">
          {inv && (
            <p>
              {inv.client} · {inv.period} · <span className="num font-medium">{formatMoney(inv.total, inv.currency, intl)}</span>
              {inv.number ? ` · ${inv.number}` : ""}
            </p>
          )}
          {name === "record_payment" && payment && (
            <p>
              <span className="num font-medium">{payment.amount}</span> {t("assistant-payment-received", { currency: inv?.currency ?? "", date: payment.receivedOn && isIsoDate(payment.receivedOn) ? formatDate(payment.receivedOn, locale) : (payment.receivedOn ?? "") })}
              {" "}{payment.amountEur ? t("assistant-payment-credited", { amount: payment.amountEur }) : t("assistant-payment-ecb")}
              {payment.feesEur && payment.feesEur !== "0" ? `, ${t("assistant-payment-fees", { amount: payment.feesEur })}` : ""}
            </p>
          )}
          {copy.note && <p className="text-muted-foreground">{copy.note}</p>}
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => answer(true)}>
            {copy.action ?? t("assistant-approve")}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => answer(false)}>
            {t("assistant-decline")}
          </Button>
        </div>
      </div>
    </div>
  );
}
