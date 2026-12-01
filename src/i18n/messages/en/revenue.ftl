## revenue — English

revenue-title = Revenue
revenue-received-in = received in { $year }
revenue-declarations-late = { $count ->
    [one] { $count } declaration late
   *[other] { $count } declarations late
 }
revenue-declarations-to-file = { $count ->
    [one] { $count } declaration to file
   *[other] { $count } declarations to file
 }
revenue-declarations-up-to-date = declarations up to date
revenue-year-label = Year
revenue-view-label = Revenue view
revenue-tab-summary = Summary
revenue-tab-urssaf = URSSAF declarations
revenue-tab-urssaf-short = URSSAF
revenue-tab-ledger = Receipts ledger
revenue-tab-ledger-short = Ledger

# URSSAF declarations.
revenue-declared-on = Declared { $date }
revenue-in-progress = In progress
revenue-declared = Declared
revenue-urssaf-intro = { $frequency ->
    [quarterly] Each quarter, declare the money you received on the URSSAF site, then mark it as declared here.
   *[monthly] Each month, declare the money you received on the URSSAF site, then mark it as declared here.
 }
revenue-urssaf-before-start = Your activity started in { $start }: nothing to declare for { $year }.
revenue-urssaf-none = No declaration period has started in { $year }.
revenue-periods-label = Periods
revenue-received-so-far = Received so far in { $period }
revenue-to-declare = To declare for { $period }
revenue-amount-copy = amount to declare
revenue-declare-zero = No payment received: declare zero.
revenue-exact-amount = { $amount } exactly, rounded to the nearest euro
revenue-unmarked = Marked as not declared
revenue-unmark = Mark as not declared
revenue-period-open = The period isn’t over. Declare it before { $date }.
revenue-recorded = Declaration recorded
revenue-declared-on-field = Declared on
revenue-mark = Mark as declared
revenue-contributions-estimated = Estimated contributions
revenue-rates = Rates
revenue-to-pay = To pay, about
revenue-filed-deadline = Declared on { $filed } · deadline { $deadline }
revenue-deadline = Deadline { $deadline }
# Default contribution rates (Settings › Tax); a renamed rate shows its own name.
# Receipts ledger.
revenue-export-csv = Export CSV
revenue-ledger-intro = Livre des recettes: every payment received in { $year }, the register a micro-entreprise must keep.
revenue-ledger-empty = No payment recorded in { $year }. Record payments from each invoice.
revenue-ecb-rate = ECB { $rate } on { $date }

# Summary.
revenue-stat-received = Received
revenue-stat-received-fees = { $fees } bank fees, not deducted
revenue-stat-received-micro = The base for URSSAF and the thresholds
revenue-stat-received-real = Payments, excl. VAT
revenue-stat-invoiced = Invoiced
revenue-stat-invoiced-note = Excl. VAT, at ECB rates
revenue-stat-hours = Hours billed
revenue-stat-hours-none = No hourly lines
revenue-stat-hours-rate = { $rate } per hour on average
revenue-stat-contributions = Contributions
revenue-stat-contributions-note = Estimated on what you received
revenue-next-declaration = Next URSSAF declaration
revenue-declarations = URSSAF declarations
revenue-declarations-done = All { $year } declarations are done.
revenue-declarations-nothing = Nothing to declare yet for { $year }.
revenue-month-by-month = Month by month
revenue-unconverted = No ECB rate for { $invoices }: left out of the invoiced figures until the rate can be fetched.

# Legal thresholds.
revenue-thresholds = Legal thresholds
revenue-thresholds-vat-franchise = VAT franchise
revenue-thresholds-charging-vat = charging VAT
revenue-thresholds-vl = versement libératoire
revenue-thresholds-basis = { $basis ->
    [received] measured on money received in { $year }
   *[invoiced] measured on money invoiced in { $year }
 }
revenue-thresholds-change = Change status
revenue-thresholds-stale = Figures for { $year } aren’t in this version yet: showing the { $valuesYear } values. Check them before relying on them.
revenue-threshold-quarters = { $quarters } of 4 quarters
revenue-threshold-of = { $value } of { $limit }
revenue-threshold-per-share = { $limit } per share
revenue-threshold-higher = Higher threshold { $amount }
revenue-threshold-retirement-source = Estimate from the micro-social allowance

# The monthly chart.
revenue-chart-legend = Legend
revenue-chart-invoiced = Invoiced
revenue-chart-received = Received
revenue-chart-unit = EUR, excl. VAT
revenue-chart-show-table = Show table
revenue-chart-show-chart = Show chart
revenue-chart-month = Month
revenue-chart-hours = Hours
revenue-chart-fees = Bank fees
revenue-chart-total = Total
revenue-chart-description = Monthly invoiced and received revenue in euros

# Marking a period as declared: what the declaration included, as on the URSSAF site.
revenue-filing-next = Received early { $period }: tick what you declared with this period.
revenue-filing-revenue = Revenue declared
    .hint = In whole euros, as entered on the URSSAF site.
revenue-filing-contributions = Contributions
    .hint = As the URSSAF site computed them.
revenue-declared-elsewhere = { $count ->
    [one] One receipt of this period was declared with { $period }.
   *[other] { $count } receipts of this period were declared with { $period }.
}
revenue-contributions-declared = Declared to URSSAF
