import { ArrowUpRight, Braces, Terminal } from "lucide-react";
import type { ReactNode } from "react";
import { CopyCode } from "@/components/app/actions/copy";
import { boxClass } from "@/components/app/layout/styles";
import { VendorLogo, type Vendor } from "@/components/app/identity/vendor-logo";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/utils";

interface Step {
  text: string;
  /** Something to copy (a URL, a command, a config). */
  copy?: { value: string; label: string };
  /** A one-click install link the app registers (cursor://, vscode:); labelled with the app's name. */
  open?: string;
  /** A page to read. */
  link?: { href: string; label: string };
}

interface Client {
  id: string;
  name: string;
  logo: Vendor | null;
  badge?: ReactNode;
  steps: Step[];
}

/**
 * How to connect each AI app to the MCP endpoint, one app at a time. Rendered on the server (the
 * logos and every app's steps); the tabs only switch which panel shows.
 */
export async function McpConnect({ url, app, slug }: { url: string; app: string; slug: string }) {
  const { t } = await getI18n();
  const copyUrl = { value: url, label: t("settings-copy-mcp-url") };
  const approve: Step = { text: t("settings-step-approve", { app }) };
  /** Apps with a connector screen: open it, paste the URL, sign in. */
  const connector = (first: string, paste = t("settings-step-paste-url")): Step[] => [{ text: first }, { text: paste, copy: copyUrl }, approve];
  const vscodeConfig = JSON.stringify({ name: slug, type: "http", url });

  const clients: Client[] = [
    { id: "claude", name: "Claude", logo: "claude", steps: connector(t("settings-step-claude-1")) },
    { id: "chatgpt", name: "ChatGPT", logo: "openai", steps: connector(t("settings-step-chatgpt-1"), t("settings-step-chatgpt-2")) },
    {
      id: "claude-code",
      name: "Claude Code",
      logo: "claude",
      badge: <Terminal className="absolute -right-1.5 -bottom-1 size-3 rounded-sm bg-muted p-px text-muted-foreground" strokeWidth={2.5} />,
      steps: [{ text: t("settings-step-run-command"), copy: { value: `claude mcp add --transport http ${slug} ${url}`, label: t("settings-copy-command") } }, { text: t("settings-step-claude-code-2", { app }) }],
    },
    {
      id: "cursor",
      name: "Cursor",
      logo: "cursor",
      steps: [
        {
          text: t("settings-step-cursor-1"),
          open: `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(slug)}&config=${btoa(JSON.stringify({ url }))}`,
          copy: { value: JSON.stringify({ mcpServers: { [slug]: { url } } }, null, 2), label: t("settings-copy-config") },
        },
        approve,
      ],
    },
    {
      id: "vscode",
      name: "VS Code",
      logo: "vscode",
      steps: [{ text: t("settings-step-vscode-1"), open: `vscode:mcp/install?${encodeURIComponent(vscodeConfig)}`, copy: { value: `code --add-mcp '${vscodeConfig}'`, label: t("settings-copy-command") } }, approve],
    },
    { id: "lechat", name: "Le Chat", logo: "mistral", steps: connector(t("settings-step-lechat-1")) },
    {
      id: "other",
      name: t("settings-client-other"),
      logo: null,
      steps: [{ text: t("settings-step-other-1") }, { text: t("settings-step-other-2"), copy: copyUrl }, { text: t("settings-step-other-3"), link: { href: "/api/v1/openapi.json", label: "OpenAPI" } }],
    },
  ];

  return (
    <Tabs defaultValue="claude" className="gap-3">
      <TabsList aria-label={t("settings-connect-pick")} className="grid w-full grid-cols-4 gap-1.5 bg-transparent p-0 @md:grid-cols-7">
        {clients.map((c) => (
          <TabsTrigger key={c.id} value={c.id} className="h-auto flex-col gap-1.5 rounded-lg px-1 pt-2.5 pb-2 text-meta whitespace-normal hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:font-normal">
            <span className="relative">
              {c.logo ? <VendorLogo vendor={c.logo} className="size-5" /> : <Braces className="size-5" strokeWidth={1.75} />}
              {c.badge}
            </span>
            <span className="flex h-7 w-full items-start justify-center text-center leading-tight">{c.name}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      {clients.map((c) => (
        <TabsContent key={c.id} value={c.id}>
          <ol className={cn(boxClass, "flex flex-col gap-3.5 p-4")}>
            {c.steps.map((step, i) => (
              <li key={i} className="grid grid-cols-[20px_minmax(0,1fr)] gap-x-3 gap-y-2 text-control">
                <span className="mt-px grid size-5 place-items-center rounded-full bg-muted text-micro font-semibold text-muted-foreground">{i + 1}</span>
                <p className="text-soft-foreground">
                  {step.text}
                  {step.link && (
                    <>
                      {" "}
                      <a href={step.link.href} target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 text-foreground underline-offset-2 hover:underline">
                        {step.link.label} <ArrowUpRight className="size-3" />
                      </a>
                    </>
                  )}
                </p>
                {(step.copy || step.open) && (
                  <div className="col-start-2 flex flex-col items-start gap-2">
                    {step.open && (
                      <Button asChild size="sm">
                        <a href={step.open}>
                          {c.logo && <VendorLogo vendor={c.logo} className="size-3.5" />} {t("settings-open-in", { app: c.name })}
                        </a>
                      </Button>
                    )}
                    {step.copy && <CopyCode value={step.copy.value} label={step.copy.label} multiline />}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </TabsContent>
      ))}
    </Tabs>
  );
}
