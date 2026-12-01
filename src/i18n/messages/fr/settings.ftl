## settings — Français
## Onglets des réglages (profil, statut fiscal, numérotation, apparence, mentions légales, e-mail, agents et API, sécurité) et journal d’activité.

settings-title = Réglages
settings-sections = Sections des réglages

## Onglets, par groupe

settings-group-business = Entreprise
settings-group-invoices = Factures
settings-group-workspace = Espace de travail
settings-tab-business = Profil
settings-tab-business-description = Qui vous êtes, où vous êtes établi et où vos clients vous paient. Imprimé sur chaque facture.
settings-tab-tax = Statut fiscal
settings-tab-tax-description = Votre régime détermine les seuils, les déclarations et les estimations de cotisations qui s’appliquent.
settings-tab-invoicing = Numérotation
settings-tab-invoicing-description = Numéros des factures et des avoirs, et valeurs par défaut des nouvelles factures.
settings-tab-appearance = Apparence
settings-tab-appearance-description = Logo, couleur d’accent et sections facultatives du PDF.
settings-tab-legal = Mentions légales
settings-tab-legal-description = Mentions obligatoires, imprimées selon le régime de TVA de chaque facture.
settings-tab-email = E-mail
settings-tab-email-description = Le message préparé quand vous envoyez une facture. Chaque client peut avoir le sien.
settings-tab-agents = Agents et API
settings-tab-agents-description = Connectez des applications d’IA via MCP, créez des jetons d’API, configurez l’assistant.
settings-tab-security = Sécurité
settings-tab-security-description = Mot de passe, appareils connectés et journal d’activité.

settings-welcome-title = Bienvenue
settings-welcome-description = Commencez par les informations de votre entreprise et votre compte bancaire : ils figurent sur chaque facture.
settings-profile-first = Enregistrez d’abord votre profil.

## Profil

settings-missing = Manquant sur vos factures : { $fields }.
settings-missing-siren = SIREN
settings-missing-vat-number = numéro de TVA
settings-missing-iban = IBAN
settings-missing-bic = BIC
settings-missing-email = e-mail
settings-identity = Identité
settings-identity-description = Votre nom légal et vos numéros d’immatriculation.
settings-legal-name = Nom légal
    .placeholder = Prénom et nom
settings-legal-status = Forme juridique
    .hint = La mention « EI » est obligatoire à côté du nom d’un entrepreneur individuel.
settings-trade-name = Nom commercial
    .hint = Affiché en haut à la place de votre nom.
settings-activity = Activité
    .placeholder = Conseil en IA et en ingénierie logicielle
settings-siren = SIREN
settings-siret = SIRET
settings-ape = Code APE
settings-vat-number = Numéro de TVA intracommunautaire
    .hint = Obligatoire pour les prestations intra-UE, même en franchise en base de TVA.
settings-activity-start = Date de début d’activité
    .hint = Les déclarations antérieures sont masquées.
settings-address-contact = Adresse et contact
settings-address = Adresse
settings-address-line2 = Complément d’adresse
settings-postal-code = Code postal
settings-city = Ville
settings-country = Pays
settings-email = E-mail
settings-phone = Téléphone
settings-website = Site web
settings-bank = Compte bancaire
settings-bank-description = Imprimé dans les informations de paiement de chaque facture.
settings-beneficiary = Bénéficiaire
settings-bank-name = Banque
    .placeholder = Banque Exemple
settings-iban = IBAN
settings-bic = BIC / SWIFT
settings-save-profile = Enregistrer le profil
settings-profile-saved = Informations de l’entreprise enregistrées

## Statut fiscal

settings-regime = Régime
# Autour du lien vers les seuils : « Détermine les [seuils légaux] et les déclarations à faire. »
settings-regime-before-link = Détermine les
settings-regime-link = seuils légaux
settings-regime-after-link = et les déclarations à faire.
settings-tax-status = Régime fiscal
settings-activity-kind = Activité principale
settings-vat-franchise = Franchise en base de TVA
    .hint = Aucune TVA française n’est facturée ; les factures en France portent la mention de l’art. 293 B.
