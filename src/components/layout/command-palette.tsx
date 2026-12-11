"use client";

import { typingIn } from "@/lib/utils";

import { useI18n } from "@/i18n/client";
import { NAV } from "./nav";
import {
  Clock,
  FilePlus2,
  Play,
  Square,
  FileText,
  History,
  Moon,
  Settings,
  MessageSquareText,
  Bot,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { formatMoney } from "@/core/money";
import type { InvoiceStatus } from "@/core/invoice/status";
import { statusLabel } from "@/i18n/domain/invoice";
import { useAssistant } from "@/components/assistant/assistant";
import { useTimer } from "@/components/time/timer";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { setThemePreference } from "@/lib/theme";

interface PaletteData {
  clients: { id: string; name: string }[];
  invoices: { id: string; number: string | null; client: string; total: string; currency: string; status: string }[];
}

const PaletteContext = createContext<(open: boolean) => void>(() => {});
export const usePalette = () => useContext(PaletteContext);

/** ⌘K: jump anywhere, create anything, find any invoice or client. */
export function CommandPalette({ data, children }: { data: PaletteData; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const assistant = useAssistant();
  const timer = useTimer();
  const { t, intl } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      // Single-key shortcut when not typing: N → new invoice.
      if (!typingIn(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/invoices/new");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const run = (fn: () => void) => {
    setOpen(false);
    setQuery("");
    fn();
  };
  const go = (href: string) => run(() => router.push(href));

  const toggleTheme = () => setThemePreference(document.documentElement.dataset.theme === "dark" ? "light" : "dark");


  return (
    <PaletteContext.Provider value={setOpen}>
      {children}
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("palette-title")}
        description={t("palette-description")}
        showCloseButton={false}
        className="top-[14vh] translate-y-0 rounded-2xl sm:max-w-[620px]"
      >
        <CommandInput value={query} onValueChange={setQuery} placeholder={t("palette-search.placeholder")} />
        <CommandList className="max-h-[min(420px,60vh)] p-1.5">
          <CommandEmpty className="px-3 py-8 text-muted-foreground">
            {t("palette-empty")}{" "}
            {assistant.info.enabled && query && (
              <Button variant="link" size="xs" onClick={() => run(() => assistant.ask(query))}>
                {t("assistant-ask")}
              </Button>
            )}
          </CommandEmpty>

          <CommandGroup heading={t("palette-actions")}>
            <Item icon={FilePlus2} onSelect={() => go("/invoices/new")} shortcut="N">
              {t("nav-new-invoice")}
            </Item>
            {timer && (
              <Item icon={Play} onSelect={() => run(timer.openPicker)} shortcut="T" keywords={["timer", "minuteur", "start", "track"]}>
                {timer.running ? t("timer-switch-hint") : t("timer-start")}
              </Item>
            )}
            {timer?.running && (
              <Item icon={Square} onSelect={() => run(timer.stop)} keywords={["timer", "minuteur", "stop"]}>
                {t("timer-stop")}
              </Item>
            )}
            <Item icon={Clock} onSelect={() => go("/clients/projects")} keywords={["projects", "projets", "contract", "contrat", "volume"]}>
              {t("time-projects")}
            </Item>
            <Item icon={UserPlus} onSelect={() => go("/clients/new")}>
              {t("palette-new-client")}
            </Item>
            <Item icon={History} onSelect={() => go("/invoices/import")}>
              {t("palette-record-invoice")}
            </Item>
            <Item icon={MessageSquareText} onSelect={() => run(() => (query ? assistant.ask(query) : assistant.setOpen(true)))} shortcut="⌘J">
              {query ? t("palette-ask-query", { query }) : t("palette-open-assistant")}
            </Item>
            <Item icon={Moon} onSelect={() => run(toggleTheme)} keywords={["dark", "light", "theme"]}>
              {t("palette-toggle-dark")}
            </Item>
          </CommandGroup>

          <CommandGroup heading={t("palette-go-to")}>
            {NAV.flatMap((g) => g.items).map((n) => (
              <Item key={n.href} icon={n.icon} onSelect={() => go(n.href)} keywords={n.keywords}>
                {t(n.label)}
              </Item>
            ))}
            <Item icon={Settings} onSelect={() => go("/settings")}>{t("nav-settings")}</Item>
            <Item icon={Bot} onSelect={() => go("/settings?tab=agents")} keywords={["mcp", "api", "token", "oauth"]}>{t("nav-agents")}</Item>
          </CommandGroup>

          {data.clients.length > 0 && (
            <CommandGroup heading={t("nav-clients")}>
              {data.clients.map((c) => (
                <Item key={c.id} icon={Users} value={`client ${c.name}`} onSelect={() => go(`/clients/${c.id}`)}>
                  {c.name}
                </Item>
              ))}
              {data.clients.map((c) => (
                <Item key={`new-${c.id}`} icon={FilePlus2} value={`new invoice ${c.name}`} onSelect={() => go(`/invoices/new?client=${c.id}`)}>
                  {t("palette-new-invoice-for", { client: c.name })}
                </Item>
              ))}
            </CommandGroup>
          )}

          {query && data.invoices.length > 0 && (
            <CommandGroup heading={t("nav-invoices")}>
              {data.invoices.map((i) => (
                <Item
                  key={i.id}
                  icon={FileText}
                  value={`invoice ${i.number ?? "draft"} ${i.client} ${i.total}`}
                  onSelect={() => go(`/invoices/${i.id}`)}
                  meta={`${formatMoney(i.total, i.currency, intl)} · ${statusLabel(t, i.status as InvoiceStatus)}`}
                >
                  <span className="num">{i.number ?? t("invoice-status-draft")}</span> <span className="text-muted-foreground">· {i.client}</span>
                </Item>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <div className="flex items-center gap-3 border-t px-4 py-2 text-caption text-faint">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> {t("palette-move")}</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> {t("palette-open")}</span>
          <span className="ml-auto"><Kbd>⌘K</Kbd></span>
        </div>
      </CommandDialog>
    </PaletteContext.Provider>
  );
}

function Item({
  icon: Icon,
  children,
  onSelect,
  shortcut,
  meta,
  value,
  keywords,
}: {
  icon: LucideIcon;
  children: ReactNode;
  onSelect: () => void;
  shortcut?: string;
  meta?: string;
  value?: string;
  keywords?: string[];
}) {
  return (
    <CommandItem value={value} keywords={keywords} onSelect={onSelect}>
      <Icon strokeWidth={1.8} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {meta && <span className="num shrink-0 text-meta text-faint">{meta}</span>}
      {shortcut && (
        <CommandShortcut>
          <Kbd>{shortcut}</Kbd>
        </CommandShortcut>
      )}
    </CommandItem>
  );
}
