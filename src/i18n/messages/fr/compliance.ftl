## compliance — Français
## Fiscalité et obligations (src/app/(app)/compliance/) : obligations, DES, numéros de TVA, facturation électronique.

compliance-title = Fiscalité et obligations
compliance-filed = Déposée
compliance-nothing-to-file = Rien à déclarer pour l’instant.
compliance-to-file = { $count ->
    [one] { $count } déclaration à faire
   *[other] { $count } déclarations à faire
 }
compliance-to-check = { $count ->
    [one] { $count } numéro de TVA à vérifier
   *[other] { $count } numéros de TVA à vérifier
 }
compliance-obligations = Obligations

# Cartes des obligations.
compliance-des-card = Déclaration européenne de services
compliance-des-card-subtitle = DES · douane, mensuelle
compliance-des-all-filed = Tous les mois sont déclarés
compliance-des-none-yet = Pas encore de services dans l’UE
compliance-urssaf-card = Déclaration de chiffre d’affaires
compliance-urssaf-card-subtitle = URSSAF · { $frequency ->
    [quarterly] trimestrielle
   *[monthly] mensuelle
 }
compliance-urssaf-up-to-date = À jour
compliance-vat-card = TVA
compliance-vat-card-franchise = Franchise en base de TVA · art. 293 B du CGI
compliance-vat-card-charged = Vous facturez la TVA française
compliance-vat-card-share = { $percent } % du seuil de { $limit }
compliance-vat-card-returns = Déclarée sur vos déclarations de TVA
compliance-einvoicing-card = Réforme de la facturation électronique
compliance-einvoicing-card-subtitle = DGFiP · plateformes agréées
compliance-einvoicing-card-from = Émission à partir du { $date }
compliance-einvoicing-card-required = Émission obligatoire

# Section DES et ses lignes mensuelles.
compliance-des-section = Déclaration européenne de services (DES)
compliance-des-section-description = Chaque mois où vous facturez des services à des entreprises de l’UE en autoliquidation, déclarez-les à la douane avant le 10e jour ouvrable du mois suivant.
compliance-des-missing-vat = Ajoutez votre numéro de TVA intracommunautaire dans les réglages : la DES ne peut pas être déposée sans lui.
compliance-des-empty = Pas encore de services intracommunautaires. Les mois apparaîtront ici dès qu’une facture en autoliquidation sera émise.
compliance-noun-month = mois
compliance-noun-months = mois
compliance-des-row-drift = Déposée, documents modifiés depuis
compliance-des-row-filed = Déposée le { $date }
compliance-des-row-in-progress = Mois en cours
compliance-des-row-meta = { $count ->
    [one] { $count } client
   *[other] { $count } clients
 } · échéance le { $date }

# Numéros de TVA et VIES.
compliance-vat-section = Numéros de TVA
compliance-vat-section-description = L’autoliquidation exige un numéro de TVA client valide. Chaque réponse de VIES est conservée avec son numéro de consultation, comme preuve.
compliance-vat-empty = Aucun client professionnel de l’UE avec un numéro de TVA.
compliance-noun-client = client
compliance-noun-clients = clients
compliance-vat-copy-label = le numéro de TVA de { $client }
compliance-vat-checked = Vérifié le { $date }
compliance-vat-keep-proof = Gardez une preuve pour chaque client
compliance-vat-check-recorded = Vérification VIES enregistrée
compliance-vat-recheck = Revérifier
compliance-vat-check = Vérifier
compliance-vat-any = Vérifier un numéro
compliance-vat-any-description = Pour un prospect ou un fournisseur. La réponse est conservée dans l’historique ci-dessous.
compliance-vat-any-recorded = Vérification enregistrée
compliance-vat-number = Numéro de TVA
compliance-vat-number-placeholder = DK12345678
compliance-vat-recent = Réponses récentes
compliance-noun-answer = réponse
compliance-noun-answers = réponses
compliance-vat-ref = réf.
compliance-vat-ref-label = le numéro de consultation

