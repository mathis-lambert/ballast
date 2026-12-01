## domain — English
## Business values shown in several areas (src/i18n/domain/*): VAT regimes, units, payment methods, periods.

regime-fr_franchise = France — VAT franchise (art. 293 B CGI)
regime-fr_vat = France — VAT charged
regime-eu_reverse_charge = EU business — reverse charge
regime-non_eu_export = Outside the EU — out of scope of French VAT
regime-short-fr_franchise = France · VAT franchise
regime-short-fr_vat = France · VAT
regime-short-eu_reverse_charge = EU · reverse charge
regime-short-non_eu_export = Outside the EU

unit-short-hour = h
unit-short-day = d

payment-method-bank_transfer = Bank transfer
payment-method-card = Card
payment-method-other = Other

# A quarterly declaration period ("2026-Q4").
period-quarter = Q{ $quarter } { $year }

# The result of a VIES check on a VAT number.
vies-status-valid = Valid on VIES
vies-status-invalid = Refused by VIES
vies-status-unavailable = VIES unavailable
vies-status-error = Check failed
vies-status-never = Never checked

# Default URSSAF contribution rates (src/core/compliance/urssaf.ts).
contribution-social = Social contributions (SSI, liberal activity)
contribution-cfp = Training contribution (CFP)
contribution-vl = Income tax withholding (versement libératoire)

# What an API token or a connected app may do.
scope-read = Read
    .description = Clients, invoices, payments, revenue and declarations.
scope-write = Prepare
    .description = Create clients and draft invoices, record payments.
scope-issue = Issue
    .description = Assign definitive numbers. Issued invoices can’t be undone.

# Languages an invoice can be written in.
language-en = English
language-fr = French
