## invoices — English

# Invoice statuses (src/i18n/domain/invoice.ts).
invoice-status-draft = Draft
invoice-status-issued = Issued
invoice-status-sent = Sent
invoice-status-partially_paid = Partially paid
invoice-status-paid = Paid
invoice-status-overdue = Overdue
invoice-status-credited = Credited

# Page titles and navigation.
invoices-title = Invoices
invoices-new-title = New invoice
invoices-import-title = Record an existing invoice
invoices-detail-title = Invoice

# Invoice list page.
invoices-nothing-awaiting = Nothing awaiting payment.
invoices-awaiting = awaiting payment
invoices-overdue-amount = { $amount } overdue
invoices-record-existing = Record existing
invoices-empty-title = No invoices yet
invoices-empty-create = Create an invoice
invoices-empty-record = Record an existing invoice
invoices-empty-text = Invoiced with another tool before? Record those invoices first.
invoices-filter-label = Filter invoices
invoices-filter-all = All
invoices-filter-open = Awaiting payment
invoices-filter-overdue = Overdue
invoices-filter-drafts = Drafts
invoices-filter-paid = Paid
invoices-filter-credit = Credit notes
invoices-search =
    .placeholder = Search number, client, reference
    .aria-label = Search invoices
invoices-no-results = No results for “{ $query }”.
invoices-empty-view = Nothing in this view.

# Invoice rows (src/components/invoices/invoice-list.tsx).
invoices-list-empty = Nothing here yet.
invoices-line-draft = Draft, not numbered
invoices-line-issued = Issued, not sent yet
invoices-line-left = { $amount } left
invoices-line-credited = Cancelled by credit note
invoices-draft-number = Draft
invoices-credit-note = Credit note
invoices-not-issued = Not issued yet
invoices-recorded-elsewhere = Recorded from another tool
invoices-issued-on = Issued { $date }
invoices-download-pdf = Download PDF

# New invoice and import pages.
invoices-add-client-first = Add a client first
invoices-add-client-text = Invoices are prefilled from the client’s legal details, currency, rate and VAT regime.
invoices-new-client = New client
invoices-import-add-client = Add the client first
invoices-import-description = Enter it exactly as issued with the other tool.

# Draft page.
invoices-draft-title = { $kind ->
    [credit_note] Draft credit note
   *[invoice] Draft invoice
 }
# Around the credited invoice's number, a link.
invoices-draft-credits = Credits
invoices-draft-credits-after = . Adjust quantities for a partial credit.
invoices-draft-for = For { $client }. Numbered when issued.
invoices-delete-draft = Delete draft
invoices-delete-draft-confirm = Delete this draft?
invoices-delete-draft-description = Drafts have no number, so the sequence is unaffected.
invoices-draft-deleted = Draft deleted

# Issued invoice: actions.
invoices-more-actions = More actions
invoices-duplicate = Duplicate as new draft
invoices-duplicated = Draft created from this invoice
invoices-create-credit = Create credit note
invoices-credit-confirm = Create a credit note?
invoices-credit-confirm-description = A draft credit note for the full amount is created. Adjust the lines for a partial credit, then issue it.
invoices-credit-confirm-action = Create draft
invoices-credit-created = Credit note draft created
invoices-action-failed = Failed
invoices-number-label = invoice number
invoices-imported = Imported
invoices-pdf = PDF
invoices-send = Send
invoices-view-label = Invoice view
invoices-view-details = Details
invoices-view-document = Document
invoices-open-pdf = Open PDF
invoices-archive-original = Original PDF { $date } · SHA-256 { $hash }…
invoices-archive-generated = PDF archived { $date } · SHA-256 { $hash }…
invoices-archive-imported = Recorded without its original PDF: the other tool’s copy is the legal one
invoices-archive-pending = PDF archived on first download

# Issued invoice: timeline.
invoices-step-issued = Issued
invoices-step-sent = Sent
invoices-step-due = Due
invoices-step-paid = Paid
invoices-step-partly-paid = Partly paid
invoices-step-credited = Credited
invoices-step-not-yet = Not yet
invoices-step-by-credit-note = By credit note

# Issued invoice: payment.
invoices-panel-payment = Payment
invoices-paid-in-full = Paid in full
invoices-outstanding = Outstanding
invoices-received-of = { $paid } received of { $total }
invoices-record-payment = Record payment
invoices-payment-recorded = Payment recorded
invoices-payment-received-on = Received on
invoices-payment-amount = Amount ({ $currency })
invoices-payment-amount-eur = Credited in EUR
invoices-payment-amount-eur-hint = Gross euros from your bank statement, before fees. Leave empty to use the ECB rate of that day.
invoices-payment-fees = Bank fees (EUR)
invoices-payment-fees-hint = Tracked apart, not deducted.
invoices-payment-method = Method
invoices-payment-reference = Bank reference
invoices-payment-save = Save payment
invoices-payment-source-ecb = ECB { $rate }
invoices-payment-source-bank = bank statement
invoices-payment-fees-line = fees { $amount }
invoices-payment-remove = Remove
invoices-payment-remove-confirm = Remove this payment?
invoices-payment-remove-description = The invoice status and your revenue figures update immediately.
invoices-payment-removed = Payment removed