settings-versement-liberatoire = Versement libératoire
    .hint = L’impôt sur le revenu est payé avec vos cotisations URSSAF. Micro-entreprise uniquement.
settings-save-regime = Enregistrer le régime
settings-tax-saved = Statut fiscal enregistré
settings-declarations = Déclarations
settings-declarations-description = À quelle fréquence vous déclarez, et comment les échéances sont calculées.
settings-urssaf-frequency = Déclarations URSSAF
settings-urssaf-monthly = Mensuelles
settings-urssaf-quarterly = Trimestrielles
settings-des-saturday = Compter le samedi comme jour ouvrable pour l’échéance de la DES
    .hint = Les jours ouvrables incluent le samedi ; garder cette option donne l’échéance la plus proche, donc la plus sûre.
settings-declarations-saved = Déclarations enregistrées
settings-rates = Taux de cotisations
settings-rates-description = Servent à estimer ce que l’URSSAF vous demandera sur les sommes encaissées. L’URSSAF calcule le montant réel.
# Taux de cotisations par défaut, par id (src/core/compliance/urssaf.ts).
settings-rate-input = Taux : { $label }
settings-save-rates = Enregistrer les taux
settings-rates-saved = Taux enregistrés

## Numérotation

settings-invoice-numbers = Numéros de facture
settings-credit-note-numbers = Numéros d’avoir
settings-next-number = Prochain numéro :
settings-format = Format
    .hint = Variables : { $tokens }
settings-sequence = Séquence
settings-sequence-yearly = Repartir de 1 chaque année
settings-sequence-never = Ne jamais repartir de 1
settings-next-value = Prochaine valeur de la séquence ({ $period })
    .hint = Pour continuer une série commencée ailleurs. Un numéro déjà utilisé ne peut pas être réutilisé.
settings-next-value-all = Prochaine valeur de la séquence (sans remise à zéro)
settings-numbering-saved = Numérotation enregistrée
settings-defaults = Valeurs par défaut
settings-defaults-description = Appliquées aux nouveaux clients et aux nouvelles factures.
settings-timezone = Fuseau horaire
    .hint = Détermine ce que « aujourd’hui » signifie pour les dates et les factures en retard.
settings-default-language = Langue des factures par défaut
settings-default-terms = Délai de paiement par défaut (jours)
settings-preferences-saved = Préférences enregistrées

## Apparence

settings-logo = Logo
settings-logo-description = PNG, JPEG, WebP ou SVG, 2 Mo maximum. Affiché en haut à gauche du PDF.
settings-logo-current = Logo actuel
settings-logo-upload = Importer
settings-logo-updated = Logo mis à jour
settings-logo-remove = Retirer
settings-logo-removed = Logo retiré
settings-color = Couleur
settings-accent = Couleur d’accent
    .hint = Utilisée pour le total à payer, le chiffre que le client cherche.
settings-accent-use = Utiliser { $color }
settings-accent-custom = Couleur personnalisée
settings-accent-pick = Choisir une couleur personnalisée
settings-accent-total-due = Total à payer
settings-content = Contenu
settings-work-orders = Afficher la section des bons de commande et des tâches
    .hint = Liste les tâches derrière chaque ligne, quand la facture en a.
settings-extra-legal = Mentions complémentaires
    .hint = Imprimées en pied de page. Par exemple, votre assurance professionnelle.
settings-save-appearance = Enregistrer l’apparence
settings-appearance-saved = Apparence enregistrée

## Mentions légales

