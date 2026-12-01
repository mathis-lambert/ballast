## invoices — Français

# Invoice statuses (src/i18n/domain/invoice.ts).
invoice-status-draft = Brouillon
invoice-status-issued = Émise
invoice-status-sent = Envoyée
invoice-status-partially_paid = Payée en partie
invoice-status-paid = Payée
invoice-status-overdue = En retard
invoice-status-credited = Annulée par avoir

# Page titles and navigation.
invoices-title = Factures
invoices-new-title = Nouvelle facture
invoices-import-title = Enregistrer une facture existante
invoices-detail-title = Facture

# Invoice list page.
invoices-nothing-awaiting = Aucun paiement en attente.
invoices-awaiting = en attente de paiement
invoices-overdue-amount = { $amount } en retard
invoices-record-existing = Saisir une facture existante
invoices-empty-title = Aucune facture pour l’instant
invoices-empty-create = Créer une facture
invoices-empty-record = Enregistrer une facture existante
invoices-empty-text = Vous facturiez avec un autre outil ? Enregistrez d’abord ces factures.
invoices-filter-label = Filtrer les factures
invoices-filter-all = Toutes
invoices-filter-open = En attente de paiement
invoices-filter-overdue = En retard
invoices-filter-drafts = Brouillons
invoices-filter-paid = Payées
invoices-filter-credit = Avoirs
invoices-search =
    .placeholder = Rechercher un numéro, un client, une référence
    .aria-label = Rechercher des factures
invoices-no-results = Aucun résultat pour « { $query } ».
invoices-empty-view = Rien dans cette vue.

# Invoice rows (src/components/invoices/invoice-list.tsx).
invoices-list-empty = Rien pour l’instant.
invoices-line-draft = Brouillon, sans numéro
invoices-line-issued = Émise, pas encore envoyée
invoices-line-left = { $amount } restants
invoices-line-credited = Annulée par avoir
invoices-draft-number = Brouillon
invoices-credit-note = Avoir
invoices-not-issued = Pas encore émise
invoices-recorded-elsewhere = Enregistrée depuis un autre outil
invoices-issued-on = Émise le { $date }
invoices-download-pdf = Télécharger le PDF

# New invoice and import pages.
invoices-add-client-first = Ajoutez d’abord un client
invoices-add-client-text = Les factures sont préremplies à partir des informations légales du client, de sa devise, de son tarif et de son régime de TVA.
invoices-new-client = Nouveau client
invoices-import-add-client = Ajoutez d’abord le client
invoices-import-description = Saisissez-la exactement telle qu’émise avec l’autre outil.

# Draft page.
invoices-draft-title = { $kind ->
    [credit_note] Brouillon d’avoir
   *[invoice] Brouillon de facture
 }
# Around the credited invoice's number, a link.
invoices-draft-credits = Avoir sur la facture
invoices-draft-credits-after = . Ajustez les quantités pour un avoir partiel.
invoices-draft-for = { $kind ->
    [credit_note] Pour { $client }. Numéroté à l’émission.
   *[invoice] Pour { $client }. Numérotée à l’émission.
 }
invoices-delete-draft = Supprimer le brouillon
invoices-delete-draft-confirm = Supprimer ce brouillon ?
invoices-delete-draft-description = Les brouillons n’ont pas de numéro : la séquence n’est pas affectée.
invoices-draft-deleted = Brouillon supprimé

# Issued invoice: actions.
invoices-more-actions = Plus d’actions
invoices-duplicate = Dupliquer en nouveau brouillon
invoices-duplicated = Brouillon créé à partir de cette facture
invoices-create-credit = Créer un avoir
invoices-credit-confirm = Créer un avoir ?
invoices-credit-confirm-description = Un brouillon d’avoir est créé pour le montant total. Ajustez les lignes pour un avoir partiel, puis émettez-le.
invoices-credit-confirm-action = Créer le brouillon
invoices-credit-created = Brouillon d’avoir créé
invoices-action-failed = Échec
invoices-number-label = le numéro de facture
invoices-imported = Importée
invoices-pdf = PDF
invoices-send = Envoyer
invoices-view-label = Affichage de la facture
invoices-view-details = Détails
invoices-view-document = Document
invoices-open-pdf = Ouvrir le PDF
invoices-archive-original = PDF d’origine { $date } · SHA-256 { $hash }…
invoices-archive-generated = PDF archivé { $date } · SHA-256 { $hash }…
invoices-archive-imported = Enregistrée sans son PDF d’origine : l’exemplaire de l’autre outil fait foi
invoices-archive-pending = PDF archivé au premier téléchargement

