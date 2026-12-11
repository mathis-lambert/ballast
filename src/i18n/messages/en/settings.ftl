## settings — English
## Settings tabs (profile, tax status, numbering, appearance, legal mentions, email, agents and API, security) and the activity log.

settings-title = Settings
settings-sections = Settings sections

## Tabs, by group

settings-group-business = Business
settings-group-invoices = Invoices
settings-group-workspace = Workspace
settings-tab-business = Profile
settings-tab-tax = Tax status
settings-tab-invoicing = Numbering
settings-tab-appearance = Appearance
settings-tab-legal = Legal mentions
settings-tab-email = Email
settings-tab-agents = Agents & API
settings-tab-security = Security

settings-welcome-title = Welcome
settings-welcome-description = Start with your business details and bank account: they appear on every invoice.
settings-profile-first = Save your profile first.

## Profile

settings-missing = Missing on your invoices: { $fields }.
settings-missing-siren = SIREN
settings-missing-vat-number = VAT number
settings-missing-iban = IBAN
settings-missing-bic = BIC
settings-missing-email = email
settings-identity = Identity
settings-identity-description = Your legal name and registration numbers.
settings-legal-name = Legal name
    .placeholder = First and last name
settings-legal-status = Legal status
    .hint = “EI” is required next to an entrepreneur individuel’s name.
settings-trade-name = Trade name
    .hint = Shown at the top instead of your name.
settings-activity = Activity
    .placeholder = AI & Software Engineering Consultancy
settings-siren = SIREN
settings-siret = SIRET
settings-ape = APE code
settings-vat-number = Intra-community VAT number
    .hint = Required for intra-EU services, even under the VAT franchise.
settings-activity-start = Activity start date
    .hint = Declarations before it are hidden.
settings-address-contact = Address and contact
settings-address = Address
settings-address-line2 = Address line 2
settings-postal-code = Postal code
settings-city = City
settings-country = Country
settings-email = Email
settings-phone = Phone
settings-website = Website
settings-bank = Bank account
settings-bank-description = Printed in the payment details of each invoice.
settings-beneficiary = Beneficiary
settings-bank-name = Bank
    .placeholder = Example Bank
settings-iban = IBAN
settings-bic = BIC / SWIFT
settings-save-profile = Save profile
settings-profile-saved = Business details saved

## Tax status

settings-regime = Regime
settings-regime-description = Sets the legal thresholds and the returns you have to file.
settings-tax-status = Tax regime
settings-activity-kind = Main activity
settings-vat-franchise = VAT franchise (franchise en base de TVA)
    .hint = No French VAT is charged; domestic invoices carry the art. 293 B mention.
settings-versement-liberatoire = Versement libératoire
    .hint = Income tax paid with your URSSAF contributions. Micro-entreprise only.
settings-tax-saved = Tax status saved
settings-declarations = Declarations
settings-declarations-description = How often you declare, and how deadlines are counted.
settings-urssaf-frequency = URSSAF declarations
settings-urssaf-monthly = Monthly
settings-urssaf-quarterly = Quarterly
settings-des-saturday = Count Saturdays as working days for the DES deadline
    .hint = “Jour ouvrable” includes Saturdays; keeping this on gives the earlier, safer deadline.
settings-declarations-saved = Declarations saved
settings-rates = Contribution rates
settings-rates-description = Used to estimate what URSSAF will ask on the money you receive. URSSAF computes the real amount.
# Default contribution rates, by id (src/core/compliance/urssaf.ts).
settings-rate-input = { $label } rate
settings-rates-saved = Rates saved

## Numbering

settings-invoice-numbers = Invoice numbers
settings-credit-note-numbers = Credit note numbers
settings-next-number = Next number:
settings-format = Format
    .hint = Tokens: { $tokens }
settings-sequence = Sequence
settings-sequence-yearly = Restart every year
settings-sequence-never = Never restart
settings-next-value = Next sequence value ({ $period })
    .hint = To continue a series started elsewhere. Used numbers can’t be reused.
settings-next-value-all = Next sequence value (all time)
settings-numbering-saved = Numbering saved
settings-defaults = Defaults
settings-defaults-description = Applied to new clients and invoices.
settings-timezone = Time zone
    .hint = Decides what “today” means for dates and overdue invoices.
settings-default-language = Default invoice language
settings-default-terms = Default payment terms (days)
settings-preferences-saved = Preferences saved

## Appearance

settings-logo = Logo
settings-logo-description = PNG, JPEG, WebP or SVG, up to 2 MB. Shown at the top left of the PDF.
settings-logo-current = Current logo
settings-logo-upload = Upload
settings-logo-updated = Logo updated
settings-logo-remove = Remove
settings-logo-removed = Logo removed
settings-color = Color
settings-accent = Accent color
    .hint = Used for the total due, the one figure the client looks for.