settings-mentions-notice = Les valeurs par défaut suivent les règles françaises vérifiées en novembre 2026 (sources dans docs/COMPLIANCE.md). Revoyez-les quand la loi change.
# Mentions par défaut, par id (src/core/tax/regimes.ts). Leur texte imprimé est du contenu de document et reste tel qu’enregistré.
settings-mention-vat-franchise = Franchise en base de TVA
settings-mention-reverse-charge = Autoliquidation (prestations B2B dans l’UE)
settings-mention-out-of-scope = Prestations hors UE
settings-mention-late-penalties = Pénalités de retard
settings-mention-recovery-fee = Indemnité forfaitaire de recouvrement de 40 €
settings-mention-no-discount = Escompte pour paiement anticipé
settings-mention-operation-category = Catégorie de l’opération
settings-placement-vat = À côté de la TVA
settings-placement-terms = Conditions de paiement
settings-placement-footer = Pied de page
settings-mention-print = Imprimer cette mention
settings-mention-regimes = S’applique à (aucune case cochée = tous les régimes)
settings-save-mentions = Enregistrer les mentions légales
settings-mentions-saved = Mentions légales enregistrées

## E-mail

settings-email-subject = Objet
settings-email-body = Message
settings-email-insert = Insérer au curseur
settings-email-preview = Aperçu avec { $number } · { $client }
settings-email-preview-sample = Aperçu avec une facture d’exemple · { $client }
# Le nom du vendeur dans l’aperçu tant que le profil n’en a pas.
settings-email-sample-seller = Vous
settings-save-template = Enregistrer le modèle
settings-email-saved = Modèle d’e-mail enregistré

## Agents et API

settings-connect = Connecter une application d’IA
settings-connect-description = Un seul point d’accès MCP pour Claude, ChatGPT, Cursor ou tout client MCP. Chaque application n’obtient que les autorisations que vous accordez.
settings-copy-mcp-url = Copier l’URL MCP
settings-copy-command = Copier la commande
settings-method-oauth = Claude, ChatGPT et applications OAuth
settings-method-oauth-description = Ajoutez un connecteur personnalisé avec cette URL. Vous vous connectez ici et choisissez ce que l’application peut faire.
settings-method-claude-code = Claude Code
settings-method-token = Scripts et autres clients
settings-method-token-description = Créez un jeton ci-dessous et envoyez-le sous la forme
settings-apps = Applications connectées
settings-apps-description = Les applications que vous avez approuvées via OAuth. En déconnecter une coupe son accès immédiatement.
settings-apps-empty = Aucune application connectée pour l’instant.
settings-apps-none-signed-in = Aucune application n’est connectée en ce moment.
settings-apps-inactive = { $count ->
    [one] { $count } application enregistrée sans accès
   *[other] { $count } applications enregistrées sans accès
 }
settings-noun-app-one = application
settings-noun-app-other = applications
settings-app-connected = Connectée
settings-app-not-signed-in = Non connectée
settings-app-no-access = aucun accès accordé
settings-last-used = utilisé le { $date }
settings-never-used = jamais utilisé
settings-created = créé le { $date }
settings-revoked = révoqué le { $date }
settings-app-disconnect = Déconnecter
settings-app-disconnect-title = Déconnecter { $name } ?
settings-app-disconnect-description = Ses jetons cessent de fonctionner immédiatement. Elle ne pourra se reconnecter qu’avec votre accord.
settings-app-disconnected = Application déconnectée
settings-tokens = Jetons d’API
settings-tokens-description = Pour les scripts, Timeit et les clients MCP sans OAuth. Valables aussi sur l’API REST
settings-tokens-openapi = OpenAPI
settings-tokens-revoked = { $count ->
    [one] { $count } jeton révoqué
   *[other] { $count } jetons révoqués
 }
settings-noun-token-one = jeton
settings-noun-token-other = jetons
settings-token-new = Nouveau jeton
settings-token-name = Nom
    .placeholder = Timeit sur mon Mac
