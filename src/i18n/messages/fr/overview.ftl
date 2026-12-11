## overview — Français
## La page d’accueil (src/app/(app)/page.tsx, src/components/overview/overview.tsx).

overview-title = Vue d’ensemble
overview-loading = Chargement
overview-greeting-clear = Tout est en ordre, { $name }.
overview-greeting = { $part ->
    [morning] Bonjour
    [afternoon] Bonjour
   *[evening] Bonsoir
 }, { $name }. { $count ->
    [one] Une chose vous attend.
   *[other] { $count } choses vous attendent.
 }

overview-section-next-steps = À faire
overview-section-year = { $year } à ce jour
overview-section-money = Argent en mouvement
overview-section-months = Mois par mois
overview-section-owed = Qui vous doit de l’argent
overview-section-activity = Activité récente
overview-link-all-invoices = Toutes les factures
overview-link-full-log = Journal complet

# Prochaines étapes (construites dans src/server/services/overview/overview.ts). Montants et dates arrivent formatés.
overview-all-caught-up = Vous êtes à jour
overview-steps-more = +{ $count } de plus
overview-step-setup = Renseignez votre entreprise
overview-step-setup-detail = Nom, SIREN, numéro de TVA et compte bancaire figurent sur chaque facture.
overview-step-bill = Facturer { $month } à { $client }
overview-step-bill-detail = { $rate }/h · paiement à { $days } jours
overview-step-bill-time = { $hours } h suivies, pas encore facturées
overview-step-budget-warn = { $client } : le volume est presque atteint
overview-step-budget-over = { $client } : volume convenu dépassé
overview-step-budget-detail = { $used } h sur { $volume } h jusqu’au { $to }
overview-action-invoice-time = Facturer les heures
overview-action-see-time = Voir le temps
overview-step-overdue = { $number } est en retard de { $days ->
    [one] { $days } jour
   *[other] { $days } jours
 }
overview-step-overdue-detail = { $client } vous doit { $amount }
overview-step-draft = { $creditNote ->
    [yes] Un avoir
   *[no] Un brouillon
 } pour { $client } attend d’être émis
overview-step-draft-detail = { $amount } · pas encore numéroté
overview-step-send = Envoyer { $number } à { $client }
overview-step-send-detail = { $amount } · émise, pas encore marquée comme envoyée
overview-step-des = Déposer la DES de { $period }
overview-step-des-detail = { $amount } à déclarer · { $due }
overview-step-urssaf = Déclarer le chiffre d’affaires de { $period } à l’URSSAF
overview-step-urssaf-detail = { $amount } encaissés · { $due }
overview-step-vies-refused = Le numéro de TVA de { $client } a été refusé par VIES
overview-step-vies-refused-detail = Dernière vérification le { $date } : corrigez-le avant de facturer en autoliquidation
overview-step-vies-check = Vérifier le numéro de TVA de { $client } sur VIES
overview-step-vies-check-detail = Dernière vérification le { $date } : { $status ->
    [valid] valide
    [invalid] refusé
    [unavailable] VIES indisponible
   *[error] échec
 }
overview-step-vies-never = Jamais vérifié : gardez une preuve pour l’autoliquidation
overview-step-vies-many = Vérifier { $count } numéros de TVA sur VIES
overview-step-vies-many-detail = { $more ->
    [0] { $names }
   *[other] { $names } et { $more } de plus
 } : gardez une preuve pour l’autoliquidation
overview-action-open-settings = Ouvrir les réglages
overview-action-create = Créer
overview-action-follow-up = Relancer
overview-action-review = Relire
overview-action-send = Envoyer
overview-action-prepare = Préparer
overview-action-check = Vérifier

# Argent en mouvement. Les deux montants s’affichent en gras avant chaque moitié de la phrase.
overview-money-open = facturés et en route vers vous,
overview-money-paid = déjà encaissés cette année.
overview-money-bar-label = Montants par étape, en euros
overview-stage-title = { $label } : { $amount }
overview-stage-draft = Brouillons
overview-stage-to_send = À envoyer
overview-stage-awaiting = En attente de paiement
overview-stage-overdue = En retard
overview-stage-paid = Encaissé en { $year }
overview-stage-count = { $count ->
    [one] { $count } facture
   *[other] { $count } factures
 }

