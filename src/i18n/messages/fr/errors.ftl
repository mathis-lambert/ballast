## errors — Français
## Ce qui n'a pas fonctionné, tel qu'on le lit : règles métier, validation, fichiers. L'API REST, les
## clients MCP et l'assistant reçoivent le texte anglais (src/server/errors.ts).

errors-fields = Certains champs sont à corriger.
errors-duplicate = Ce numéro ou cette valeur existe déjà.
errors-unexpected = Une erreur est survenue. Consultez les journaux du serveur pour le détail.
errors-integrity = Refusé par une règle d’intégrité : { $detail }
errors-client-not-found = Client introuvable
errors-invoice-not-found = Facture introuvable
errors-payment-not-found = Paiement introuvable
errors-file-not-found = Fichier introuvable
errors-unknown-section = Section inconnue
errors-api-rate-limited = Trop d’authentifications échouées. Patientez 15 minutes puis réessayez.
errors-api-unauthorized = Jeton d’accès absent ou invalide.
errors-api-forbidden = Ce jeton n’a pas la permission « { $scope } ».
errors-json-content-type = Envoyez du JSON avec Content-Type: application/json
errors-json-malformed = JSON mal formé

errors-no-hourly-rate = Aucun taux horaire pour { $client } : indiquez hourlyRate.
errors-reverse-charge-vat = Un client en autoliquidation doit avoir un numéro de TVA.
errors-reverse-charge-vat-field = Obligatoire en autoliquidation
errors-business-incomplete = Complétez les informations de votre entreprise dans les réglages avant d’émettre des factures.
errors-business-save-first = Enregistrez d’abord les informations de votre entreprise.
errors-timezone = Fuseau horaire inconnu
errors-timezone-field = Utilisez un nom IANA, comme Europe/Paris
errors-series-unknown = Série inconnue
errors-series-number-used = Le numéro { $max } est déjà utilisé sur cette période ; le prochain numéro doit être au moins { $next }.
errors-series-number-field = Au moins { $next }

errors-des-period = Période invalide
errors-des-already-filed = Cette déclaration est déjà marquée comme déposée.
errors-des-missing-rates = Des taux de change manquent ; réessayez quand le service de la BCE sera joignable.
errors-des-file-first = Marquez d’abord la déclaration comme déposée.

errors-payment-not-issued = Les paiements ne s’enregistrent que sur des factures émises.
errors-payment-fx = Le taux de la BCE est indisponible ({ $detail }). Saisissez plutôt le montant en euros de votre relevé bancaire.
errors-payment-fx-field = Obligatoire tant que le taux de la BCE est indisponible

errors-invoice-issued-locked = Ce document est émis et ne peut plus être modifié.
errors-invoice-issued-delete = Un document émis ne peut pas être supprimé. Émettez un avoir à la place.
errors-invoice-duplicate-kind = Seules les factures peuvent être dupliquées.
errors-invoice-already-issued = Ce document est déjà émis.
errors-issue-no-lines = Ajoutez au moins une ligne.
errors-issue-business-address = Complétez le nom et l’adresse de votre entreprise dans les réglages.
errors-issue-siren = Ajoutez votre SIREN dans les réglages.
errors-issue-bank = Ajoutez vos coordonnées bancaires (IBAN, BIC) dans les réglages.
errors-issue-client-vat = L’autoliquidation exige le numéro de TVA du client.
errors-issue-own-vat = Les prestations intracommunautaires exigent votre propre numéro de TVA intracommunautaire (réglages).
errors-issue-total = Le total doit être positif.
errors-credit-original-not-issued = La facture créditée doit être émise.
errors-credit-exceeds = Les avoirs dépasseraient le montant de la facture d’origine.
errors-credit-currency = Un avoir doit être dans la devise de la facture.
errors-credit-only-issued = Les avoirs ne se créent que pour des factures émises.
errors-send-before-issue = Émettez la facture avant de la marquer comme envoyée.

errors-password-too-short = Utilisez au moins 12 caractères.
errors-password-too-long = Utilisez au plus 256 caractères.
errors-file-too-large = Fichier trop volumineux (maximum { $mb } Mo)
errors-timeit-empty = Le fichier est vide.
errors-timeit-columns = Ce fichier ne ressemble pas à un export CSV de Timeit (colonnes manquantes).

# Validation des formulaires.
errors-required = Obligatoire
errors-invalid = Valeur invalide
errors-too-long = { $max } caractères au maximum
errors-too-big = Au plus { $max }
errors-too-small = Au moins { $min }
errors-date = Saisissez une date valide (AAAA-MM-JJ).
errors-number = Saisissez un nombre, par ex. 26,64
errors-negative = Ne doit pas être négatif
errors-currency = Utilisez un code de devise ISO à 3 lettres
errors-country = Utilisez un code pays ISO à 2 lettres
errors-email = Adresse e-mail invalide
errors-cc = Adresse en copie invalide
errors-describe-service = Décrivez la prestation
errors-quantity-zero = La quantité ne peut pas être nulle
errors-amount-zero = Le montant ne peut pas être nul
errors-period-both = Indiquez les deux bornes de la période, ou aucune.
errors-period-order = La période se termine avant de commencer.
errors-due-before-issue = L’échéance est antérieure à la date d’émission.
errors-iban = Cet IBAN ne passe pas la vérification
errors-bic = BIC invalide
errors-color = Utilisez une couleur hexadécimale comme #111111
errors-template = { $detail }
errors-urssaf-receipt-unavailable = Un encaissement ne peut pas être inclus dans cette déclaration : il est hors de cette période et de la suivante, ou il est déjà déclaré.

# Suivi du temps
errors-project-not-found = Projet introuvable
errors-project-currency-needs-rate = Indiquez le taux qui va avec cette devise.
errors-project-client-fixed = Un projet reste rattaché à son client. Créez un nouveau projet pour un autre client.
errors-project-archived = Ce projet est archivé. Restaurez-le pour y suivre du temps.
errors-contract-project-client = Ce projet appartient à un autre client.
errors-contract-starts-before = Les conditions actuelles commencent le { $date } : les nouvelles doivent commencer après.
errors-contract-not-found = Contrat introuvable
errors-contract-end-before-start = Un contrat ne peut pas se terminer avant de commencer.
errors-time-order = La fin doit être après le début.
errors-time-entry-not-found = Session introuvable
errors-time-version-conflict = Cette session a été modifiée ailleurs (version { $version }). Rechargez-la et réessayez.
errors-timer-not-running = Aucun minuteur n’est en cours.
errors-timer-switch-before-start = La nouvelle session doit commencer après celle en cours.
errors-time-nothing-to-invoice = Aucune session facturable et non facturée sur cette période.
errors-time-attach-invoice-only = Les sessions ne se rattachent qu’à une facture, pas à un avoir.
errors-time-attach-unavailable = Certaines sessions sont déjà facturées, en cours, supprimées ou inconnues.
errors-time-if-match = If-Match doit être la version modifiée, par exemple « 3 ».
errors-time-length-required = Indiquez la fin de la session ou sa durée en heures.
