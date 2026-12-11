## overview — English
## The home page (src/app/(app)/page.tsx, src/components/overview/overview.tsx).

overview-title = Overview
overview-loading = Loading
overview-greeting-clear = All clear, { $name }.
overview-greeting = { $part ->
    [morning] Good morning
    [afternoon] Good afternoon
   *[evening] Good evening
 }, { $name }. { $count ->
    [one] One thing needs you.
   *[other] { $count } things need you.
 }

overview-section-next-steps = Next steps
overview-section-year = { $year } so far
overview-section-money = Money in motion
overview-section-months = Month by month
overview-section-owed = Who owes you
overview-section-activity = Recent activity
overview-link-all-invoices = All invoices
overview-link-full-log = Full log

# Next steps (built in src/server/services/overview/overview.ts). Amounts and dates arrive formatted.
overview-all-caught-up = You’re all caught up
overview-steps-more = +{ $count } more
overview-step-setup = Add your business details
overview-step-setup-detail = Name, SIREN, VAT number and bank account appear on every invoice.
overview-step-bill = Invoice { $month } for { $client }
overview-step-bill-detail = { $rate }/h · { $days }-day terms
overview-step-bill-time = { $hours } h tracked, not invoiced yet
overview-step-budget-warn = { $client }: the volume is nearly used
overview-step-budget-over = { $client }: past the agreed volume
overview-step-budget-detail = { $used } h of { $volume } h until { $to }
overview-action-invoice-time = Invoice hours
overview-action-see-time = See time
overview-step-overdue = { $number } is { $days ->
    [one] { $days } day
   *[other] { $days } days
 } overdue
overview-step-overdue-detail = { $client } owes { $amount }
overview-step-draft = { $creditNote ->
    [yes] Credit note
   *[no] Draft
 } for { $client } waits to be issued
overview-step-draft-detail = { $amount } · not numbered yet
overview-step-send = Send { $number } to { $client }
overview-step-send-detail = { $amount } · issued, not marked as sent
overview-step-des = File the DES for { $period }
overview-step-des-detail = { $amount } to declare · { $due }
overview-step-urssaf = Declare { $period } revenue to URSSAF
overview-step-urssaf-detail = { $amount } received · { $due }
overview-step-vies-refused = { $client }’s VAT number was refused by VIES
overview-step-vies-refused-detail = Last check { $date }: fix it before invoicing under reverse charge
overview-step-vies-check = Check { $client }’s VAT number on VIES
overview-step-vies-check-detail = Last check { $date }: { $status ->
    [valid] valid
    [invalid] refused
    [unavailable] VIES unavailable
   *[error] failed
 }
overview-step-vies-never = Never checked: keep proof for reverse charge
overview-step-vies-many = Check { $count } VAT numbers on VIES
overview-step-vies-many-detail = { $more ->
    [0] { $names }
   *[other] { $names } and { $more } more
 }: keep proof for reverse charge
overview-action-open-settings = Open settings
overview-action-create = Create
overview-action-follow-up = Follow up
overview-action-review = Review
overview-action-send = Send
overview-action-prepare = Prepare
overview-action-check = Check

# Money in motion. The two amounts are shown in bold before each half of the sentence.
overview-money-open = invoiced and on its way to you,
overview-money-paid = already received this year.
overview-money-bar-label = Amounts by stage, in euros
overview-stage-title = { $label }: { $amount }
overview-stage-draft = Drafts
overview-stage-to_send = To send
overview-stage-awaiting = Awaiting payment
overview-stage-overdue = Overdue
overview-stage-paid = Received in { $year }
overview-stage-count = { $count ->
    [one] { $count } invoice
   *[other] { $count } invoices
 }

# The year card.
overview-year-received = Received in { $year }
overview-year-invoiced = Invoiced in { $year }
overview-year-contributions = Estimated contributions
overview-year-franchise = VAT franchise threshold
overview-year-franchise-share = { $percent }% of { $base }
overview-year-base-threshold = Base threshold
overview-year-franchise-limits = Base { $base } · higher { $higher } ({ $year })

# Who owes you.
overview-owed-none = Nobody owes you anything right now.
overview-owed-overdue = { $count } open · { $days ->
    [one] { $days } day
   *[other] { $days } days
 } overdue
overview-owed-next-due = { $count } open · next due { $date }
overview-owed-no-due = { $count } open · no due date
overview-owed-more = { $count ->
    [one] { $count } more client
   *[other] { $count } more clients
 } with open invoices

# Recent activity: the actor in bold, then what they did. $who is "user" (you) or "other";
# $number is the document number or empty.
overview-activity-none = No activity yet.
overview-actor-you = You
overview-actor-assistant = Assistant
overview-event-issue = issued { $creditNote ->
    [yes] credit note
   *[no] invoice
 } { $number }
overview-event-create_draft = drafted { $creditNote ->
    [yes] a credit note
   *[no] an invoice
 }
overview-event-update_draft = edited a draft { $number }
overview-event-delete_draft = deleted a draft { $number }
overview-event-import = recorded an invoice from another tool { $number }
overview-event-record_payment = recorded a payment { $number }
overview-event-delete_payment = removed a payment { $number }
overview-event-mark_sent = marked an invoice as sent { $number }
overview-event-create = created { $entity ->
    [client] a client
   *[other] { $entityName }
 }
overview-event-update = updated { $entity ->
    [client] a client
    [business_profile] the business profile
    [document_series] a document series
    [preferences] preferences
   *[other] { $entityName }
 }
overview-event-vies_check = checked a VAT number
overview-event-des_filed = filed a DES { $number }
overview-event-urssaf_filed = declared URSSAF revenue
overview-event-oauth_consent = connected an app
overview-event-oauth_disconnect = disconnected an app
overview-event-create_token = created an API token
overview-event-revoke_token = revoked an API token
overview-time-now = just now
overview-time-minutes = { $minutes } min ago
overview-time-hours = { $hours } h ago
overview-time-days = { $days ->
    [one] { $days } day ago
   *[other] { $days } days ago
 }