settings-token-permissions = Autorisations
settings-token-create = Créer le jeton
settings-token-created = Copiez ce jeton maintenant : il ne sera plus affiché.
settings-token-copy = Copier le jeton
settings-token-revoke = Révoquer
settings-token-revoke-title = Révoquer ce jeton ?
settings-token-revoke-description = Les intégrations qui l’utilisent cessent de fonctionner immédiatement.
settings-token-revoked = Jeton révoqué
settings-assistant = Assistant intégré
settings-assistant-description = Toute API compatible OpenAI, configurée dans l’environnement du serveur.
settings-assistant-status = État
settings-assistant-ready = Prêt
settings-assistant-not-configured = Non configuré : définissez { $variable } sur le serveur
settings-assistant-provider = Fournisseur
settings-assistant-model = Modèle

## Sécurité

settings-password = Mot de passe
settings-password-description = Connecté en tant que { $email }. Le changer déconnecte vos autres appareils.
settings-password-current = Mot de passe actuel
settings-password-new = Nouveau mot de passe
    .hint = Au moins { $min } caractères.
settings-password-revoke-agents = Révoquer aussi tous les jetons d’API et les applications connectées
settings-password-change = Changer le mot de passe
settings-password-changed = Mot de passe changé
settings-sessions = Sessions actives
settings-sessions-description = { $count ->
    [one] { $count } appareil connecté. Les sessions expirées sont supprimées.
   *[other] { $count } appareils connectés. Les sessions expirées sont supprimées.
 }
settings-noun-session-one = session
settings-noun-session-other = sessions
settings-session-current = Cet appareil
settings-session-times = Actif le { $active } · expire le { $expires }
settings-session-sign-out = Déconnecter
settings-session-signed-out = Session déconnectée
settings-sessions-others = Déconnecter les autres sessions
settings-sessions-others-title = Déconnecter toutes les autres sessions ?
settings-sessions-others-confirm = Déconnecter les autres
settings-sessions-others-done = Autres sessions déconnectées
settings-browser-unknown = Navigateur inconnu
settings-browser-generic = Navigateur
settings-browser-on = { $browser } sur { $os }
settings-activity-log = Activité
settings-activity-log-description = Chaque modification, par vous, l’assistant ou une application connectée. Ajout seul.
settings-activity-full-log = Journal complet
settings-activity-older = { $count ->
    [one] { $count } entrée plus ancienne dans le journal complet
   *[other] { $count } entrées plus anciennes dans le journal complet
 }

## Erreurs renvoyées par les actions des réglages

settings-error-logo-missing = Choisissez une image.
settings-error-logo-type = Utilisez une image PNG, JPEG, WebP ou SVG.
settings-error-logo-script = Ce SVG contient des scripts ; exportez-le à nouveau sans eux.
settings-error-token-name = Nommez le jeton
settings-error-token-scopes = Choisissez au moins une autorisation.
settings-error-password-incorrect = Le mot de passe actuel est incorrect.
settings-error-password-incorrect-field = Mot de passe incorrect

## Journal d’activité

settings-activity-title = Journal d’activité
settings-activity-description = Chaque modification faite par vous, l’assistant, les applications connectées et les jetons d’API. En ajout seul : les entrées ne peuvent être ni modifiées ni supprimées.
settings-activity-filter = Filtrer par auteur
settings-activity-filter-all = Tout le monde
settings-activity-filter-oauth = Applications connectées
settings-activity-filter-token = Jetons d’API
settings-activity-empty = Aucune activité.
settings-activity-range = { $from }–{ $to } sur { $total }
settings-activity-newer = Plus récentes
settings-activity-older-page = Plus anciennes
settings-actor-you = Vous
settings-actor-assistant = { -assistant }
settings-actor-token = Jeton { $name }

# Ce qu’a fait une entrée, d’après le nom d’action du journal. $actor vaut « user » (vous) ou « other ».
settings-log-action-create = { $actor ->
    [user] avez créé
   *[other] a créé
 }
settings-log-action-update = { $actor ->
    [user] avez modifié
   *[other] a modifié
 }
settings-log-action-import = { $actor ->
    [user] avez importé
   *[other] a importé
 }
