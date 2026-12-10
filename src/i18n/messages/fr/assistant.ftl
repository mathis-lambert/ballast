## assistant — Français
## Le panneau de Tally : en-tête, accueil et suggestions, activité, validations, blocs générés.

# Points d’entrée (barre de la vue d’ensemble, palette).
assistant-ask = Demander à { -assistant }
assistant-ask-bar =
    .placeholder = Demandez à { -assistant }, par ex. « prépare la facture de novembre pour Acme avec 37,5 heures »

# En-tête et zone de saisie.
assistant-not-set-up = Non configuré
assistant-new-conversation = Nouvelle conversation
assistant-close = Fermer (Échap)
assistant-composer = Message
    .placeholder = Demandez à { -assistant }…
assistant-stop = Arrêter
assistant-send = Envoyer
assistant-error = Une erreur s’est produite.
assistant-provider-error = Le fournisseur du modèle a renvoyé une erreur. Vérifiez le nom du modèle et la clé d’API.
assistant-not-configured-error = L’assistant n’est pas configuré : définissez AI_API_KEY.
assistant-rate-limited = Doucement, un instant.

# Ce que dit l’en-tête pendant un tour.
assistant-thinking = Réflexion…
assistant-writing = Rédaction…
assistant-tool-running = { $tool }…

# Écran d’accueil.
assistant-hello = Bonjour, je suis { -assistant }.
assistant-safety = { -assistant } demande votre accord avant d’émettre, d’enregistrer ou de supprimer quoi que ce soit.
assistant-setup-title = { -assistant } n’est pas configuré
assistant-setup-intro = Il fonctionne avec toute API compatible OpenAI. Ajoutez une clé d’API à l’environnement du serveur, puis redémarrez :
# Suivi d’un lien (assistant-setup-link), puis d’un point.
assistant-setup-privacy = Vos données ne vont qu’au fournisseur que vous configurez. Des agents externes peuvent aussi se connecter via MCP : voir
assistant-setup-link = Réglages → Agents

# Phrase d’accueil et suggestions, selon la page. Les suggestions sont envoyées telles quelles à { -assistant }.
assistant-hello-invoice = Posez une question sur cette facture, ou dites-moi quoi en faire.
assistant-starter-invoice-paid = Cette facture a-t-elle été payée ?
assistant-starter-invoice-reminder = Rédige une relance de paiement courtoise pour cette facture
assistant-starter-invoice-credit = Crée un avoir pour cette facture
assistant-hello-client = Posez une question sur ce client, ou préparez sa prochaine facture.
assistant-starter-client-owes = Combien ce client me doit-il, et depuis quand ?
assistant-starter-client-invoice = Prépare la facture de ce mois pour ce client
assistant-starter-client-vat = Vérifie le numéro de TVA de ce client
assistant-hello-revenue = Encaissements, déclarations et seuils : posez votre question.
assistant-starter-urssaf = Que dois-je déclarer à l’URSSAF ce mois-ci ?
assistant-starter-year-months = Montre mon année mois par mois
assistant-starter-franchise = Où en suis-je par rapport au seuil de franchise en base de TVA ?
assistant-hello-compliance = Demandez ce qu’il faut déclarer, je prépare les chiffres.
assistant-starter-file-now = Que dois-je déclarer maintenant ?
assistant-starter-des = Prépare les chiffres de la DES de ce mois
assistant-starter-vat-check = Quels numéros de TVA faut-il vérifier ?
assistant-hello-invoices = Retrouvez, préparez ou relancez des factures.
assistant-starter-unpaid = Qu’est-ce qui reste impayé, et depuis quand ?
assistant-starter-main-client = Prépare la facture de ce mois pour mon client principal
assistant-starter-awaiting = Montre les factures en attente de paiement
assistant-hello-overview = Factures, clients, paiements et déclarations : posez une question, ou dites-moi quoi préparer.
assistant-starter-year = Comment se passe mon année ?
assistant-starter-declare = Que dois-je déclarer ce mois-ci ?

