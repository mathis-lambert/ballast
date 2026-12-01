# Compliance notes

What Ballast implements for a French entrepreneur individuel under the micro-entreprise regime and the VAT franchise, and why. Research checked on 30 November 2026. Entries marked **to verify** could not be confirmed on the primary text (Légifrance and BOFIP were not reachable from the research tool) or are open questions. This is not legal advice.

## Invoice mentions

Required on every invoice (service-public.gouv.fr F31808), all printed by the default template:

- issue date and a unique number in a continuous chronological sequence;
- date the service was completed when it differs from the issue date (*service date*, plus the service period);
- seller: name with "EI", address, SIREN (and SIRET, APE), intra-EU VAT number;
- buyer: name, address, VAT number for intra-EU B2B;
- description, quantity, unit price excluding VAT, VAT rate or exemption reference, totals;
- due date, early-payment discount terms, late-payment penalty rate, the €40 recovery fee.

**New mentions from the e-invoicing reform** (décret 2022-1299): customer SIREN, category of operation ("prestation de services"), option for VAT on debits, delivery address. The DGFiP FAQ (1 Sept 2026) applies the first ones from 1 September 2026 without limiting them to e-invoices; service-public lists 1 September 2027 for micro-entreprises. **To verify.** The app prints the category of operation by default (it costs nothing); foreign customers have no SIREN, so their registration and VAT numbers are shown instead.

## VAT regimes

| Regime | When | Mention (default) | DES |
| --- | --- | --- | --- |
| `fr_franchise` | Customer in France, seller under the franchise | TVA non applicable, art. 293 B du CGI | No |
| `fr_vat` | Seller charges French VAT | Rate and VAT amount | No |
| `eu_reverse_charge` | B2B services to an EU business (art. 259-1° CGI) | Autoliquidation, art. 196 of Directive 2006/112/EC | Yes |
| `non_eu_export` | Business customer outside the EU | Out of scope of French VAT, art. 259-1° CGI | No |

- "Autoliquidation" is required for intra-EU B2B services (CGI art. 242 nonies A, I-13°). The art. 196 reference is common practice.
- Whether "art. 293 B" should *also* appear on intra-EU invoices is debated: the supply is taxed in the customer's state, so 293 B is not the relevant ground. The default prints only the reverse-charge mention; tick `eu_reverse_charge` on the 293 B mention in Settings if your accountant prefers both. **Open question.**
- A franchisé must still have an intra-EU VAT number to invoice EU businesses (F37527). It is requested from the SIE.
- Franchise thresholds for services in 2026: €37,500 / €41,250 (the €25,000 single threshold of the 2025 budget was abandoned). See *Thresholds* below.

## Late payment and discounts

B2B invoices must state the penalty rate (at least three times the legal interest rate; L441-10 Code de commerce), the €40 fixed recovery compensation (D441-5) and early-payment discount terms ("Escompte pour paiement anticipé : néant"). For a foreign customer these apply when French law governs the contract, the default for a French provider. All three are editable mentions.

## Currency and exchange rates

- Invoices may be issued in a foreign currency (DKK here). French VAT amounts would have to be shown in euros, which is not the case under reverse charge or franchise.
- Conversions for VAT and the DES use the **last ECB euro reference rate published on or before the chargeability date** (customs: "cours … fixé par la BCE, connu au jour de l'exigibilité de la taxe"). Weekends and TARGET holidays fall back to the previous publication: for 31 October 2026 (a Saturday), the rate is the one of 30 October, 7.4735 DKK per EUR.
- Rates come from `data-api.ecb.europa.eu` and are cached with their date and source.

## DES (déclaration européenne de services)

- Monthly, for each month in which VAT on an intra-EU service became chargeable in the customer's state; due by the **10th working day of the following month**; free; online on douane.gouv.fr (or paper form cerfa 13694 for franchisés).
- Chargeability for services: completion of the service (or earlier down payment). For continuous services billed monthly, the end of each monthly period. The app uses the service date, then the period end, then the issue date.
- Value: taxable amount excluding VAT in euros, per customer VAT number, rounded to the euro (half up, per customer total). Credit notes reduce the month in which they are chargeable. **To verify**: rounding method (BOFIP 979-PGP not reachable).
- Working days: the default counts Saturdays as working days ("jour ouvrable"), which gives the earlier deadline. It can be changed in Settings.
- Payment date is irrelevant: an October service paid on 1 November is in the October DES and in November's URSSAF revenue.

## Thresholds

The Revenue page tracks the legal thresholds that apply to the seller's tax status (Settings → Business → Tax status: micro-entreprise or real regime, main activity, VAT franchise, versement libératoire). Figures live in one table, `src/core/compliance/thresholds.ts`, by year. Research checked on 1 December 2026.

