## clients — English

clients-title = Clients
clients-client-title = Client
clients-new = New client
clients-active-count = { $count ->
    [one] { $count } active client
   *[other] { $count } active clients
 }
# After an amount, in the page description and under a client's balance.
clients-outstanding = outstanding
clients-empty-title = No clients yet
clients-empty-action = Add your first client
clients-empty-body = A client holds the legal details, currency, rate and VAT regime that prefill every invoice.
clients-filter-label = Filter clients
clients-tab-active = Active
clients-tab-archived = Archived
clients-noun-one = client
clients-noun-other = clients
clients-archived-empty = No archived clients.
clients-rate-hourly = { $rate }/h
clients-days = { $count ->
    [one] { $count } day
   *[other] { $count } days
 }
clients-invoices-last = { $count ->
    [one] { $count } invoice · last { $date }
   *[other] { $count } invoices · last { $date }
 }
clients-no-invoices = No invoices yet
clients-paid-up = Paid up
clients-overdue = { $count } overdue
clients-invoiced-year = Invoiced amounts are for { $year }.


# A client's page.
clients-archived = Archived
clients-archive = Archive
clients-restore = Restore
clients-archived-toast = Client archived
clients-restored-toast = Client restored
clients-new-invoice = New invoice
clients-stat-outstanding = Outstanding
clients-stat-invoiced = Invoiced in { $year }
clients-stat-pays-in = Pays in
clients-stat-pays-in-none = No paid invoice yet
clients-stat-pays-in-note = { $terms ->
    [one] on average · terms { $terms } day
   *[other] on average · terms { $terms } days
 }
clients-stat-last-invoice = Last invoice
clients-stat-invoices-total = { $count ->
    [one] { $count } invoice in total
   *[other] { $count } invoices in total
 }
clients-view-label = Client view
clients-tab-invoices = Invoices
clients-tab-details = Details
clients-save = Save client
clients-no-invoices-for-client = No invoices for this client yet.
clients-billing = Billing
clients-row-send-to = Send to
clients-row-rate = Rate
clients-row-vat = VAT
clients-row-address = Address
clients-billing-email-copy = billing email
clients-no-billing-email = No billing email
clients-cc = CC { $emails }
clients-rate-per-hour = { $rate } per hour
clients-pay-days = { $days ->
    [one] { $days } day to pay
   *[other] { $days } days to pay
 }
clients-invoice-language = { $language ->
    [fr] invoices in French
   *[other] invoices in English
 }
clients-vat-number = VAT number
clients-notes = Notes

# VIES check of a client's VAT number.
clients-vies-checked = Checked { $date }
clients-vies-ref = ref.
clients-vies-ref-copy = consultation number
clients-vies-recorded = VIES check recorded
clients-vies-check = Check on VIES
clients-vies-check-again = Check again

# The client form.
clients-saved = Client saved
clients-create = Create client
clients-section-company = Company
clients-section-billing = Billing
clients-section-vat = VAT
clients-section-email = Email and notes
clients-section-email-description = Leave the email fields empty to use the template from Settings.
clients-field-legal-name = Legal name
clients-field-display-name = Short name
clients-field-address = Address
clients-field-address-2 = Address line 2
clients-field-postal-code = Postal code
clients-field-city = City
clients-field-region = Region / state
clients-field-country = Country
clients-field-registration = Registration number
clients-field-registration-hint = SIREN, CVR, company number…
clients-field-vat-hint = Required for reverse charge. Check it on VIES from the client page.
clients-field-billing-email = Billing email
clients-field-cc = CC
clients-field-cc-hint = Comma-separated.
clients-field-currency = Currency
clients-field-hourly-rate = Default hourly rate
clients-field-terms = Payment terms (days)
clients-field-language = Invoice language
clients-field-description = Default line description
clients-field-description-placeholder = AI & Software Engineering Consultancy
clients-field-regime = VAT regime
clients-field-vat-rate = VAT rate (%)
clients-regime-suggested = From the country and VAT number, the usual regime would be “{ $regime }”.
clients-field-email-subject = Email subject
clients-field-email-body = Email body
clients-field-notes = Internal notes
clients-field-notes-hint = Never printed.
