## clients — Français

clients-title = Clients
clients-client-title = Client
clients-new = Nouveau client
# Après un montant, dans la description de la page et sous le solde d’un client.
clients-empty-title = Aucun client pour l’instant
clients-empty-action = Ajouter votre premier client
clients-empty-body = Un client réunit les informations légales, la devise, le tarif et le régime de TVA qui préremplissent chaque facture.
clients-filter-label = Filtrer les clients
clients-tab-active = Actifs
clients-tab-archived = Archivés
clients-noun-one = client
clients-noun-other = clients
clients-archived-empty = Aucun client archivé.
clients-invoices-last = { $count ->
    [one] { $count } facture · dernière le { $date }
   *[other] { $count } factures · dernière le { $date }
 }
clients-no-invoices = Aucune facture pour l’instant
clients-paid-up = À jour
clients-overdue = { $count } en retard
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
clients-stat-last-invoice = Dernière facture
clients-view-label = Vue du client
clients-save = Enregistrer le client
clients-no-invoices-for-client = Aucune facture pour ce client pour l’instant.
clients-billing = Facturation
clients-row-send-to = Envoi à
clients-row-rate = Tarif
clients-row-vat = TVA
clients-row-address = Adresse
clients-no-billing-email = Aucun e-mail de facturation
clients-cc = Cc { $emails }
clients-pay-days = { $days ->
    [one] { $days } jour pour payer
   *[other] { $days } jours pour payer
 }
clients-vat-number = Numéro de TVA
clients-notes = Notes

# Vérification VIES du numéro de TVA d’un client.
clients-vies-checked = Vérifié le { $date }
clients-vies-ref = réf.
clients-vies-recorded = Vérification VIES enregistrée
clients-vies-check = Vérifier sur VIES
clients-vies-check-again = Vérifier à nouveau

# Le formulaire client.
clients-saved = Client enregistré
clients-create = Créer le client
clients-section-company = Entreprise
clients-section-billing = Facturation
clients-section-vat = TVA
clients-section-email = E-mail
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
clients-field-timesheet = Joindre le relevé d’heures aux factures du temps suivi
clients-field-timesheet-hint = Le choix par défaut ; chaque facture peut toujours l’inclure ou non.
clients-field-regime = Régime de TVA
clients-field-vat-rate = Taux de TVA (%)
clients-regime-suggested = D’après le pays et le numéro de TVA, le régime habituel serait « { $regime } ».
clients-field-email-subject = Objet de l’e-mail
clients-field-email-body = Corps de l’e-mail
clients-field-notes = Notes internes
clients-field-notes-hint = Jamais imprimées.

clients-time = Temps
}
clients-time-volume = Volume convenu
clients-nav-label = Clients ou projets
clients-tab-overview = Vue d’ensemble
clients-tab-billing = Facturation
clients-tab-info = Infos
clients-field-website = Site web
clients-field-website-hint = Son icône devient le logo du client, sauf si vous en importez un.
clients-logo = Logo
clients-logo-uploaded = Logo importé.
clients-logo-from-site = Icône de { $site }.
clients-logo-site-none = { $site } n’a pas d’icône utilisable : les initiales s’affichent.
clients-logo-none = Indiquez le site web pour utiliser son icône, ou importez un logo.
clients-logo-upload = Importer un logo
clients-logo-replace = Remplacer
clients-logo-remove = Retirer
clients-logo-updated = Logo mis à jour
clients-logo-removed = Logo retiré
clients-projects-default-rate = Taux par défaut : { $rate }.
clients-projects-no-rate = Pas de taux par défaut.
clients-side-payments = Paiements
clients-invoice-time = Facturer
clients-prop-unbilled-label = Non facturé
clients-prop-unbilled = { $hours } h à facturer
clients-prop-all-billed = Tout est facturé
clients-prop-volume = { $used } / { $volume } h
clients-prop-due = { $amount } à encaisser
clients-prop-invoiced = { $amount } en { $year }
clients-prop-invoiced-none = Rien en { $year }
clients-prop-pays-in = Paie en { $days } j en moyenne
clients-prop-terms-hint = Échéance : { $days } jours
clients-prop-invoices = { $count ->
    [one] 1 facture
   *[other] { $count } factures
}
clients-prop-last-invoice = La dernière le { $date }
clients-prop-language = { $language ->
    [fr] Factures en français
   *[other] Factures en anglais
}
clients-row-terms = Délai de paiement
clients-row-language = Langue des factures
clients-col-rate = Taux