settings-log-action-archive = { $actor ->
    [user] avez archivé
   *[other] a archivé
 }
settings-log-action-unarchive = { $actor ->
    [user] avez restauré
   *[other] a restauré
 }
settings-log-action-create_draft = { $actor ->
    [user] avez créé un brouillon
   *[other] a créé un brouillon
 }
settings-log-action-update_draft = { $actor ->
    [user] avez modifié un brouillon
   *[other] a modifié un brouillon
 }
settings-log-action-delete_draft = { $actor ->
    [user] avez supprimé un brouillon
   *[other] a supprimé un brouillon
 }
settings-log-action-issue = { $actor ->
    [user] avez émis
   *[other] a émis
 }
settings-log-action-mark_sent = { $actor ->
    [user] avez marqué comme envoyé
   *[other] a marqué comme envoyé
 }
settings-log-action-unmark_sent = { $actor ->
    [user] avez marqué comme non envoyé
   *[other] a marqué comme non envoyé
 }
settings-log-action-archive_pdf = { $actor ->
    [user] avez archivé le PDF
   *[other] a archivé le PDF
 }
settings-log-action-record_payment = { $actor ->
    [user] avez enregistré un paiement
   *[other] a enregistré un paiement
 }
settings-log-action-delete_payment = { $actor ->
    [user] avez supprimé un paiement
   *[other] a supprimé un paiement
 }
settings-log-action-des_filed = { $actor ->
    [user] avez déposé la DES
   *[other] a déposé la DES
 }
settings-log-action-des_receipt = { $actor ->
    [user] avez ajouté l’accusé de réception de la DES
   *[other] a ajouté l’accusé de réception de la DES
 }
settings-log-action-vies_check = { $actor ->
    [user] avez vérifié un numéro de TVA
   *[other] a vérifié un numéro de TVA
 }
settings-log-action-set_logo = { $actor ->
    [user] avez défini le logo
   *[other] a défini le logo
 }
settings-log-action-remove_logo = { $actor ->
    [user] avez retiré le logo
   *[other] a retiré le logo
 }
settings-log-action-create_token = { $actor ->
    [user] avez créé
   *[other] a créé
 }
settings-log-action-revoke_token = { $actor ->
    [user] avez révoqué
   *[other] a révoqué
 }
settings-log-action-revoke_session = { $actor ->
    [user] avez déconnecté
   *[other] a déconnecté
 }
settings-log-action-revoke_other_sessions = { $actor ->
    [user] avez déconnecté les autres sessions
   *[other] a déconnecté les autres sessions
 }
settings-log-action-revoke_all_agent_access = { $actor ->
    [user] avez révoqué tous les accès des agents
   *[other] a révoqué tous les accès des agents
 }
settings-log-action-change_password = { $actor ->
    [user] avez changé le mot de passe
   *[other] a changé le mot de passe
 }
settings-log-action-oauth_consent = { $actor ->
    [user] avez approuvé
   *[other] a approuvé
 }
settings-log-action-oauth_disconnect = { $actor ->
    [user] avez déconnecté
   *[other] a déconnecté
 }
settings-log-action-oauth_refresh_reuse = { $actor ->
    [user] avez réutilisé un jeton de rafraîchissement
   *[other] a réutilisé un jeton de rafraîchissement
 }
# Sur quoi porte une entrée, d’après le nom d’entité du journal.
settings-log-entity-client = client
settings-log-entity-invoice = facture
settings-log-entity-credit_note = avoir
settings-log-entity-payment = paiement
settings-log-entity-des_declaration = DES
settings-log-entity-vat_check = vérification de TVA
settings-log-entity-business_profile = profil de l’entreprise
settings-log-entity-document_series = numérotation
settings-log-entity-preferences = préférences
settings-log-entity-api_token = jeton d’API
settings-log-entity-session = session
settings-log-entity-security = sécurité
settings-log-entity-user = compte
settings-log-entity-oauth_client = application connectée
