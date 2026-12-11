"use client";

import { NAV, type NavItem } from "./nav";
import {
  Check,
  ChevronsUpDown,
  Languages,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAssistant } from "@/components/assistant/assistant";
import { AgentMark } from "@/components/assistant/identity";
import { ASSISTANT_NAME } from "@/core/agent";
import { usePalette } from "@/components/layout/command-palette";
import { Mark } from "@/components/app/identity/mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { setThemePreference, useThemePreference } from "@/lib/theme";
import { initials } from "@/core/format";
import { BRAND } from "@/core/brand";
import { setLocaleAction } from "@/i18n/actions";
import { HeaderTimer, SidebarTimer } from "@/components/time/timer";
import { useI18n } from "@/i18n/client";
import { LOCALE_NAMES, LOCALES } from "@/i18n/config";
import { cn } from "@/lib/utils";

interface SidebarCounts {
  drafts: number;
  overdue: number;
  desDue: number;
}

/** The number shown next to a nav item, if any. */
function badgeFor(count: NavItem["count"], counts: SidebarCounts): { n: number; bad: boolean; title: string } | null {
  if (count === "invoices") {
    if (counts.overdue > 0) return { n: counts.overdue, bad: true, title: "badge-overdue" };
    if (counts.drafts > 0) return { n: counts.drafts, bad: false, title: "badge-drafts" };
  }
  if (count === "compliance" && counts.desDue > 0) return { n: counts.desDue, bad: true, title: "badge-declarations" };
  return null;
}

interface SidebarProps {
  user: { name: string; email: string };
  business: string;
  counts: SidebarCounts;
  logout: () => Promise<void>;
}