# Les outils, tels que la ligne d’activité et l’historique les disent : en cours, puis fait.
assistant-tool-get-overview = Lecture de la vue d’ensemble
assistant-tool-get-overview-done = Vue d’ensemble lue
assistant-tool-list-clients = Recherche des clients
assistant-tool-list-clients-done = Clients consultés
assistant-tool-get-client = Ouverture du client
assistant-tool-get-client-done = Client ouvert
assistant-tool-list-invoices = Recherche des factures
assistant-tool-list-invoices-done = Factures recherchées
assistant-tool-get-invoice = Ouverture de la facture
assistant-tool-get-invoice-done = Facture ouverte
assistant-tool-get-revenue = Lecture du chiffre d’affaires
assistant-tool-get-revenue-done = Chiffre d’affaires lu
assistant-tool-get-receipts-ledger = Lecture du livre des recettes
assistant-tool-get-receipts-ledger-done = Livre des recettes lu
assistant-tool-get-urssaf-declaration = Calcul des montants URSSAF
assistant-tool-get-urssaf-declaration-done = Montants URSSAF calculés
assistant-tool-get-des = Calcul de la DES
assistant-tool-get-des-done = DES calculée
assistant-tool-prepare-monthly-invoice = Préparation du brouillon
assistant-tool-prepare-monthly-invoice-done = Brouillon préparé
assistant-tool-create-invoice-draft = Création d’un brouillon
assistant-tool-create-invoice-draft-done = Brouillon créé
assistant-tool-update-invoice-draft = Mise à jour du brouillon
assistant-tool-update-invoice-draft-done = Brouillon mis à jour
assistant-tool-delete-invoice-draft = Suppression du brouillon
assistant-tool-delete-invoice-draft-done = Brouillon supprimé
assistant-tool-create-credit-note = Création d’un brouillon d’avoir
assistant-tool-create-credit-note-done = Brouillon d’avoir créé
assistant-tool-create-client = Création du client
assistant-tool-create-client-done = Client créé
assistant-tool-update-client = Mise à jour du client
assistant-tool-update-client-done = Client mis à jour
assistant-tool-mark-invoice-sent = Marquage comme envoyée
assistant-tool-mark-invoice-sent-done = Marquée comme envoyée
assistant-tool-check-vat-number = Vérification VIES
assistant-tool-check-vat-number-done = VIES vérifié
assistant-tool-record-payment = Enregistrement du paiement
assistant-tool-record-payment-done = Paiement enregistré
assistant-tool-issue-invoice = Émission de la facture
assistant-tool-issue-invoice-done = Facture émise
assistant-tool-show = Mise en forme de la réponse
assistant-tool-show-done = Réponse affichée
assistant-tool-failed = { $tool } : échec ({ $error })
assistant-tool-error = erreur
assistant-tool-declined = { $tool } : refusé

# Cartes de validation.
assistant-approve-issue = Émettre cette facture ?
assistant-approve-issue-note = Elle reçoit le prochain numéro légal et devient définitive. Seul un avoir pourra la corriger.
assistant-approve-issue-action = Émettre
assistant-approve-payment = Enregistrer ce paiement ?
assistant-approve-client = Mettre à jour ce client ?
assistant-approve-client-note = Remplace les coordonnées du client (adresse, e-mails, numéro de TVA, taux) par ce que { -assistant } a préparé.
assistant-approve-draft = Mettre à jour ce brouillon ?
assistant-approve-draft-note = Remplace les dates, les lignes et les conditions du brouillon.
assistant-approve-delete-draft = Supprimer ce brouillon ?
assistant-approve-delete-draft-note = Les brouillons n’ont pas de numéro : la numérotation n’est pas affectée.
assistant-approve-sent = Modifier le statut d’envoi ?
assistant-approve-default = Autoriser cette action ?
assistant-approve = Autoriser
assistant-decline = Refuser
# Après le montant : « 1 200,00 EUR reçus le 3 novembre 2026 ».
assistant-payment-received = { $currency } reçus le { $date }
assistant-payment-credited = ({ $amount } EUR crédités)
assistant-payment-ecb = (en EUR au taux BCE)
assistant-payment-fees = { $amount } EUR de frais