# Issued invoice: timeline.
invoices-step-issued = Émise
invoices-step-sent = Envoyée
invoices-step-due = Échéance
invoices-step-paid = Payée
invoices-step-partly-paid = Payée en partie
invoices-step-credited = Annulée
invoices-step-not-yet = Pas encore
invoices-step-by-credit-note = Par avoir

# Issued invoice: payment.
invoices-panel-payment = Paiement
invoices-paid-in-full = Payée intégralement
invoices-outstanding = Reste à payer
invoices-received-of = { $paid } reçus sur { $total }
invoices-record-payment = Enregistrer un paiement
invoices-payment-recorded = Paiement enregistré
invoices-payment-received-on = Reçu le
invoices-payment-amount = Montant ({ $currency })
invoices-payment-amount-eur = Crédité en EUR
invoices-payment-amount-eur-hint = Montant brut en euros sur votre relevé bancaire, avant frais. Laissez vide pour appliquer le taux BCE du jour.
invoices-payment-fees = Frais bancaires (EUR)
invoices-payment-fees-hint = Suivis à part, non déduits.
invoices-payment-method = Moyen de paiement
invoices-payment-reference = Référence bancaire
invoices-payment-save = Enregistrer le paiement
invoices-payment-source-ecb = BCE { $rate }
invoices-payment-source-bank = relevé bancaire
invoices-payment-fees-line = frais { $amount }
invoices-payment-remove = Retirer
invoices-payment-remove-confirm = Retirer ce paiement ?
invoices-payment-remove-description = Le statut de la facture et vos chiffres de recettes sont mis à jour immédiatement.
invoices-payment-removed = Paiement retiré

# Issued invoice: sending.
invoices-sent-on = Envoyée le { $date }
invoices-undo = Annuler
invoices-marked-not-sent = Marquée comme non envoyée
invoices-mark-sent = Marquer comme envoyée
invoices-marked-sent = Marquée comme envoyée
invoices-email-to = À
invoices-email-cc = Cc
invoices-email-subject = Objet
invoices-email-message = Message
invoices-email-copy-to = Copier le destinataire
invoices-email-copy-cc = Copier les destinataires en copie
invoices-email-copy-subject = Copier l’objet
invoices-email-copy-message = Copier le message
invoices-email-open = Ouvrir dans la messagerie

# Issued invoice: credit notes.
invoices-panel-credited = Facture annulée
invoices-panel-credit-notes = Avoirs
invoices-draft-credit-note = Brouillon d’avoir

# Issued invoice: the readable sheet.
invoices-billed-to = Facturé à
invoices-vat-number = TVA { $number }
invoices-service-period = Période de prestation
invoices-reference = Réf. { $reference }
invoices-col-service = Prestation
invoices-col-qty = Qté
invoices-col-rate = Tarif
invoices-col-amount = Montant
invoices-subtotal = Sous-total
invoices-vat = TVA
invoices-vat-rate = TVA { $rate } %
invoices-total-credited = Total de l’avoir
invoices-total-due = Total à payer



# Editor.
invoices-editor-saved = Brouillon enregistré
invoices-editor-issued = { $kind ->
    [credit_note] Avoir { $number } émis
   *[invoice] Facture { $number } émise
 }
invoices-editor-recorded = Facture { $number } enregistrée
invoices-editor-no-client-text = Les factures sont préremplies à partir des informations du client.
invoices-editor-no-business = Les informations de votre entreprise manquent
invoices-editor-no-business-text = Renseignez-les dans Réglages → Entreprise avant d’émettre : elles sont imprimées sur la facture.
invoices-editor-tab-preview = Aperçu
invoices-editor-original = Facture d’origine
invoices-editor-number = Numéro de facture
invoices-editor-number-hint = Exactement comme sur l’original.
invoices-editor-number-placeholder = FAC-2026-001
invoices-editor-original-pdf = PDF d’origine
invoices-editor-original-pdf-hint = Archivé comme original légal.
invoices-editor-client-period = Client et période
invoices-editor-client = Client
invoices-editor-client-placeholder = Choisissez un client
invoices-editor-month = Mois facturé
invoices-editor-month-hint = Définit la période, la date de prestation et la date d’émission.
invoices-editor-issue-date = Date d’émission
invoices-editor-period-start = Début de période
invoices-editor-period-end = Fin de période
invoices-editor-service-date = Date de prestation
invoices-editor-service-date-hint = Date d’achèvement de la prestation (exigibilité de la TVA).
invoices-editor-due-date = Date d’échéance
invoices-editor-due-hint = { $days ->
    [one] Date d’émission + { $days } jour
   *[other] Date d’émission + { $days } jours
 }