| Threshold | Applies to | 2025 | 2026 | Rule |
|---|---|---|---|---|
| Micro-entreprise ceiling | micro | services €77,700 · sales €188,700 | services €83,600 · sales €203,100 (fixed for 2026–2028) | Over two years in a row: the micro regime ends on 1 January of the next year |
| VAT franchise (art. 293 B CGI) | franchise | services €37,500 / €41,250 · sales €85,000 / €93,500 | same | Over the base: VAT from 1 January N+1; over the higher: VAT immediately |
| Simplified real regime ceiling | real | services €254,000 · sales €840,000 | services €286,000 · sales €945,000 | Over two years in a row: normal real regime |
| Retirement quarters | micro | 150 × SMIC (€11.88) = €1,782 income per quarter | €1,803 (SMIC €12.02) | Revenue per quarter = income ÷ (1 − allowance: 34 % BNC, 50 % BIC services, 71 % sales); max 4. **Estimate**: CIPAV professions differ |
| Dedicated bank account | micro | €10,000 | €10,000 | Required after two years in a row over it |
| CFE exemption | micro | €5,000 | €5,000 | No CFE for N+2 when revenue of N is at or under it |
| Versement libératoire | micro, option on | RFR N-2 ≤ €28,797 per share | ≤ €29,315 per share (€29,579 announced for 2027) | Checked on the tax notice, not computed |

Micro figures are measured on money received; real-regime figures on invoiced revenue (excl. VAT, ECB rates). Mixed activities (sales and services) are not modelled: pick the main one.

### Yearly update

No official API publishes these figures. Each January (after the finance law and the SMIC revaluation), add the new year to `TABLE` in `thresholds.ts`, update this section and the unit tests in `tests/unit/thresholds.test.ts`. Until then, the app falls back to the latest known year and shows a warning on the Revenue page.

## URSSAF

- Micro-entrepreneur contributions are computed on **receipts**, on the date received, gross: bank or card fees are never deducted.
- 2026 rates for a non-regulated liberal activity (SSI, e.g. APE 6201Z): 25.6 % social contributions, 0.2 % training contribution (CFP, **to verify**), optional 2.2 % income-tax withholding. All configurable.
- Monthly declarations are due the last day of the following month (quarterly: the month after the quarter).
- The receipts ledger (livre des recettes) lists date, customer, nature, amount, payment method and invoice reference, in date order (art. L123-28 Code de commerce, art. 50-0 CGI). Export it as CSV from Revenue.

## Electronic invoicing reform

Calendar per the DGFiP FAQ (version 1 September 2026):

- **1 September 2026**: every business must be able to *receive* e-invoices through a certified platform (plateforme agréée). Choose one even if you only bill foreign customers.
- **1 September 2027**: micro-entreprises must *issue* domestic B2B invoices electronically and *e-report* international B2B transactions (such as services to EU customers), invoice by invoice, through their platform. Franchisés report every two months (**to verify**).
- Payment-data e-reporting does not apply to reverse-charge operations.

A PDF produced by this app is not a regulatory e-invoice. It remains the right format for foreign customers. Structured formats (Factur-X, UBL, CII) and a platform connector are planned as exporters from the issued snapshot; see ARCHITECTURE.md.

## Retention

Invoices are kept 10 years (L123-22 Code de commerce; tax law requires 6). Issued documents can't be deleted, the first PDF is archived with its hash, and monthly backups are kept indefinitely by the backup service. Keep an off-site copy: see BACKUP.md.

## VIES

VAT numbers are checked with the European Commission's REST service. An invalid number comes back with HTTP 200 and `INVALID`; `MS_UNAVAILABLE`, `TIMEOUT` and similar mean "retry later" and are stored as *unavailable*, never as invalid. When your own VAT number is recognised by VIES, it is sent as requester so the answer carries a consultation number (proof of the check). If VIES doesn't recognise it yet, the check is retried without it.

## Sources

- https://entreprendre.service-public.gouv.fr/vosdroits/F31808 (invoice mentions)
- https://entreprendre.service-public.gouv.fr/vosdroits/F37527 (intra-EU VAT number, reverse charge)
- https://entreprendre.service-public.gouv.fr/vosdroits/F36232 and https://www.urssaf.fr (2026 contribution rates)
- https://www.impots.gouv.fr/foire-aux-questions-je-decouvre-la-facturation-electronique (reform FAQ, 1 Sept 2026)
- https://www.impots.gouv.fr/facturation-electronique-donnees-de-facture (new invoice data)
- https://www.douane.gouv.fr/fiche/la-declaration-europeenne-de-services-des (DES)
- https://data-api.ecb.europa.eu (reference rates)
- https://ec.europa.eu/taxation_customs/vies/ (VIES)
