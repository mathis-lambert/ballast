## domain — Français
## Valeurs métier affichées dans plusieurs parties (src/i18n/domain/*) : régimes de TVA, unités, moyens de paiement, périodes.

regime-fr_franchise = France — franchise en base de TVA (art. 293 B du CGI)
regime-fr_vat = France — TVA facturée
regime-eu_reverse_charge = Entreprise de l’UE — autoliquidation
regime-non_eu_export = Hors UE — hors du champ de la TVA française
regime-short-fr_franchise = France · franchise en base de TVA
regime-short-fr_vat = France · TVA
regime-short-eu_reverse_charge = UE · autoliquidation
regime-short-non_eu_export = Hors UE

unit-short-hour = h
unit-short-day = j

payment-method-bank_transfer = Virement
payment-method-card = Carte
payment-method-other = Autre

# Une période de déclaration trimestrielle (« 2026-Q4 »).
period-quarter = T{ $quarter } { $year }

# Le résultat d’une vérification VIES d’un numéro de TVA.
vies-status-valid = Valide sur VIES
vies-status-invalid = Refusé par VIES
vies-status-unavailable = VIES indisponible
vies-status-error = Échec de la vérification
vies-status-never = Jamais vérifié

# Taux de cotisation URSSAF par défaut (src/core/compliance/urssaf.ts).
contribution-social = Cotisations sociales (SSI, activité libérale)
contribution-cfp = Contribution à la formation professionnelle (CFP)
contribution-vl = Versement libératoire de l’impôt sur le revenu

# Ce qu’un jeton d’API ou une app connectée peut faire.
scope-read = Lecture
    .description = Clients, factures, paiements, chiffre d’affaires et déclarations.
scope-write = Préparation
    .description = Créer des clients et des brouillons de factures, enregistrer des paiements.
scope-issue = Émission
    .description = Attribuer les numéros définitifs. Une facture émise ne peut pas être annulée.

# Langues dans lesquelles une facture peut être rédigée.
language-en = Anglais
language-fr = Français
