## errors — English
## What went wrong, as people read it: business rules, validation, files. The same English text is
## what the REST API, MCP clients and the assistant receive (src/server/errors.ts).

errors-fields = Some fields need attention.
errors-duplicate = This number or value already exists.
errors-unexpected = Something went wrong. Check the server logs for details.
errors-integrity = Refused by an integrity rule: { $detail }
errors-client-not-found = Client not found
errors-invoice-not-found = Invoice not found
errors-payment-not-found = Payment not found
errors-file-not-found = File not found
errors-unknown-section = Unknown section
errors-api-rate-limited = Too many failed authentications. Wait 15 minutes and try again.
errors-api-unauthorized = Missing or invalid bearer token.
errors-api-forbidden = This token lacks the “{ $scope }” permission.
errors-json-content-type = Send JSON with Content-Type: application/json
errors-json-malformed = Malformed JSON

errors-no-hourly-rate = No hourly rate for { $client }: pass hourlyRate.
errors-reverse-charge-vat = A reverse-charge client needs a VAT number.
errors-reverse-charge-vat-field = Required for reverse charge
errors-business-incomplete = Complete your business details in Settings before issuing invoices.
errors-business-save-first = Save your business details first.
errors-timezone = Unknown time zone
errors-timezone-field = Use an IANA name such as Europe/Paris
errors-series-unknown = Unknown series
errors-series-number-used = Number { $max } is already used in this period; the next number must be at least { $next }.
errors-series-number-field = Must be at least { $next }

errors-des-period = Invalid period
errors-des-already-filed = This declaration is already marked as filed.
errors-des-missing-rates = Some exchange rates are missing; retry when the ECB service is reachable.
errors-des-file-first = Mark the declaration as filed first.

errors-payment-not-issued = Payments can only be recorded on issued invoices.
errors-payment-fx = The ECB rate is unavailable ({ $detail }). Enter the euro amount from your bank statement instead.
errors-payment-fx-field = Required while the ECB rate is unavailable

errors-invoice-issued-locked = This document is issued and can no longer be edited.
errors-invoice-issued-delete = Issued documents can't be deleted. Issue a credit note instead.
errors-invoice-duplicate-kind = Only invoices can be duplicated.
errors-invoice-already-issued = This document is already issued.
errors-issue-no-lines = Add at least one line.
errors-issue-business-address = Complete your business name and address in Settings.
errors-issue-siren = Add your SIREN in Settings.
errors-issue-bank = Add your bank details (IBAN, BIC) in Settings.
errors-issue-client-vat = Reverse charge requires the client's VAT number.
errors-issue-own-vat = Intra-EU services require your own intra-community VAT number (Settings).
errors-issue-total = The total must be positive.
errors-credit-original-not-issued = The credited invoice must be issued.
errors-credit-exceeds = Credit notes would exceed the amount of the original invoice.
errors-credit-currency = A credit note must use the invoice currency.
errors-credit-only-issued = Credit notes can only be created for issued invoices.
errors-send-before-issue = Issue the invoice before marking it as sent.

errors-password-too-short = Use at least 12 characters.
errors-password-too-long = Use at most 256 characters.
errors-file-too-large = File too large (max { $mb } MB)
errors-timeit-empty = The file is empty.
errors-timeit-columns = This doesn't look like a Timeit CSV export (missing columns).

# Form validation.
errors-required = Required
errors-invalid = Invalid value
errors-too-long = At most { $max } characters
errors-too-big = At most { $max }
errors-too-small = At least { $min }
errors-date = Use a valid date (YYYY-MM-DD).
errors-number = Enter a number, e.g. 26.64
errors-negative = Must not be negative
errors-currency = Use a 3-letter ISO currency code
errors-country = Use a 2-letter ISO country code
errors-email = Invalid email address
errors-cc = Invalid CC address
errors-describe-service = Describe the service
errors-quantity-zero = Quantity can't be zero
errors-amount-zero = Amount can't be zero
errors-period-both = Set both ends of the period, or neither.
errors-period-order = The period ends before it starts.
errors-due-before-issue = The due date is before the issue date.
errors-iban = This IBAN doesn't pass the checksum
errors-bic = Invalid BIC
errors-color = Use a hex color like #111111
errors-template = { $detail }
errors-urssaf-receipt-unavailable = A receipt can’t be included in this declaration: it falls outside it and the next period, or it is already declared.

# Time tracking
errors-project-not-found = Project not found
errors-project-currency-needs-rate = Give the rate that goes with this currency.
errors-project-client-fixed = A project stays with its client. Create a new project for another client.
errors-project-archived = This project is archived. Restore it to track time on it.
errors-contract-project-client = This project belongs to another client.
errors-contract-starts-before = The current terms start on { $date }: new terms must start after that.
errors-contract-not-found = Contract not found
errors-contract-end-before-start = A contract can't end before it starts.
errors-time-order = The end must be after the start.
errors-time-entry-not-found = Session not found
errors-time-version-conflict = This session changed elsewhere (now version { $version }). Reload it and try again.
errors-timer-not-running = No timer is running.
errors-timer-switch-before-start = The new session must start after the running one.
errors-time-nothing-to-invoice = No unbilled, billable session in this period.
errors-time-attach-invoice-only = Sessions can only be linked to an invoice, not a credit note.
errors-time-attach-unavailable = Some sessions are already invoiced, running, deleted or unknown.
errors-time-if-match = If-Match must be the version you edited, e.g. "3".
errors-time-length-required = Give the session's end or its length in hours.