# Issued invoice: sending.
invoices-sent-on = Sent on { $date }
invoices-undo = Undo
invoices-marked-not-sent = Marked as not sent
invoices-mark-sent = Mark as sent
invoices-marked-sent = Marked as sent
invoices-email-to = To
invoices-email-cc = CC
invoices-email-subject = Subject
invoices-email-message = Message
invoices-email-copy-to = Copy to
invoices-email-copy-cc = Copy cc
invoices-email-copy-subject = Copy subject
invoices-email-copy-message = Copy message
invoices-email-open = Open in mail app

# Issued invoice: credit notes.
invoices-panel-credited = Credited invoice
invoices-panel-credit-notes = Credit notes
invoices-draft-credit-note = Draft credit note

# Issued invoice: the readable sheet.
invoices-billed-to = Billed to
invoices-vat-number = VAT { $number }
invoices-service-period = Service period
invoices-reference = Ref. { $reference }
invoices-col-service = Service
invoices-col-qty = Qty
invoices-col-rate = Rate
invoices-col-amount = Amount
invoices-subtotal = Subtotal
invoices-vat = VAT
invoices-vat-rate = VAT { $rate }%
invoices-total-credited = Total credited
invoices-total-due = Total due



# Editor.
invoices-editor-saved = Draft saved
invoices-editor-issued = { $kind ->
    [credit_note] Credit note { $number } issued
   *[invoice] Invoice { $number } issued
 }
invoices-editor-recorded = Invoice { $number } recorded
invoices-editor-no-client-text = Invoices are prefilled from the client’s details.
invoices-editor-no-business = Your business details are missing
invoices-editor-no-business-text = Fill them in under Settings → Business before issuing: they are printed on the invoice.
invoices-editor-tab-preview = Preview
invoices-editor-original = Original invoice
invoices-editor-number = Invoice number
invoices-editor-number-hint = Exactly as on the original.
invoices-editor-number-placeholder = INV-2026-001
invoices-editor-original-pdf = Original PDF
invoices-editor-original-pdf-hint = Archived as the legal original.
invoices-editor-client-period = Client and period
invoices-editor-client = Client
invoices-editor-client-placeholder = Choose a client
invoices-editor-month = Billing month
invoices-editor-month-hint = Sets the period, service date and issue date.
invoices-editor-issue-date = Issue date
invoices-editor-period-start = Period start
invoices-editor-period-end = Period end
invoices-editor-service-date = Service date
invoices-editor-service-date-hint = When the service was completed (VAT chargeability).
invoices-editor-due-date = Due date
invoices-editor-due-hint = { $days ->
    [one] Issue date + { $days } day
   *[other] Issue date + { $days } days
 }
invoices-editor-services = Services
invoices-editor-description = Description
invoices-editor-work-order = Work order
invoices-editor-work-order-placeholder = WO-…
invoices-editor-hours = Hours
invoices-editor-days = Days
invoices-editor-quantity = Quantity
invoices-editor-unit = Unit
invoices-unit-hour = h
invoices-unit-day = day
invoices-unit-unit = unit
invoices-editor-rate = Rate ({ $currency })
invoices-editor-tasks = Tasks
invoices-editor-tasks-hint = One per line. Printed under Work orders.
invoices-editor-move-up = Move up
invoices-editor-move-down = Move down
invoices-editor-remove-line = Remove line
invoices-editor-add-line = Add line
invoices-editor-terms = Terms and tax
invoices-editor-reference = Reference / purchase order
invoices-editor-reference-hint = Contract or Work Order reference.
invoices-editor-language = Language
invoices-editor-currency = Currency
invoices-editor-payment-days = Payment terms (days)
invoices-editor-regime = VAT regime
invoices-editor-vat-rate = VAT rate (%)
invoices-editor-payment-text = Payment terms text
invoices-editor-payment-text-hint = Leave empty for the standard sentence.
invoices-editor-notes = Notes
invoices-editor-notes-hint = Printed on the invoice.
invoices-editor-reverse-charge-vat = Reverse charge needs the client’s VAT number. Add it on the client page.
invoices-editor-choose-client = Choose a client to see the preview.
invoices-editor-total-hours = { $hours } h
invoices-editor-unsaved = Unsaved changes
invoices-editor-record = Record invoice
invoices-editor-save = Save draft
invoices-editor-issue = { $kind ->
    [credit_note] Issue credit note
   *[invoice] Issue invoice
 }
invoices-editor-issuing = Issuing…
invoices-issue-confirm = { $kind ->
    [credit_note] Issue this credit note?
   *[invoice] Issue this invoice?
 }
# Follows the total, in bold.
invoices-issue-confirm-body = to { $client }. It receives the next number in the sequence and becomes final: it can no longer be edited or deleted, only corrected with a credit note. The PDF is archived.
invoices-preview-title = Invoice preview

# Timeit import (editor).
invoices-timeit-import = Import from Timeit
invoices-timeit-description = Billable time grouped by project. Each project becomes a line with its sessions as tasks.
invoices-timeit-none = No billable sessions in this export.
invoices-timeit-hours = { $hours } h
invoices-timeit-sessions = { $count ->
    [one] { $count } session
   *[other] { $count } sessions
 }
invoices-timeit-tracked-in = tracked in { $currency }
invoices-timeit-replace = Replace the current lines
invoices-timeit-imported = { $count ->
    [one] { $count } line imported
   *[other] { $count } lines imported
 }
invoices-timeit-add = { $count ->
    [one] Add { $count } line
   *[other] Add { $count } lines
 }

# Errors when recording an existing invoice (actions.ts).
invoices-import-number-required = Enter the invoice number
invoices-import-original-not-pdf = The original must be a PDF.