invoices-editor-services = Prestations
invoices-editor-description = Description
invoices-editor-work-order = Bon de commande
invoices-editor-work-order-placeholder = WO-…
invoices-editor-hours = Heures
invoices-editor-days = Jours
invoices-editor-quantity = Quantité
invoices-editor-unit = Unité
invoices-unit-hour = h
invoices-unit-day = jour
invoices-unit-unit = unité
invoices-editor-rate = Tarif ({ $currency })
invoices-editor-tasks = Tâches
invoices-editor-tasks-hint = Une par ligne. Imprimées sous les bons de commande.
invoices-editor-move-up = Monter
invoices-editor-move-down = Descendre
invoices-editor-remove-line = Supprimer la ligne
invoices-editor-add-line = Ajouter une ligne
invoices-editor-terms = Conditions et TVA
invoices-editor-reference = Référence / bon de commande
invoices-editor-reference-hint = Référence du contrat ou du bon de commande.
invoices-editor-language = Langue
invoices-editor-currency = Devise
invoices-editor-payment-days = Délai de paiement (jours)
invoices-editor-regime = Régime de TVA
invoices-editor-vat-rate = Taux de TVA (%)
invoices-editor-payment-text = Texte des conditions de paiement
invoices-editor-payment-text-hint = Laissez vide pour la phrase standard.
invoices-editor-notes = Notes
invoices-editor-notes-hint = Imprimées sur la facture.
invoices-editor-reverse-charge-vat = L’autoliquidation exige le numéro de TVA du client. Ajoutez-le sur la fiche du client.
invoices-editor-choose-client = Choisissez un client pour voir l’aperçu.
invoices-editor-total-hours = { $hours } h
invoices-editor-unsaved = Modifications non enregistrées
invoices-editor-record = Enregistrer la facture
invoices-editor-save = Enregistrer le brouillon
invoices-editor-issue = { $kind ->
    [credit_note] Émettre l’avoir
   *[invoice] Émettre la facture
 }
invoices-editor-issuing = Émission…
invoices-issue-confirm = { $kind ->
    [credit_note] Émettre cet avoir ?
   *[invoice] Émettre cette facture ?
 }
# Follows the total, in bold.
invoices-issue-confirm-body = { $kind ->
    [credit_note] pour { $client }. Il reçoit le numéro suivant de la séquence et devient définitif : il ne pourra plus être modifié ni supprimé, seulement corrigé par un autre avoir. Le PDF est archivé.
   *[invoice] pour { $client }. Elle reçoit le numéro suivant de la séquence et devient définitive : elle ne pourra plus être modifiée ni supprimée, seulement corrigée par un avoir. Le PDF est archivé.
 }
invoices-preview-title = Aperçu de la facture

# Timeit import (editor).
invoices-timeit-import = Importer depuis Timeit
invoices-timeit-description = Temps facturable regroupé par projet. Chaque projet devient une ligne, avec ses sessions comme tâches.
invoices-timeit-none = Aucune session facturable dans cet export.
invoices-timeit-hours = { $hours } h
invoices-timeit-sessions = { $count ->
    [one] { $count } session
   *[other] { $count } sessions
 }
invoices-timeit-tracked-in = suivi en { $currency }
invoices-timeit-replace = Remplacer les lignes actuelles
invoices-timeit-imported = { $count ->
    [one] { $count } ligne importée
   *[other] { $count } lignes importées
 }
invoices-timeit-add = { $count ->
    [one] Ajouter { $count } ligne
   *[other] Ajouter { $count } lignes
 }

# Errors when recording an existing invoice (actions.ts).
invoices-import-number-required = Saisissez le numéro de facture
invoices-import-original-not-pdf = L’original doit être un PDF.