settings-accent-use = Use { $color }
settings-accent-custom = Custom color
settings-accent-pick = Pick a custom color
settings-accent-total-due = Total due
settings-content = Content
settings-work-orders = Show the work orders and tasks section
    .hint = Lists the tasks behind each line, when the invoice has some.
settings-extra-legal = Additional legal text
    .hint = Printed in the footer. E.g. professional insurance details.
settings-save-appearance = Save appearance
settings-appearance-saved = Appearance saved

## Legal mentions

settings-mentions-notice = Defaults follow French rules checked in November 2026 (sources in docs/COMPLIANCE.md). Review them when the law changes.
# Default mentions, by id (src/core/tax/regimes.ts). Their printed text is document content and stays as stored.
settings-mention-vat-franchise = VAT franchise
settings-mention-reverse-charge = Reverse charge (EU B2B services)
settings-mention-out-of-scope = Services outside the EU
settings-mention-late-penalties = Late payment penalties
settings-mention-recovery-fee = €40 recovery fee
settings-mention-no-discount = Early payment discount
settings-mention-operation-category = Category of operation
settings-placement-vat = Next to VAT
settings-placement-terms = Payment terms
settings-placement-footer = Footer
settings-mention-print = Print this mention
settings-mention-regimes = Applies to (none ticked = all regimes)
settings-save-mentions = Save legal mentions
settings-mentions-saved = Legal mentions saved

## Email

settings-email-subject = Subject
settings-email-body = Body
settings-email-insert = Insert at the cursor
settings-email-preview = Preview with { $number } · { $client }
settings-email-preview-sample = Preview with a sample invoice · { $client }
# The seller's name in the preview when the profile has none yet.
settings-email-sample-seller = You
settings-save-template = Save template
settings-email-template = Default message
settings-email-template-description = The message prepared when you send an invoice. A client can have its own, in its billing tab.
settings-email-saved = Email template saved

## Agents and API

settings-connect-description = One MCP endpoint for every AI app. Each app only gets the permissions you grant when it signs in.
settings-connect-pick = AI app
settings-client-other = Other
settings-copy-config = Copy the configuration
settings-open-in = Add to { $app }
settings-step-approve = Sign in to { $app } in the window that opens and choose what the app may do.
settings-step-paste-url = Paste the MCP URL and add the connector.
settings-step-claude-1 = In Claude (web or desktop), open Settings → Connectors and choose Add custom connector.
settings-step-chatgpt-1 = In ChatGPT, open Settings → Apps & Connectors → Advanced settings and turn on developer mode.
settings-step-chatgpt-2 = Choose Create, paste the MCP URL and pick OAuth as the authentication.
settings-step-run-command = Run this command in your terminal.
settings-step-claude-code-2 = In Claude Code, type /mcp, pick { $app } and sign in.
settings-step-cursor-1 = Add it in one click, or paste this into ~/.cursor/mcp.json.
settings-step-vscode-1 = Add it in one click, or run this command.
settings-step-lechat-1 = In Le Chat, open Intelligence → Connectors, choose Add connector, then Custom MCP connector.
settings-step-other-1 = Create a token with the New token button below.
settings-step-other-2 = Send it in an Authorization: Bearer header with every request to this URL.
settings-step-other-3 = The REST API is described in
settings-access = Access
settings-access-description = Apps signed in through OAuth and API tokens. Disconnecting or revoking cuts access at once.
settings-access-empty = No app or token has access yet.
settings-access-past = { $count ->
    [one] 1 revoked or signed out
   *[other] { $count } revoked or signed out
}

settings-connect = Connect an AI app
settings-copy-mcp-url = Copy MCP URL
settings-copy-command = Copy command
settings-app-not-signed-in = Not signed in
settings-app-no-access = no access granted
settings-last-used = last used { $date }
settings-never-used = never used
settings-created = created { $date }
settings-revoked = revoked { $date }
settings-app-disconnect = Disconnect
settings-app-disconnect-title = Disconnect { $name }?
settings-app-disconnect-description = Its tokens stop working immediately. It can connect again only with your approval.
settings-app-disconnected = App disconnected
settings-token-new = New token
settings-token-name = Name
    .placeholder = Backup script
settings-token-permissions = Permissions
settings-token-create = Create token
settings-token-created = Copy this token now: it won’t be shown again.
settings-token-copy = Copy token
settings-token-revoke = Revoke
settings-token-revoke-title = Revoke this token?
settings-token-revoke-description = Integrations using it stop working immediately.
settings-token-revoked = Token revoked
settings-assistant = In-app assistant
settings-assistant-description = Any OpenAI-compatible API, configured in the server environment.
settings-assistant-status = Status
settings-assistant-ready = Ready
settings-assistant-not-configured = Not configured: set { $variable } on the server
settings-assistant-provider = Provider
settings-assistant-model = Model

