## clients — English

clients-title = Clients
clients-client-title = Client
clients-new = New client
# After an amount, in the page description and under a client's balance.
clients-empty-title = No clients yet
clients-empty-action = Add your first client
clients-empty-body = A client holds the legal details, currency, rate and VAT regime that prefill every invoice.
clients-filter-label = Filter clients
clients-tab-active = Active
clients-tab-archived = Archived
clients-noun-one = client
clients-noun-other = clients
clients-archived-empty = No archived clients.
clients-invoices-last = { $count ->
    [one] { $count } invoice · last { $date }
   *[other] { $count } invoices · last { $date }
 }
clients-no-invoices = No invoices yet
clients-paid-up = Paid up
clients-overdue = { $count } overdue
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
clients-stat-last-invoice = Last invoice
clients-view-label = Client view
clients-save = Save client
clients-no-invoices-for-client = No invoices for this client yet.
clients-billing = Billing
clients-row-send-to = Send to
clients-row-rate = Rate
clients-row-vat = VAT
clients-row-address = Address
clients-no-billing-email = No billing email
clients-cc = CC { $emails }
clients-pay-days = { $days ->
    [one] { $days } day to pay
   *[other] { $days } days to pay
 }
clients-vat-number = VAT number
clients-notes = Notes

# VIES check of a client's VAT number.
clients-vies-checked = Checked { $date }
clients-vies-ref = ref.
clients-vies-recorded = VIES check recorded
clients-vies-check = Check on VIES
clients-vies-check-again = Check again

# The client form.
clients-saved = Client saved
clients-create = Create client
clients-section-company = Company
clients-section-billing = Billing
clients-section-vat = VAT
clients-section-email = Email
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
clients-field-timesheet = Attach the timesheet to invoices of tracked time
clients-field-timesheet-hint = The default; each invoice can still include it or not.
clients-field-regime = VAT regime
clients-field-vat-rate = VAT rate (%)
clients-regime-suggested = From the country and VAT number, the usual regime would be “{ $regime }”.
clients-field-email-subject = Email subject
clients-field-email-body = Email body
clients-field-notes = Internal notes
clients-field-notes-hint = Never printed.

clients-time = Time
}
clients-time-volume = Agreed volume
clients-nav-label = Clients or projects
clients-tab-overview = Overview
clients-tab-billing = Billing
clients-tab-info = Info
clients-field-website = Website
clients-field-website-hint = Its icon becomes the client’s logo, unless you upload one.
clients-logo = Logo
clients-logo-uploaded = Uploaded logo.
clients-logo-from-site = Icon of { $site }.
clients-logo-site-none = { $site } has no usable icon: the initials show.
clients-logo-none = Add the website to use its icon, or upload a logo.
clients-logo-upload = Upload a logo
clients-logo-replace = Replace
clients-logo-remove = Remove
clients-logo-updated = Logo updated
clients-logo-removed = Logo removed
clients-projects-default-rate = Default rate: { $rate }.
clients-projects-no-rate = No default rate.
clients-side-payments = Payments
clients-invoice-time = Invoice
clients-prop-unbilled-label = Not invoiced
clients-prop-unbilled = { $hours } h to invoice
clients-prop-all-billed = Everything invoiced
clients-prop-volume = { $used } / { $volume } h
clients-prop-due = { $amount } due
clients-prop-invoiced = { $amount } in { $year }
clients-prop-invoiced-none = Nothing in { $year }
clients-prop-pays-in = Pays in { $days } days on average
clients-prop-terms-hint = Terms: { $days } days
clients-prop-invoices = { $count ->
    [one] 1 invoice
   *[other] { $count } invoices
}
clients-prop-last-invoice = Last one on { $date }
clients-prop-language = { $language ->
    [fr] Invoices in French
   *[other] Invoices in English
}
clients-row-terms = Payment terms
clients-row-language = Invoice language
clients-col-rate = Rate
