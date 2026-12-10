## assistant — English
## The Tally panel: header, welcome and starters, activity, approvals, generative blocks.

# Entry points (overview ask bar, palette).
assistant-ask = Ask { -assistant }
assistant-ask-bar =
    .placeholder = Ask { -assistant }, e.g. “prepare November’s invoice for Acme with 37.5 hours”

# Header and composer.
assistant-not-set-up = Not set up
assistant-new-conversation = New conversation
assistant-close = Close (Esc)
assistant-composer = Message
    .placeholder = Ask { -assistant }…
assistant-stop = Stop
assistant-send = Send
assistant-error = Something went wrong.
assistant-provider-error = The model provider returned an error. Check the model name and API key.
assistant-not-configured-error = The assistant isn’t configured: set AI_API_KEY.
assistant-rate-limited = Slow down a little.

# What the header says while a turn runs.
assistant-thinking = Thinking…
assistant-writing = Writing…
assistant-tool-running = { $tool }…

# Welcome screen.
assistant-hello = Hi, I’m { -assistant }.
assistant-safety = { -assistant } asks before issuing, recording or deleting anything.
assistant-setup-title = { -assistant } isn’t set up
assistant-setup-intro = It works with any OpenAI-compatible API. Add an API key to the server environment and restart:
# Followed by a link (assistant-setup-link), then a full stop.
assistant-setup-privacy = Your data goes only to the provider you configure. External agents can also connect through MCP: see
assistant-setup-link = Settings → Agents

# Opening line and starters, per page. Starters are sent to { -assistant } as written.
assistant-hello-invoice = Ask about this invoice, or tell me what to do with it.
assistant-starter-invoice-paid = Has this invoice been paid?
assistant-starter-invoice-reminder = Draft a polite payment reminder for it
assistant-starter-invoice-credit = Create a credit note for this invoice
assistant-hello-client = Ask about this client, or prepare their next invoice.
assistant-starter-client-owes = What does this client owe me, and since when?
assistant-starter-client-invoice = Prepare this month’s invoice for this client
assistant-starter-client-vat = Check this client’s VAT number
assistant-hello-revenue = Ask about money in, declarations and thresholds.
assistant-starter-urssaf = What do I declare to URSSAF this month?
assistant-starter-year-months = Show my year month by month
assistant-starter-franchise = How close am I to the VAT franchise threshold?
assistant-hello-compliance = Ask what to file, and I’ll prepare the figures.
assistant-starter-file-now = What do I need to file now?
assistant-starter-des = Prepare this month’s DES figures
assistant-starter-vat-check = Which VAT numbers need checking?
assistant-hello-invoices = Find, prepare or chase invoices.
assistant-starter-unpaid = What’s still unpaid, and since when?
assistant-starter-main-client = Prepare this month’s invoice for my main client
assistant-starter-awaiting = Show the invoices awaiting payment
assistant-hello-overview = Invoices, clients, payments and declarations: ask, or tell me what to prepare.
assistant-starter-year = How is my year going?
assistant-starter-declare = What do I need to declare this month?

# Tools, as the activity line and the trail say them: doing, then done.
assistant-tool-get-overview = Reading the overview
assistant-tool-get-overview-done = Read the overview
assistant-tool-list-clients = Looking up clients
assistant-tool-list-clients-done = Looked up clients
assistant-tool-get-client = Opening the client
assistant-tool-get-client-done = Opened the client
assistant-tool-list-invoices = Searching invoices
assistant-tool-list-invoices-done = Searched invoices
assistant-tool-get-invoice = Opening the invoice
assistant-tool-get-invoice-done = Opened the invoice
assistant-tool-get-revenue = Reading revenue
assistant-tool-get-revenue-done = Read revenue
assistant-tool-get-receipts-ledger = Reading the receipts ledger
assistant-tool-get-receipts-ledger-done = Read the receipts ledger
assistant-tool-get-urssaf-declaration = Computing the URSSAF figures
assistant-tool-get-urssaf-declaration-done = Computed the URSSAF figures
assistant-tool-get-des = Computing the DES
assistant-tool-get-des-done = Computed the DES
assistant-tool-prepare-monthly-invoice = Preparing the draft
assistant-tool-prepare-monthly-invoice-done = Prepared a draft
assistant-tool-create-invoice-draft = Creating a draft
assistant-tool-create-invoice-draft-done = Created a draft
assistant-tool-update-invoice-draft = Updating the draft
assistant-tool-update-invoice-draft-done = Updated the draft
assistant-tool-delete-invoice-draft = Deleting the draft
assistant-tool-delete-invoice-draft-done = Deleted the draft
assistant-tool-create-credit-note = Creating a credit note draft
assistant-tool-create-credit-note-done = Created a credit note draft
assistant-tool-create-client = Creating the client
assistant-tool-create-client-done = Created the client
assistant-tool-update-client = Updating the client
assistant-tool-update-client-done = Updated the client
assistant-tool-mark-invoice-sent = Marking as sent
assistant-tool-mark-invoice-sent-done = Marked as sent
assistant-tool-check-vat-number = Checking VIES
assistant-tool-check-vat-number-done = Checked VIES
assistant-tool-record-payment = Recording the payment
assistant-tool-record-payment-done = Recorded the payment
assistant-tool-issue-invoice = Issuing the invoice
assistant-tool-issue-invoice-done = Issued the invoice
assistant-tool-show = Laying out the answer
assistant-tool-show-done = Showed the answer
assistant-tool-failed = { $tool } failed: { $error }
assistant-tool-error = error
assistant-tool-declined = { $tool }: declined