# Réforme de la facturation électronique.
compliance-einvoicing-section = Réforme de la facturation électronique
compliance-einvoicing-section-description = Calendrier publié par la DGFiP (FAQ du 1er septembre 2026). Les dates peuvent encore changer : vérifiez sur impots.gouv.fr.
compliance-einvoicing-receive = Recevoir des factures électroniques
compliance-einvoicing-receive-body = Toute entreprise doit pouvoir recevoir des factures électroniques via une plateforme agréée.
compliance-einvoicing-issue = Émettre des factures électroniques et transmettre l’e-reporting
compliance-einvoicing-issue-body = Les micro-entreprises émettent leurs factures B2B en France au format Factur-X, UBL ou CII, et déclarent leurs ventes B2B internationales, comme les services à des clients de l’UE, via leur plateforme.
compliance-einvoicing-in-force = En vigueur depuis le { $date }
compliance-einvoicing-from = À partir du { $date }
compliance-einvoicing-note = Cette application émet des factures PDF. Un PDF n’est pas une facture électronique au sens de la réforme française, mais reste valable pour les clients hors de France. Des exports structurés (Factur-X, UBL, CII) et un connecteur vers une plateforme agréée sont prévus, à partir du même instantané de facture émise.

# La DES d’un mois (des/[period]).
compliance-des-title = DES
compliance-des-heading = Déclaration européenne de services · { $month }
compliance-des-filed-on = Déposée le { $date }
compliance-des-in-progress = Mois en cours : déclarez-le une fois terminé
compliance-des-deadline = échéance le { $date }, 10e jour ouvrable du mois suivant
compliance-des-csv = CSV
compliance-des-drift-title = Documents modifiés après le dépôt
compliance-des-drift = Un avoir ou une facture de ce mois a été émis après la déclaration. Les montants déclarés sont conservés ci-dessous ; déposez une rectification sur le portail si nécessaire.
compliance-des-missing-rates = Aucun taux BCE n’a pu être obtenu pour { $currencies }. Réessayez quand le service de la BCE sera joignable.
compliance-des-step-identify = Identifier la déclaration
compliance-des-step-identify-description = Sur le portail de la douane, commencez une DES pour ce mois.
compliance-des-your-vat = Votre numéro de TVA
compliance-des-your-vat-label = votre numéro de TVA
compliance-des-your-vat-missing = Manquant : ajoutez-le dans les réglages
compliance-des-year = Année
compliance-des-year-label = l’année
compliance-des-month = Mois
compliance-des-month-label = le mois
compliance-des-step-customers = { $count ->
    [one] Saisir le client
   *[other] Saisir les { $count } clients
 }
compliance-des-step-customers-description = Une ligne par numéro de TVA client, en euros entiers (somme exacte arrondie à l’unité la plus proche).
compliance-des-month-empty = Aucun service intracommunautaire ce mois-ci : aucune déclaration n’est due.
compliance-des-customer-vat = Numéro de TVA du client
compliance-des-customer-vat-label = le numéro de TVA du client
compliance-des-value = Montant (EUR)
compliance-des-value-label = le montant en euros
compliance-des-documents = { $count ->
    [one] { $count } document
   *[other] { $count } documents
 } · montant exact { $exact }
compliance-des-rate = { $rate } { $currency }/EUR · { $date }
compliance-des-rate-missing = taux manquant
compliance-des-rate-note = Dernier taux de référence de l’euro publié par la BCE à la date de chaque prestation ou avant.
compliance-des-total = Total déclaré
compliance-des-customers = { $count ->
    [one] { $count } client
   *[other] { $count } clients
 }
compliance-des-customers-frozen = { $count ->
    [one] { $count } client
   *[other] { $count } clients
 } · figé au dépôt
compliance-des-step-record = Enregistrer le dépôt
compliance-des-receipt = Accusé de réception
compliance-des-receipt-attached = Accusé de réception joint
compliance-des-attach = Joindre
compliance-des-nothing = Rien à déclarer pour ce mois.
compliance-des-marked = Déclaration marquée comme déposée
compliance-des-filed-at = Déposée le
compliance-des-receipt-hint = PDF, PNG ou JPEG.
compliance-des-notes = Notes
compliance-des-mark-filed = Marquer comme déposée
compliance-des-frozen-note = Les montants sont figés une fois la déclaration marquée comme déposée.

# Erreurs des actions (affichées dans les notifications).
compliance-error-receipt-type = Utilisez un accusé de réception au format PDF, PNG ou JPEG.
compliance-error-receipt-missing = Choisissez un fichier.
