/**
 * In-app assistant: an OpenAI-compatible model (OpenRouter by default) driving the same tools
 * as the MCP server, as the signed-in owner. Sensitive tools (issuing, recording payments) wait
 * for an explicit click in the chat; approvals are HMAC-signed so a client can't forge them.
 */
import "server-only";
import { log } from "@/server/log";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, safeValidateUIMessages, streamText, tool, toUIMessageStream, type StopCondition, type ToolSet } from "ai";
import { instanceSecret } from "../secrets";
import { todayIn } from "@/core/dates";
import { db } from "../db/client";
import { env } from "../env";
import type { Actor } from "../services/workspace/audit";
import { getBusinessProfile, getPreferences } from "../services/workspace/settings";
import { toolErrorText } from "./mcp";
import { AGENT_GUIDE, TOOLS, type AgentTool } from "./tools";
import { resolveShow, SHOW_DESCRIPTION, showInputSchema } from "./ui";
import { ASSISTANT_NAME, pageSubject } from "@/core/agent";
import { BRAND } from "@/core/brand";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { translator } from "@/i18n/translate";

const apiKey = (e: ReturnType<typeof env>) => e.AI_API_KEY ?? e.OPENROUTER_API_KEY;

export function assistantConfig() {
  const e = env();
  return { enabled: Boolean(apiKey(e)), baseUrl: e.AI_BASE_URL, model: e.AI_MODEL };
}

function assistantModel() {
  const e = env();
  const provider = createOpenAICompatible({
    name: "assistant",
    baseURL: e.AI_BASE_URL,
    apiKey: apiKey(e),
    // OpenRouter attribution headers; ignored by other providers.
    headers: { "X-Title": BRAND.name },
    includeUsage: true,
  });
  return provider.chatModel(e.AI_MODEL);
}

function assistantTools(actor: Actor, baseUrl: string): ToolSet {
  return {
    ...Object.fromEntries(
      (TOOLS as readonly AgentTool[]).map((t) => [
        t.name,
        tool({
          description: APPROVAL_REQUIRED[t.name] ? `${t.description} The user approves this call in the chat.` : t.description,
          inputSchema: t.input,
          // Same wording as MCP: no raw validation dumps or database messages reach the model.
          execute: async (input: unknown) => {
            try {
              return await t.run({ db: db(), actor, baseUrl }, t.input.parse(input));
            } catch (error) {
              throw new Error(toolErrorText(error));
            }
          },
        }),
      ]),
    ),
    // Panel-only: MCP clients have their own UI, so `show` isn't part of the shared registry.
    show: tool({
      description: SHOW_DESCRIPTION,
      inputSchema: showInputSchema,
      execute: (input) => resolveShow(db(), input),
      // The panel renders the data; the model only needs to know what it showed, not the rows again on every later turn.
      toModelOutput: ({ output }) => ({ type: "text", value: "error" in output ? output.error : `Shown to the user: ${output.blocks.map((b) => b.type).join(", ")}.` }),
    }),
  };
}

/**
 * The turn ends once the panel has shown something (a `show` call that rendered blocks) and the
 * answer has words. A model that showed blocks without writing gets one more step to say it.
 */
const shownSomething: StopCondition<ToolSet> = ({ steps }) =>
  (steps.at(-1)?.toolResults.some((r) => r.toolName === "show" && !(r.output as { error?: string } | undefined)?.error) ?? false) && steps.some((s) => s.text.trim() !== "");

/**
 * In the assistant, text the model reads (client notes, tasks) could carry injected instructions.
 * Besides sensitive tools, anything that changes or deletes existing data waits for a click too;
 * creating new drafts doesn't, since a draft changes nothing until reviewed.
 */
const ALSO_CONFIRMED_IN_ASSISTANT = new Set(["update_invoice_draft", "delete_invoice_draft", "update_client", "mark_invoice_sent"]);

