import { AssistantProvider } from "@/components/assistant/assistant";
import { CommandPalette } from "@/components/layout/command-palette";
import { ConfirmProvider } from "@/components/app/actions/confirm";
import { AppShell } from "@/components/layout/app-shell";
import { TimerProvider } from "@/components/time/timer";
import { runningEntry } from "@/server/services/time/entries";
import { projectChoices } from "@/server/services/time/projects";
import { Sidebar } from "@/components/layout/sidebar";
import { assistantConfig } from "@/server/agent/assistant";
import { requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { clientLabel, listClients } from "@/server/services/clients/clients";
import { countDrafts, listInvoices } from "@/server/services/invoicing/invoices";
import { desDeadlines } from "@/server/services/compliance/revenue";
import { getBusinessProfile, getPreferences } from "@/server/services/workspace/settings";
import { todayIn } from "@/core/dates";
import { logout } from "../(auth)/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  // Only what the shell shows: two badge counts, the palette's latest invoices, the DES to file.
  const [drafts, pastDue, recent, clients, des, business, prefs, running, projects] = await Promise.all([
    countDrafts(db()),
    listInvoices(db(), { kind: "invoice", pastDue: true }),
    listInvoices(db(), { limit: 300 }),
    listClients(db()),
    desDeadlines(db()),
    getBusinessProfile(db()),
    getPreferences(db()),
    runningEntry(db()),
    projectChoices(db()),
  ]);
  const counts = {
    drafts,
    overdue: pastDue.filter((i) => i.status === "overdue").length,
    desDue: des.filter((d) => !d.done).length,
  };
  const { enabled, model } = assistantConfig();

  return (
    <ConfirmProvider>
      <AssistantProvider info={{ enabled, model, today: todayIn(prefs.timezone) }}>
        <TimerProvider
          initial={running && { id: running.id, projectId: running.projectId, title: running.title, startedAt: running.startedAt.toISOString() }}
          projects={projects.map((p) => ({ id: p.id, name: p.name, color: p.color, clientName: p.clientName }))}
        >
        <CommandPalette
          data={{
            clients: clients.map((c) => ({ id: c.id, name: clientLabel(c) })),
            invoices: recent.map((i) => ({ id: i.id, number: i.number, client: i.clientName, total: i.total, currency: i.currency, status: i.status })),
          }}
        >
          <AppShell
            sidebar={<Sidebar user={{ name: user.name, email: user.email }} business={business?.tradeName || business?.legalName || "Set up your business"} counts={counts} logout={logout} />}
          >
            {children}
          </AppShell>
        </CommandPalette>
        </TimerProvider>
      </AssistantProvider>
    </ConfirmProvider>
  );
}