# Blocs affichés dans les réponses.
assistant-block-failed = Cette vue n’a pas pu s’afficher.
assistant-more-invoices = { $count ->
    [one] { $count } autre facture dans Factures
   *[other] { $count } autres factures dans Factures
 }
assistant-credit-note = Avoir
assistant-more-lines = { $count ->
    [one] + { $count } autre ligne
   *[other] + { $count } autres lignes
 }
assistant-left = { $amount } restants
assistant-total = Total
assistant-review-draft = Relire le brouillon
assistant-hourly-rate = { $rate }/h
assistant-days = { $count ->
    [one] { $count } jour
   *[other] { $count } jours
 }
assistant-invoices = { $count ->
    [one] { $count } facture
   *[other] { $count } factures
 }
assistant-owes = Doit
assistant-nothing = Rien
assistant-overdue = { $count } en retard
assistant-pays-in = Paie sous
assistant-last-invoice = Dernière facture
assistant-received-in = Encaissé en { $year }
assistant-invoiced-in = Facturé en { $year }
assistant-awaiting = En attente de paiement
assistant-contributions = Cotisations, estim.
assistant-franchise = Franchise en base de TVA
assistant-share-of = { $percent } % de { $limit }
assistant-month-by-month = { $year } mois par mois
assistant-urssaf-revenue = Chiffre d’affaires à déclarer
assistant-urssaf-amount = le montant à déclarer
assistant-filed = Déclaré le { $date }
assistant-percent = { $value } %
assistant-urssaf-received = { $amount } encaissés
assistant-urssaf-fees = { $amount } de frais non déduits
assistant-tool-get-business-profile = Lecture de votre profil
assistant-tool-get-business-profile-done = Profil lu
assistant-tool-get-settings = Lecture des réglages
assistant-tool-get-settings-done = Réglages lus
assistant-tool-update-business-profile = Mise à jour de votre profil
assistant-tool-update-business-profile-done = Profil mis à jour
assistant-tool-update-settings = Mise à jour des réglages
assistant-tool-update-settings-done = Réglages mis à jour
assistant-tool-file-urssaf-declaration = Enregistrement de la déclaration URSSAF
assistant-tool-file-urssaf-declaration-done = Déclaration URSSAF enregistrée
assistant-tool-get-urssaf-filing-options = Recherche des encaissements à déclarer
assistant-tool-get-urssaf-filing-options-done = Encaissements à déclarer trouvés
assistant-tool-record-existing-invoice = Enregistrement d’une facture existante
assistant-tool-record-existing-invoice-done = Facture existante enregistrée
assistant-tool-list-projects = Lecture des projets
assistant-tool-list-projects-done = Projets lus
assistant-tool-list-time = Lecture du temps suivi
assistant-tool-list-time-done = Temps suivi lu
assistant-tool-get-unbilled-time = Calcul du temps non facturé
assistant-tool-get-unbilled-time-done = Temps non facturé calculé
assistant-tool-get-budget-usage = Vérification des volumes
assistant-tool-get-budget-usage-done = Volumes vérifiés
assistant-tool-start-timer = Démarrage du minuteur
assistant-tool-start-timer-done = Minuteur démarré
assistant-tool-stop-timer = Arrêt du minuteur
assistant-tool-stop-timer-done = Minuteur arrêté
assistant-tool-log-time = Saisie du temps
assistant-tool-log-time-done = Temps saisi
assistant-tool-update-time-entry = Modification d’une session
assistant-tool-update-time-entry-done = Session modifiée
assistant-tool-delete-time-entry = Suppression d’une session
assistant-tool-delete-time-entry-done = Session supprimée
assistant-tool-save-project = Enregistrement du projet
assistant-tool-save-project-done = Projet enregistré
assistant-tool-set-contract = Enregistrement du volume
assistant-tool-set-contract-done = Volume enregistré
assistant-tool-invoice-time = Facturation du temps suivi
assistant-tool-invoice-time-done = Temps suivi facturé
assistant-tool-attach-sessions-to-invoice = Rattachement des sessions
assistant-tool-attach-sessions-to-invoice-done = Sessions rattachées
