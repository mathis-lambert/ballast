import { BookText, Clock, FileText, LayoutGrid, Scale, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  /** Message id (shell.ftl). */
  label: string;
  icon: LucideIcon;
  /** Which sidebar badge the item shows. */
  count: "invoices" | "compliance" | null;
  /** Extra words the command palette matches. */
  keywords?: string[];
}

/** The app's pages, in the sidebar's groups; the command palette lists the same ones. Labels are message ids. */
export const NAV: { label: string | null; items: NavItem[] }[] = [
  {
    label: null,
    items: [
      { href: "/", label: "nav-overview", icon: LayoutGrid, count: null },
      { href: "/time", label: "nav-time", icon: Clock, count: null, keywords: ["timer", "hours", "heures", "temps", "timesheet"] },
      { href: "/invoices", label: "nav-invoices", icon: FileText, count: "invoices" },
      { href: "/clients", label: "nav-clients", icon: Users, count: null },
    ],
  },
  {
    label: "nav-finance",
    items: [
      { href: "/revenue", label: "nav-revenue", icon: BookText, count: null, keywords: ["urssaf", "ledger", "recettes"] },
      { href: "/compliance", label: "nav-compliance", icon: Scale, count: "compliance", keywords: ["des", "vies", "vat", "tva"] },
    ],
  },
];