# La carte de l’année.
overview-year-received = Encaissé en { $year }
overview-year-invoiced = Facturé en { $year }
overview-year-contributions = Cotisations estimées
overview-year-franchise = Seuil de franchise en base de TVA
overview-year-franchise-share = { $percent } % de { $base }
overview-year-base-threshold = Seuil de base
overview-year-franchise-limits = Seuil de base { $base } · majoré { $higher } ({ $year })

# Qui vous doit de l’argent.
overview-owed-none = Personne ne vous doit rien pour l’instant.
overview-owed-overdue = { $count ->
    [one] { $count } facture ouverte
   *[other] { $count } factures ouvertes
 } · { $days ->
    [one] { $days } jour de retard
   *[other] { $days } jours de retard
 }
overview-owed-next-due = { $count ->
    [one] { $count } facture ouverte
   *[other] { $count } factures ouvertes
 } · prochaine échéance le { $date }
overview-owed-no-due = { $count ->
    [one] { $count } facture ouverte
   *[other] { $count } factures ouvertes
 } · sans échéance
overview-owed-more = { $count ->
    [one] { $count } autre client
   *[other] { $count } autres clients
 } avec des factures ouvertes

# Activité récente : l’auteur en gras, puis ce qu’il a fait. $who vaut « user » (vous) ou « other » ;
# $number est le numéro du document, ou vide.
overview-activity-none = Aucune activité pour l’instant.
overview-actor-you = Vous
overview-actor-assistant = L’assistant
overview-event-issue = { $who ->
    [user] avez émis
   *[other] a émis
 } { $creditNote ->
    [yes] l’avoir
   *[no] la facture
 } { $number }
overview-event-create_draft = { $who ->
    [user] avez préparé
   *[other] a préparé
 } { $creditNote ->
    [yes] un avoir
   *[no] une facture
 }
overview-event-update_draft = { $who ->
    [user] avez modifié
   *[other] a modifié
 } un brouillon { $number }
overview-event-delete_draft = { $who ->
    [user] avez supprimé
   *[other] a supprimé
 } un brouillon { $number }
overview-event-import = { $who ->
    [user] avez enregistré
   *[other] a enregistré
 } une facture d’un autre outil { $number }
overview-event-record_payment = { $who ->
    [user] avez enregistré
   *[other] a enregistré
 } un paiement { $number }
overview-event-delete_payment = { $who ->
    [user] avez retiré
   *[other] a retiré
 } un paiement { $number }
overview-event-mark_sent = { $who ->
    [user] avez marqué
   *[other] a marqué
 } une facture comme envoyée { $number }
overview-event-create = { $who ->
    [user] avez créé
   *[other] a créé
 } { $entity ->
    [client] un client
   *[other] { $entityName }
 }
overview-event-update = { $who ->
    [user] avez modifié
   *[other] a modifié
 } { $entity ->
    [client] un client
    [business_profile] le profil de l’entreprise
    [document_series] une série de numérotation
    [preferences] les préférences
   *[other] { $entityName }
 }
overview-event-vies_check = { $who ->
    [user] avez vérifié
   *[other] a vérifié
 } un numéro de TVA
overview-event-des_filed = { $who ->
    [user] avez déposé
   *[other] a déposé
 } une DES { $number }
overview-event-urssaf_filed = { $who ->
    [user] avez déclaré
   *[other] a déclaré
 } le chiffre d’affaires à l’URSSAF
overview-event-oauth_consent = { $who ->
    [user] avez connecté
   *[other] a connecté
 } une application
overview-event-oauth_disconnect = { $who ->
    [user] avez déconnecté
   *[other] a déconnecté
 } une application
overview-event-create_token = { $who ->
    [user] avez créé
   *[other] a créé
 } un jeton d’API
overview-event-revoke_token = { $who ->
    [user] avez révoqué
   *[other] a révoqué
 } un jeton d’API
overview-time-now = à l’instant
overview-time-minutes = il y a { $minutes } min
overview-time-hours = il y a { $hours } h
overview-time-days = { $days ->
    [one] il y a { $days } jour
   *[other] il y a { $days } jours
 }