## Security

settings-password = Password
settings-password-description = Signed in as { $email }. Changing it signs out your other devices.
settings-password-current = Current password
settings-password-new = New password
    .hint = At least { $min } characters.
settings-password-revoke-agents = Also revoke all API tokens and connected apps
settings-password-change = Change password
settings-password-changed = Password changed
settings-sessions = Active sessions
settings-sessions-description = { $count ->
    [one] { $count } signed-in device. Expired sessions are removed.
   *[other] { $count } signed-in devices. Expired sessions are removed.
 }
settings-noun-session-one = session
settings-noun-session-other = sessions
settings-session-current = This device
settings-session-expires = Expires on { $date }
settings-session-active = active { $date }
settings-session-sign-out = Sign out
settings-session-signed-out = Session signed out
settings-sessions-others = Sign out other sessions
settings-sessions-others-title = Sign out all other sessions?
settings-sessions-others-confirm = Sign out others
settings-sessions-others-done = Other sessions signed out
settings-browser-unknown = Unknown browser
settings-browser-generic = Browser
settings-browser-on = { $browser } on { $os }
settings-activity-log = Activity
settings-activity-log-description = Every change, by you, the assistant or a connected app. Append-only.
settings-activity-full-log = Full log
settings-activity-older = { $count ->
    [one] { $count } older entry in the full log
   *[other] { $count } older entries in the full log
 }

## Errors returned by the settings actions

settings-error-logo-missing = Choose an image.
settings-error-logo-type = Use a PNG, JPEG, WebP or SVG image.
settings-error-logo-script = This SVG contains scripts; export it again without them.
settings-error-token-name = Name the token
settings-error-token-scopes = Pick at least one permission.
settings-error-password-incorrect = The current password is incorrect.
settings-error-password-incorrect-field = Incorrect password

## Activity log

settings-activity-title = Activity log
settings-activity-description = Every change made by you, the assistant, connected apps and API tokens. Append-only: entries can’t be edited or deleted.
settings-activity-filter = Filter by actor
settings-activity-filter-all = Everyone
settings-activity-filter-oauth = Connected apps
settings-activity-filter-token = API tokens
settings-activity-empty = No activity.
settings-activity-range = { $from }–{ $to } of { $total }
settings-activity-newer = Newer
settings-activity-older-page = Older
settings-actor-you = You
settings-actor-assistant = { -assistant }
settings-actor-token = Token { $name }

# What an entry did, from the audit log's action names. $actor is "user" (you) or "other", for languages
# where the verb agrees with who acted.
settings-log-action-create = created
settings-log-action-update = updated
settings-log-action-import = imported
settings-log-action-archive = archived
settings-log-action-unarchive = restored
settings-log-action-create_draft = created a draft
settings-log-action-update_draft = edited a draft
settings-log-action-delete_draft = deleted a draft
settings-log-action-issue = issued
settings-log-action-mark_sent = marked as sent
settings-log-action-unmark_sent = marked as not sent
settings-log-action-archive_pdf = archived the PDF
settings-log-action-record_payment = recorded a payment
settings-log-action-delete_payment = deleted a payment
settings-log-action-des_filed = filed the DES
settings-log-action-des_receipt = added the DES receipt
settings-log-action-vies_check = checked a VAT number
settings-log-action-set_logo = set the logo
settings-log-action-remove_logo = removed the logo
settings-log-action-create_token = created
settings-log-action-revoke_token = revoked
settings-log-action-revoke_session = signed out
settings-log-action-revoke_other_sessions = signed out other sessions
settings-log-action-revoke_all_agent_access = revoked all agent access
settings-log-action-change_password = changed the password
settings-log-action-oauth_consent = approved
settings-log-action-oauth_disconnect = disconnected
settings-log-action-oauth_refresh_reuse = reused a refresh token
# What an entry was about, from the audit log's entity names.
settings-log-entity-client = client
settings-log-entity-invoice = invoice
settings-log-entity-credit_note = credit note
settings-log-entity-payment = payment
settings-log-entity-des_declaration = DES
settings-log-entity-vat_check = VAT check
settings-log-entity-business_profile = business profile
settings-log-entity-document_series = numbering
settings-log-entity-preferences = preferences
settings-log-entity-api_token = API token
settings-log-entity-session = session
settings-log-entity-security = security
settings-log-entity-user = account
settings-log-entity-oauth_client = connected app
