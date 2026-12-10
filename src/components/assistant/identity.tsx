import type { Translate } from "@/i18n/translate";
import { cn } from "@/lib/utils";

/**
 * Tally's face: two eyes on the brand colour. They blink now and then, and glance from side
 * to side while a turn runs (styles in globals.css, stilled by reduced motion).
 */
export function AgentMark({ className, busy }: { className?: string; busy?: boolean }) {
  return (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg bg-brand text-white shadow-control", busy && "tally-busy", className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-full" fill="currentColor">
        <g className="tally-eyes">
          <rect x="7.6" y="8.6" width="2.9" height="6.8" rx="1.45" />
          <rect x="13.5" y="8.6" width="2.9" height="6.8" rx="1.45" />
        </g>
      </svg>
    </span>
  );
}

/** What each tool is doing, then what it did, in the activity line and the trail. */
export function toolLabel(t: Translate, name: string, done: boolean): string {
  const labels: Record<string, [doing: string, done: string]> = {
    get_overview: [t("assistant-tool-get-overview"), t("assistant-tool-get-overview-done")],
    list_clients: [t("assistant-tool-list-clients"), t("assistant-tool-list-clients-done")],
    get_client: [t("assistant-tool-get-client"), t("assistant-tool-get-client-done")],
    list_invoices: [t("assistant-tool-list-invoices"), t("assistant-tool-list-invoices-done")],
    get_invoice: [t("assistant-tool-get-invoice"), t("assistant-tool-get-invoice-done")],
    get_revenue: [t("assistant-tool-get-revenue"), t("assistant-tool-get-revenue-done")],
    get_receipts_ledger: [t("assistant-tool-get-receipts-ledger"), t("assistant-tool-get-receipts-ledger-done")],
    get_urssaf_declaration: [t("assistant-tool-get-urssaf-declaration"), t("assistant-tool-get-urssaf-declaration-done")],
    get_des: [t("assistant-tool-get-des"), t("assistant-tool-get-des-done")],
    prepare_monthly_invoice: [t("assistant-tool-prepare-monthly-invoice"), t("assistant-tool-prepare-monthly-invoice-done")],
    create_invoice_draft: [t("assistant-tool-create-invoice-draft"), t("assistant-tool-create-invoice-draft-done")],
    update_invoice_draft: [t("assistant-tool-update-invoice-draft"), t("assistant-tool-update-invoice-draft-done")],
    delete_invoice_draft: [t("assistant-tool-delete-invoice-draft"), t("assistant-tool-delete-invoice-draft-done")],
    create_credit_note: [t("assistant-tool-create-credit-note"), t("assistant-tool-create-credit-note-done")],
    create_client: [t("assistant-tool-create-client"), t("assistant-tool-create-client-done")],
    update_client: [t("assistant-tool-update-client"), t("assistant-tool-update-client-done")],
    mark_invoice_sent: [t("assistant-tool-mark-invoice-sent"), t("assistant-tool-mark-invoice-sent-done")],
    check_vat_number: [t("assistant-tool-check-vat-number"), t("assistant-tool-check-vat-number-done")],
    record_payment: [t("assistant-tool-record-payment"), t("assistant-tool-record-payment-done")],
    issue_invoice: [t("assistant-tool-issue-invoice"), t("assistant-tool-issue-invoice-done")],
    get_business_profile: [t("assistant-tool-get-business-profile"), t("assistant-tool-get-business-profile-done")],
    get_settings: [t("assistant-tool-get-settings"), t("assistant-tool-get-settings-done")],
    update_business_profile: [t("assistant-tool-update-business-profile"), t("assistant-tool-update-business-profile-done")],
    update_settings: [t("assistant-tool-update-settings"), t("assistant-tool-update-settings-done")],
    file_urssaf_declaration: [t("assistant-tool-file-urssaf-declaration"), t("assistant-tool-file-urssaf-declaration-done")],
    get_urssaf_filing_options: [t("assistant-tool-get-urssaf-filing-options"), t("assistant-tool-get-urssaf-filing-options-done")],
    record_existing_invoice: [t("assistant-tool-record-existing-invoice"), t("assistant-tool-record-existing-invoice-done")],
    list_projects: [t("assistant-tool-list-projects"), t("assistant-tool-list-projects-done")],
    list_time: [t("assistant-tool-list-time"), t("assistant-tool-list-time-done")],
    get_unbilled_time: [t("assistant-tool-get-unbilled-time"), t("assistant-tool-get-unbilled-time-done")],
    get_budget_usage: [t("assistant-tool-get-budget-usage"), t("assistant-tool-get-budget-usage-done")],
    start_timer: [t("assistant-tool-start-timer"), t("assistant-tool-start-timer-done")],
    stop_timer: [t("assistant-tool-stop-timer"), t("assistant-tool-stop-timer-done")],
    log_time: [t("assistant-tool-log-time"), t("assistant-tool-log-time-done")],
    update_time_entry: [t("assistant-tool-update-time-entry"), t("assistant-tool-update-time-entry-done")],
    delete_time_entry: [t("assistant-tool-delete-time-entry"), t("assistant-tool-delete-time-entry-done")],
    save_project: [t("assistant-tool-save-project"), t("assistant-tool-save-project-done")],
    set_contract: [t("assistant-tool-set-contract"), t("assistant-tool-set-contract-done")],
    invoice_time: [t("assistant-tool-invoice-time"), t("assistant-tool-invoice-time-done")],
    attach_sessions_to_invoice: [t("assistant-tool-attach-sessions-to-invoice"), t("assistant-tool-attach-sessions-to-invoice-done")],
    show: [t("assistant-tool-show"), t("assistant-tool-show-done")],
  };
  const label = labels[name];
  return label ? label[done ? 1 : 0] : name.replace(/_/g, " ");
}
