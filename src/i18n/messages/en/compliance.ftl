## compliance — English
## Tax & Compliance (src/app/(app)/compliance/): obligations, DES, VAT numbers, e-invoicing.

compliance-title = Tax & Compliance
compliance-filed = Filed
compliance-nothing-to-file = Nothing to file right now.
compliance-to-file = { $count ->
    [one] { $count } declaration to file
   *[other] { $count } declarations to file
 }
compliance-to-check = { $count ->
    [one] { $count } VAT number to check
   *[other] { $count } VAT numbers to check
 }
compliance-obligations = Obligations

# Obligation cards.
compliance-des-card = European services declaration
compliance-des-card-subtitle = DES · customs, monthly
compliance-des-all-filed = All months filed
compliance-des-none-yet = No EU services yet
compliance-urssaf-card = Revenue declaration
compliance-urssaf-card-subtitle = URSSAF · { $frequency ->
    [quarterly] quarterly
   *[monthly] monthly
 }
compliance-urssaf-up-to-date = Up to date
compliance-vat-card = VAT
compliance-vat-card-franchise = Franchise en base · art. 293 B CGI
compliance-vat-card-charged = You charge French VAT
compliance-vat-card-share = { $percent }% of the { $limit } threshold
compliance-vat-card-returns = Declared on your VAT returns
compliance-einvoicing-card = E-invoicing reform
compliance-einvoicing-card-subtitle = DGFiP · certified platforms
compliance-einvoicing-card-from = Issuing from { $date }
compliance-einvoicing-card-required = Issuing required

# DES section and its month rows.
compliance-des-section = European services declaration (DES)
compliance-des-section-description = Every month with services billed to EU businesses under reverse charge, declare them to customs by the 10th working day of the next month.
compliance-des-missing-vat = Add your intra-community VAT number in Settings: the DES can’t be filed without it.
compliance-des-empty = No intra-EU services yet. Months appear here once a reverse-charge invoice is issued.
compliance-noun-month = month
compliance-noun-months = months
compliance-des-row-drift = Filed, documents changed since
compliance-des-row-filed = Filed { $date }
compliance-des-row-in-progress = Month in progress
compliance-des-row-meta = { $count ->
    [one] { $count } customer
   *[other] { $count } customers
 } · due { $date }

# VAT numbers and VIES.
compliance-vat-section = VAT numbers
compliance-vat-section-description = Reverse charge needs a valid customer VAT number. Each VIES answer is stored with its consultation number as proof.
compliance-vat-empty = No EU business client with a VAT number.
compliance-noun-client = client
compliance-noun-clients = clients
compliance-vat-copy-label = { $client }’s VAT number
compliance-vat-checked = Checked { $date }
compliance-vat-keep-proof = Keep proof for each client
compliance-vat-check-recorded = VIES check recorded
compliance-vat-recheck = Recheck
compliance-vat-check = Check
compliance-vat-any = Check any number
compliance-vat-any-description = For a prospect or a supplier. The answer is kept in the log below.
compliance-vat-any-recorded = Check recorded
compliance-vat-number = VAT number
compliance-vat-number-placeholder = DK12345678
compliance-vat-recent = Recent answers
compliance-noun-answer = answer
compliance-noun-answers = answers
compliance-vat-ref = ref.
compliance-vat-ref-label = consultation number

# E-invoicing reform.
compliance-einvoicing-section = Electronic invoicing reform
compliance-einvoicing-section-description = Calendar published by the DGFiP (FAQ of 1 September 2026). Dates can still move: check impots.gouv.fr.
compliance-einvoicing-receive = Receive e-invoices
compliance-einvoicing-receive-body = Every business must be able to receive electronic invoices through a certified platform (plateforme agréée).
compliance-einvoicing-issue = Issue e-invoices and e-report
compliance-einvoicing-issue-body = Micro-entreprises issue domestic B2B invoices as Factur-X, UBL or CII, and report international B2B sales, such as services to EU clients, through their platform.
compliance-einvoicing-in-force = In force since { $date }
compliance-einvoicing-from = From { $date }
compliance-einvoicing-note = This app issues PDF invoices. A PDF isn’t a regulatory e-invoice under the French reform, but stays valid for clients outside France. Structured exports (Factur-X, UBL, CII) and a connector to a certified platform are planned, built on the same issued-invoice snapshot.

# One month's DES (des/[period]).
compliance-des-title = DES
compliance-des-heading = European services declaration · { $month }
compliance-des-filed-on = Filed on { $date }
compliance-des-in-progress = Month in progress: file once it’s over
compliance-des-deadline = deadline { $date }, 10th working day of the next month
compliance-des-csv = CSV
compliance-des-drift-title = Documents changed after filing
compliance-des-drift = A credit note or invoice for this month was issued after the declaration. The filed figures are kept below; file a correction on the portal if needed.
compliance-des-missing-rates = No ECB rate could be fetched for { $currencies }. Retry when the ECB service is reachable.
compliance-des-step-identify = Identify the declaration
compliance-des-step-identify-description = On the customs portal, start a DES for this month.
compliance-des-your-vat = Your VAT number
compliance-des-your-vat-label = your VAT number
compliance-des-your-vat-missing = Missing: add it in Settings
compliance-des-year = Year
compliance-des-year-label = year
compliance-des-month = Month
compliance-des-month-label = month
compliance-des-step-customers = { $count ->
    [one] Enter the customer
   *[other] Enter the { $count } customers
 }
compliance-des-step-customers-description = One line per customer VAT number, in whole euros (exact sum rounded half up).
compliance-des-month-empty = No intra-EU services this month: no declaration is due.
compliance-des-customer-vat = Customer VAT number
compliance-des-customer-vat-label = customer VAT number
compliance-des-value = Value (EUR)
compliance-des-value-label = value in euros
compliance-des-documents = { $count ->
    [one] { $count } document
   *[other] { $count } documents
 } · exact { $exact }
compliance-des-rate = { $rate } { $currency }/EUR · { $date }
compliance-des-rate-missing = rate missing
compliance-des-rate-note = Last ECB euro reference rate published on or before each service date.
compliance-des-total = Total declared
compliance-des-customers = { $count ->
    [one] { $count } customer
   *[other] { $count } customers
 }
compliance-des-customers-frozen = { $count ->
    [one] { $count } customer
   *[other] { $count } customers
 } · frozen as filed
compliance-des-step-record = Record the filing
compliance-des-receipt = Acknowledgement of receipt
compliance-des-receipt-attached = Receipt attached
compliance-des-attach = Attach
compliance-des-nothing = Nothing to file for this month.
compliance-des-marked = Declaration marked as filed
compliance-des-filed-at = Filed on
compliance-des-receipt-hint = PDF, PNG or JPEG.
compliance-des-notes = Notes
compliance-des-mark-filed = Mark as filed
compliance-des-frozen-note = The figures are frozen once marked as filed.

# Errors from the compliance actions (shown in toasts).
compliance-error-receipt-type = Use a PDF, PNG or JPEG receipt.
compliance-error-receipt-missing = Choose a file.