# Approval cards.
assistant-approve-issue = Issue this invoice?
assistant-approve-issue-note = It gets the next legal number and becomes final. Only a credit note can correct it.
assistant-approve-issue-action = Issue
assistant-approve-payment = Record this payment?
assistant-approve-client = Update this client?
assistant-approve-client-note = Replaces the client’s details (address, emails, VAT number, rate) with what { -assistant } prepared.
assistant-approve-draft = Update this draft?
assistant-approve-draft-note = Replaces the draft’s dates, lines and terms.
assistant-approve-delete-draft = Delete this draft?
assistant-approve-delete-draft-note = Drafts have no number, so the sequence is unaffected.
assistant-approve-sent = Change the sent status?
assistant-approve-default = Approve this action?
assistant-approve = Approve
assistant-decline = Decline
# After the amount: "1,200.00 EUR received on 3 Nov 2026".
assistant-payment-received = { $currency } received on { $date }
assistant-payment-credited = ({ $amount } EUR credited)
assistant-payment-ecb = (EUR at the ECB rate)
assistant-payment-fees = { $amount } EUR fees

# Blocks shown in answers.
assistant-block-failed = This view couldn’t be shown.
assistant-more-invoices = { $count ->
    [one] { $count } more invoice in Invoices
   *[other] { $count } more invoices in Invoices
 }
assistant-credit-note = Credit note
assistant-more-lines = { $count ->
    [one] + { $count } more line
   *[other] + { $count } more lines
 }
assistant-left = { $amount } left
assistant-total = Total
assistant-review-draft = Review draft
assistant-hourly-rate = { $rate }/h
assistant-days = { $count ->
    [one] { $count } day
   *[other] { $count } days
 }
assistant-invoices = { $count ->
    [one] { $count } invoice
   *[other] { $count } invoices
 }
assistant-owes = Owes
assistant-nothing = Nothing
assistant-overdue = { $count } overdue
assistant-pays-in = Pays in
assistant-last-invoice = Last invoice
assistant-received-in = Received in { $year }
assistant-invoiced-in = Invoiced in { $year }
assistant-awaiting = Awaiting payment
assistant-contributions = Contributions, est.
assistant-franchise = VAT franchise
assistant-share-of = { $percent }% of { $limit }
assistant-month-by-month = { $year } month by month
assistant-urssaf-revenue = Revenue to declare
assistant-urssaf-amount = amount to declare
assistant-filed = Filed { $date }
assistant-percent = { $value }%
assistant-urssaf-received = { $amount } received
assistant-urssaf-fees = { $amount } fees not deducted
assistant-tool-get-business-profile = Reading your business profile
assistant-tool-get-business-profile-done = Read your business profile
assistant-tool-get-settings = Reading settings
assistant-tool-get-settings-done = Read settings
assistant-tool-update-business-profile = Updating your business profile
assistant-tool-update-business-profile-done = Updated your business profile
assistant-tool-update-settings = Updating settings
assistant-tool-update-settings-done = Updated settings
assistant-tool-file-urssaf-declaration = Recording the URSSAF declaration
assistant-tool-file-urssaf-declaration-done = Recorded the URSSAF declaration
assistant-tool-get-urssaf-filing-options = Finding receipts to declare
assistant-tool-get-urssaf-filing-options-done = Found receipts to declare
assistant-tool-record-existing-invoice = Recording an existing invoice
assistant-tool-record-existing-invoice-done = Recorded an existing invoice
assistant-tool-list-projects = Reading projects
assistant-tool-list-projects-done = Read projects
assistant-tool-list-time = Reading tracked time
assistant-tool-list-time-done = Read tracked time
assistant-tool-get-unbilled-time = Totting up unbilled time
assistant-tool-get-unbilled-time-done = Totted up unbilled time
assistant-tool-get-budget-usage = Checking contract volumes
assistant-tool-get-budget-usage-done = Checked contract volumes
assistant-tool-start-timer = Starting the timer
assistant-tool-start-timer-done = Started the timer
assistant-tool-stop-timer = Stopping the timer
assistant-tool-stop-timer-done = Stopped the timer
assistant-tool-log-time = Logging time
assistant-tool-log-time-done = Logged time
assistant-tool-update-time-entry = Editing a session
assistant-tool-update-time-entry-done = Edited a session
assistant-tool-delete-time-entry = Deleting a session
assistant-tool-delete-time-entry-done = Deleted a session
assistant-tool-save-project = Saving the project
assistant-tool-save-project-done = Saved the project
assistant-tool-set-contract = Setting the contract volume
assistant-tool-set-contract-done = Set the contract volume
assistant-tool-invoice-time = Invoicing tracked time
assistant-tool-invoice-time-done = Invoiced tracked time
assistant-tool-attach-sessions-to-invoice = Linking sessions to the invoice
assistant-tool-attach-sessions-to-invoice-done = Linked sessions to the invoice