export const APPROVAL_REQUIRED = Object.fromEntries(
  (TOOLS as readonly AgentTool[])
    .filter((t) => t.risk === "sensitive" || ALSO_CONFIRMED_IN_ASSISTANT.has(t.name))
    .map((t) => [t.name, "user-approval" as const]),
);

/** What the user is looking at, from the panel's current path: lets "this invoice" mean something. */
function pageContext(page: string | undefined): string {
  if (!page || !/^\/[\w\-/]*$/.test(page) || page.length > 120) return "";
  const subject = pageSubject(page);
  const detail = subject ? ` (${subject.kind} id ${subject.id})` : "";
  return `\nThe user is on the page ${page}${detail}. "This invoice", "this client" or "here" refer to it.`;
}

/** The interface's language, in English: the model answers in it (the prompt itself stays English). */
const LANGUAGE_NAMES: Record<Locale, string> = { en: "English", fr: "French" };

function languageContext(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? "" : `\nThe user's interface is in ${LANGUAGE_NAMES[locale]}: answer in ${LANGUAGE_NAMES[locale]}, whatever the language of tool results and of this prompt. Keep names, invoice numbers and official terms as they are.`;
}

async function assistantInstructions(page?: string, locale: Locale = DEFAULT_LOCALE): Promise<string> {
  const [prefs, business] = await Promise.all([getPreferences(db()), getBusinessProfile(db())]);
  return `You are ${ASSISTANT_NAME}, the assistant built into ${BRAND.name}, a self-hosted billing app. You keep the books straight for one freelancer: invoices, clients, payments, URSSAF and DES declarations. Precise, calm, brief; you do the work rather than explain how to do it.

${AGENT_GUIDE}

Context: today is ${todayIn(prefs.timezone)} (${prefs.timezone}). The user is ${business?.legalName ?? "the business owner"}, signed in to their own ${BRAND.name} instance.${pageContext(page)}${languageContext(locale)}
You run inside the app's side panel. Actions that issue, record payments, or change or delete existing data show an approval card to the user: call them when the user asked for it, and the user confirms there. Don't ask for a typed confirmation as well.

How you answer:
- Always answer in words first, one to three plain sentences: the answer itself (the amount, the date, yes or no), or what you did. Never reply with blocks alone.
- Then, when a view helps (invoices, an invoice you created or changed, a client, the year's figures, months, an URSSAF declaration, deadlines), one \`show\` call with ids or periods from tool results. Don't repeat in text the details the blocks show.
- \`links\` only for pages no block covers. Add a \`replies\` block with up to three likely next requests when there is an obvious next step.
- Plain questions need no blocks. Markdown is fine; keep it short, no tables when a block exists.`;
}

/** Runs one assistant turn and returns the UI message stream. Auth and CSRF are the caller's job. */
export async function runAssistant(input: { messages: unknown[]; actor: Actor; baseUrl: string; page?: string; locale?: Locale; signal?: AbortSignal }): Promise<Response> {
  const tools = assistantTools(input.actor, input.baseUrl);
  const locale = input.locale ?? DEFAULT_LOCALE;
  const instructions = assistantInstructions(input.page, locale);
  const validated = await safeValidateUIMessages({ messages: input.messages, tools });
  if (!validated.success) return new Response("Invalid messages", { status: 400 });

  const result = streamText({
    model: assistantModel(),
    instructions: await instructions,
    messages: await convertToModelMessages(validated.data, { tools }),
    tools,
    toolApproval: APPROVAL_REQUIRED,
    experimental_toolApprovalSecret: await instanceSecret("assistant-approvals"),
    stopWhen: [isStepCount(12), shownSomething],
    maxOutputTokens: 4000,
    abortSignal: input.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (error) => {
        log.error("assistant error:", (error as Error)?.name, (error as Error)?.message?.slice(0, 200));
        // Shown in the panel, so in the interface's language.
        return translator(locale)("assistant-provider-error");
      },
    }),
  });
}
