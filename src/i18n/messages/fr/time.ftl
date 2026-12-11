# Suivi du temps : la page Temps, projets et contrats, le minuteur, la facturation des heures.

time-title = Temps
time-week-range = { $from } – { $to }
time-week-this = Cette semaine
time-week-previous = Semaine précédente
time-week-next = Semaine suivante
time-add-session = Ajouter une session
time-projects = Projets
time-empty-title = Suivez vos premières heures
time-empty-body = Créez un projet pour un client, puis lancez le minuteur avec T.
time-empty-action = Créer un projet
time-budget-left = { $hours } h restantes
time-budget-over = { $hours } h de dépassement
time-rate-per-hour = { $rate } / h

## Minuteur
timer-start = Lancer le minuteur
timer-stop = Arrêter le minuteur
timer-switch = Basculer
timer-switch-hint = Renommer, ou basculer sur un autre projet
timer-untitled = Session sans titre
timer-picker-title = Minuteur
timer-picker-description = Nommez le travail, puis choisissez son projet.
timer-title =
    .placeholder = Sur quoi travaillez-vous ?
timer-start-on = Lancer sur
timer-switch-to = Basculer sur
timer-pick-project = projet
timer-running-here = en cours
timer-no-projects = Aucun projet. Créez-en un dans Clients → Projets.

## Édition d’une session
time-entry-new-title = Ajouter une session
time-entry-edit-title = Session
time-entry-description = Heures dans le fuseau de votre entreprise.
time-entry-running = Cette session est en cours : arrêtez le minuteur pour fixer sa fin.
time-entry-billed = Une facture émise facture cette session : elle ne peut plus changer.
time-entry-open-invoice = Ouvrir la facture
time-entry-project = Projet
time-entry-work = Travail
time-entry-day = Jour
time-entry-from = De
time-entry-to = À
time-entry-now = maintenant
time-entry-billable = Facturable
time-entry-time-invalid = Indiquez une heure comme 9:30.
time-entry-add = Ajouter
time-entry-added = Session ajoutée
time-entry-moved = Session déplacée
time-entry-saved = Session enregistrée
time-entry-delete = Supprimer
time-entry-delete-title = Supprimer cette session ?
time-entry-delete-body = Ses heures sortent de vos totaux et ne seront pas facturées.
time-entry-deleted = Session supprimée

## Facturer les heures
time-invoice-action = Facturer ces heures
time-invoice-title = Facturer les heures · { $client }
time-invoice-description = Une ligne par projet et par taux. Vous relisez le brouillon avant de l’émettre.
time-invoice-unbilled = Tout le non-facturé
time-invoice-last-month = Mois dernier
time-invoice-this-month = Ce mois-ci
time-invoice-from = Du
time-invoice-to = Au
time-invoice-summary = { $sessions ->
    [one] 1 session
   *[other] { $sessions } sessions
} · { $hours } h
time-invoice-over = { $excess } h au-delà du volume de { $volume } h ({ $from } – { $to }) : { $rule ->
    [excluded] laissées de côté.
   *[included] incluses.
}
time-invoice-exclude-over = Laisser de côté les heures au-delà du volume
time-invoice-other-currency = { $count ->
    [one] 1 session suivie dans une autre devise reste non facturée.
   *[other] { $count } sessions suivies dans une autre devise restent non facturées.
}
time-invoice-annex = Joindre le relevé d’heures
time-invoice-create = Créer le brouillon
time-invoice-creating = Création…
time-invoice-created = Brouillon créé avec { $hours } h

## Projets et contrats
time-projects-none = Aucun projet.
time-projects-no-clients = Ajoutez d’abord un client
time-projects-no-clients-body = Les projets appartiennent aux clients : leur taux et leur devise en viennent.
time-project-new = Nouveau projet
time-project-add = Ajouter un projet
time-project-edit = Modifier le projet
time-project-description = Son nom est le bon de commande des lignes de facture.
time-project-client = Client
time-project-name = Nom
    .placeholder = Plateforme d’agents
time-project-color = Couleur
time-project-rate = Taux horaire
time-project-rate-hint = Laissez vide pour le taux du client ({ $currency }).
time-project-billable = Facturable
time-project-archived = Archivé
time-project-archived-badge = Archivé
time-project-not-billable = Non facturable
time-project-create = Créer
time-project-created = Projet créé
time-project-saved = Projet enregistré
time-contract-add = Fixer un volume
time-contract-title = Volume · { $client }
time-contract-description = Remplace les conditions en cours à partir de sa date de début.
time-contract-hours = Heures
time-contract-period = Par
time-contract-per-week = semaine
time-contract-per-month = mois
time-contract-per-quarter = trimestre
time-contract-scope = S’applique à
time-contract-all-projects = Tous les projets
time-contract-starts = À partir du
time-contract-rate = Taux horaire
time-contract-over = Au-delà du volume
time-contract-over-ask = Demander à la facturation
time-contract-over-billable = Facturé
time-contract-over-not_billable = Non facturé
time-contract-over-ask-hint = Les heures au-delà du volume sont signalées ; vous décidez en facturant.
time-contract-over-billable-hint = Les heures au-delà du volume sont facturées comme les autres.
time-contract-over-not_billable-hint = Les heures au-delà du volume restent hors des factures.
time-contract-notes = Notes
time-contract-save = Enregistrer les conditions
time-contract-saved = Conditions enregistrées
time-contract-change = Modifier
time-contract-end = Terminer
time-contract-end-title = Terminer ce volume aujourd’hui ?
time-contract-end-body = Les heures à partir de demain n’ont plus de volume. Les périodes passées gardent le leur.
time-contract-ended = Volume terminé
time-contract-since = depuis le { $date }
time-contract-history = Volumes précédents
time-contract-summary-week = { $hours } h par semaine
time-contract-summary-month = { $hours } h par mois
time-contract-summary-quarter = { $hours } h par trimestre

## Vue de la période
time-view = Période
time-view-week = Semaine
time-view-month = Mois
time-month-previous = Mois précédent
time-month-next = Mois suivant
time-month-this = Ce mois-ci
time-by-client = Par client
time-activity = Activité
time-sessions = Sessions
time-period-empty = Rien de suivi sur cette période.
time-stat-hours = Heures
time-stat-hours-split = dont { $other } h non facturables
time-stat-value = CA généré
time-stat-currencies = { $count ->
    [one] 1 devise
   *[other] { $count } devises
}
time-stat-pace-month = En fin de mois
time-stat-pace-week = En fin de semaine
time-stat-per-day = Par jour travaillé
time-stat-unbilled = À facturer
time-stat-unbilled-none = Rien
time-client-volume = { $used } / { $volume } h convenues
time-client-volume-pace = { $hours } h à ce rythme
time-client-invoice = Facturer { $hours } h
time-client-draft = Ouvrir le brouillon
time-client-invoiced = Facturé
time-client-nothing = Non facturable
time-session-invoiced = Facturée
time-session-draft = Sur un brouillon
time-sessions-more = { $count ->
    [one] Afficher 1 jour de plus
   *[other] Afficher { $count } jours de plus
}
time-month-week = Sem.
time-month-open-week = Cliquez pour ouvrir la semaine
time-week-draw-hint = Glissez pour ajouter, déplacer ou redimensionner une session.
time-color-coral = Corail
time-color-orange = Orange
time-color-gold = Or
time-color-lime = Citron vert
time-color-green = Vert
time-color-teal = Sarcelle
time-color-cyan = Cyan
time-color-blue = Bleu
time-color-indigo = Indigo
time-color-purple = Violet
time-color-pink = Rose
time-color-slate = Ardoise
