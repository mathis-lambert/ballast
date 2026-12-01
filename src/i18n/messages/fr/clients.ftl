## clients — Français

clients-title = Clients
clients-client-title = Client
clients-new = Nouveau client
clients-active-count = { $count ->
    [one] { $count } client actif
   *[other] { $count } clients actifs
 }
# Après un montant, dans la description de la page et sous le solde d’un client.
clients-outstanding = à encaisser
clients-empty-title = Aucun client pour l’instant
clients-empty-action = Ajouter votre premier client
clients-empty-body = Un client réunit les informations légales, la devise, le tarif et le régime de TVA qui préremplissent chaque facture.
clients-filter-label = Filtrer les clients
clients-tab-active = Actifs
clients-tab-archived = Archivés
clients-noun-one = client
clients-noun-other = clients
clients-archived-empty = Aucun client archivé.
clients-rate-hourly = { $rate }/h
clients-days = { $count ->
    [one] { $count } jour
   *[other] { $count } jours
 }
clients-invoices-last = { $count ->
    [one] { $count } facture · dernière le { $date }
   *[other] { $count } factures · dernière le { $date }
 }
clients-no-invoices = Aucune facture pour l’instant
clients-paid-up = À jour
clients-overdue = { $count } en retard
clients-invoiced-year = Montants facturés en { $year }.


# La page d’un client.
clients-archived = Archivé
clients-archive = Archiver
clients-restore = Restaurer
clients-archived-toast = Client archivé
clients-restored-toast = Client restauré
clients-new-invoice = Nouvelle facture
clients-stat-outstanding = À encaisser
clients-stat-invoiced = Facturé en { $year }
clients-stat-pays-in = Délai de paiement
clients-stat-pays-in-none = Aucune facture payée pour l’instant
clients-stat-pays-in-note = { $terms ->
    [one] en moyenne · échéance à { $terms } jour
   *[other] en moyenne · échéance à { $terms } jours
 }
clients-stat-last-invoice = Dernière facture
clients-stat-invoices-total = { $count ->
    [one] { $count } facture au total
   *[other] { $count } factures au total
 }
clients-view-label = Vue du client
clients-tab-invoices = Factures
clients-tab-details = Informations
clients-save = Enregistrer le client
clients-no-invoices-for-client = Aucune facture pour ce client pour l’instant.
clients-billing = Facturation
clients-row-send-to = Envoi à
clients-row-rate = Tarif
clients-row-vat = TVA
clients-row-address = Adresse
clients-billing-email-copy = l’e-mail de facturation
clients-no-billing-email = Aucun e-mail de facturation
clients-cc = Cc { $emails }
clients-rate-per-hour = { $rate } de l’heure
clients-pay-days = { $days ->
    [one] { $days } jour pour payer
   *[other] { $days } jours pour payer
 }
clients-invoice-language = { $language ->
    [fr] factures en français
   *[other] factures en anglais
 }
clients-vat-number = Numéro de TVA
clients-notes = Notes

# Vérification VIES du numéro de TVA d’un client.
clients-vies-checked = Vérifié le { $date }
clients-vies-ref = réf.
clients-vies-ref-copy = le numéro de consultation
clients-vies-recorded = Vérification VIES enregistrée
clients-vies-check = Vérifier sur VIES
clients-vies-check-again = Vérifier à nouveau

# Le formulaire client.
clients-saved = Client enregistré
clients-create = Créer le client
clients-section-company = Entreprise
clients-section-billing = Facturation
clients-section-vat = TVA
clients-section-email = E-mail et notes
clients-section-email-description = Laissez les champs d’e-mail vides pour utiliser le modèle défini dans les réglages.
clients-field-legal-name = Raison sociale
clients-field-display-name = Nom court
clients-field-address = Adresse
clients-field-address-2 = Complément d’adresse
clients-field-postal-code = Code postal
clients-field-city = Ville
clients-field-region = Région / État
clients-field-country = Pays
clients-field-registration = Numéro d’immatriculation
clients-field-registration-hint = SIREN, CVR, numéro d’entreprise…
clients-field-vat-hint = Obligatoire pour l’autoliquidation. Vérifiez-le sur VIES depuis la page du client.
clients-field-billing-email = E-mail de facturation
clients-field-cc = Cc
clients-field-cc-hint = Séparés par des virgules.
clients-field-currency = Devise
clients-field-hourly-rate = Tarif horaire par défaut
clients-field-terms = Délai de paiement (jours)
clients-field-language = Langue des factures
clients-field-description = Description de ligne par défaut
clients-field-description-placeholder = Conseil en IA et en ingénierie logicielle
clients-field-regime = Régime de TVA
clients-field-vat-rate = Taux de TVA (%)
clients-regime-suggested = D’après le pays et le numéro de TVA, le régime habituel serait « { $regime } ».
clients-field-email-subject = Objet de l’e-mail
clients-field-email-body = Corps de l’e-mail
clients-field-notes = Notes internes
clients-field-notes-hint = Jamais imprimées.