function NavLinks({ counts, onNavigate }: { counts: SidebarCounts; onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav className="flex flex-col gap-5" aria-label={t("nav-main")}>
      {NAV.map((group, gi) => (
        <div key={gi} className="flex flex-col gap-px">
          {group.label && <p className="px-2.5 pb-1 text-caption font-medium text-faint">{t(group.label)}</p>}
          {group.items.map(({ href, label, icon: Icon, count }) => {
            const active = isActive(href);
            const badge = badgeFor(count, counts);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={navItem(active)}
              >
                <Icon className={navIcon(active)} strokeWidth={1.8} />
                <span className="flex-1">{t(label)}</span>
                {badge && (
                  <Badge size="count" variant={badge.bad ? "bad" : "secondary"} title={t(badge.title)}>
                    {badge.n}
                  </Badge>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function UserMenu({ user, business, logout }: Omit<SidebarProps, "counts">) {
  const pref = useThemePreference();
  const { t, locale } = useI18n();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-accent data-[state=open]:bg-accent">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-micro font-semibold text-primary-foreground">{initials(user.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-small font-medium text-foreground">{user.name}</span>
          <span className="block truncate text-caption text-muted-foreground">{business}</span>
        </span>
        <ChevronsUpDown className="size-3.5 text-faint" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={6} className="w-[220px]">
        <DropdownMenuLabel className="font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-caption font-normal text-faint">{t("menu-theme")}</DropdownMenuLabel>
        {(
          [
            ["light", "theme-light", Sun],
            ["dark", "theme-dark", Moon],
            ["system", "theme-system", Monitor],
          ] as const
        ).map(([value, label, Icon]) => (
          <DropdownMenuItem key={value} onSelect={() => setThemePreference(value)}>
            <Icon />
            <span className="flex-1">{t(label)}</span>
            {pref === value && <Check />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-caption font-normal text-faint">{t("menu-language")}</DropdownMenuLabel>
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l}
            lang={l}
            onSelect={async () => {
              await setLocaleAction(l);
              router.refresh();
            }}
          >
            <Languages />
            <span className="flex-1">{LOCALE_NAMES[l]}</span>
            {locale === l && <Check />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> {t("nav-settings")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => void logout()}>
          <LogOut /> {t("menu-sign-out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarBody({
  user,
  business,
  counts,
  logout,
  onNavigate,
}: SidebarProps & { onNavigate?: () => void }) {
  const openPalette = usePalette();
  const { t } = useI18n();
  const settingsActive = usePathname().startsWith("/settings");
  return (
    <>
      <div className="flex flex-col gap-2">
        <Button asChild className="w-full justify-start">
          <Link href="/invoices/new" onClick={onNavigate}>
            <Plus /> {t("nav-new-invoice")}
            <span className="ml-auto text-micro opacity-60">N</span>
          </Link>
        </Button>
        <Button
          variant="outline"
          className="w-full justify-start gap-2.5 px-2.5 font-normal text-muted-foreground hover:bg-transparent hover:text-foreground hover:shadow-control-hover"
          onClick={() => {
            onNavigate?.();
            openPalette(true);
          }}
        >
          <Search strokeWidth={1.8} />
          <span className="flex-1 text-left">{t("nav-search")}</span>
          <Kbd>⌘K</Kbd>
        </Button>
      </div>
      <SidebarTimer onNavigate={onNavigate} />
      <div className="focus-inset flex-1 overflow-y-auto">
        <NavLinks counts={counts} onNavigate={onNavigate} />
      </div>
      <div className="flex flex-col gap-1">
        <TallyItem onNavigate={onNavigate} />
        <Link href="/settings" onClick={onNavigate} aria-current={settingsActive ? "page" : undefined} className={navItem(settingsActive)}>
          <Settings className={navIcon(settingsActive)} strokeWidth={1.8} /> {t("nav-settings")}
        </Link>
        <div className="mt-1 border-t pt-2">
          <UserMenu user={user} business={business} logout={logout} />
        </div>
      </div>
    </>
  );
}

export function Sidebar(props: SidebarProps) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <>
      {/* A column of the shell: its brand row lines up with the page card's and Tally's headers. */}
      <aside className="hidden min-h-0 flex-col gap-3 px-3 pt-(--shell-gap) pb-4 lg:flex">
        <Link href="/" className="flex h-(--shell-header-h) shrink-0 items-center gap-2.5 px-2">
          <Mark className="size-5" />
          <span className="text-body font-semibold tracking-[-0.01em]">{BRAND.name}</span>
        </Link>
        <SidebarBody {...props} />
      </aside>

      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b bg-background/90 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <Mark className="size-5" />
          <span className="text-body font-semibold">{BRAND.name}</span>
        </Link>
        <div className="flex items-center gap-2">
        <HeaderTimer />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("nav-open-menu")}>
              <Menu className="size-[18px]" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[280px] gap-5 bg-background px-3 py-4 sm:max-w-[280px]">
            <SheetTitle className="px-2 text-body font-semibold">{BRAND.name}</SheetTitle>
            <SheetDescription className="sr-only">{t("nav-menu-description")}</SheetDescription>
            <SidebarBody {...props} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        </div>
      </header>
    </>
  );
}

/** One row of the sidebar: pages, Tally and Settings share it. */
function navItem(active: boolean) {
  return cn(
    "group relative flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-control transition-colors",
    active ? "bg-card font-medium text-foreground shadow-card" : "text-muted-foreground hover:bg-accent hover:text-foreground",
  );
}

function navIcon(active: boolean) {
  return cn("size-[15px] shrink-0", active ? "text-foreground" : "text-faint group-hover:text-muted-foreground");
}

function TallyItem({ onNavigate }: { onNavigate?: () => void }) {
  const { open, setOpen } = useAssistant();
  return (
    <Button
      variant="quiet"
      aria-expanded={open}
      onClick={() => {
        setOpen(!open);
        onNavigate?.();
      }}
      className={cn(navItem(open), "justify-start font-normal")}
    >
      <AgentMark className="-mx-0.5 size-[19px] rounded-md" />
      <span className="flex-1">{ASSISTANT_NAME}</span>
      <Kbd>⌘J</Kbd>
    </Button>
  );
}
