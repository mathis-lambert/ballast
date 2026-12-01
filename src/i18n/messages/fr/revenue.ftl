## revenue — Français

revenue-title = Chiffre d’affaires
revenue-received-in = encaissés en { $year }
revenue-declarations-late = { $count ->
    [one] { $count } déclaration en retard
   *[other] { $count } déclarations en retard
 }
revenue-declarations-to-file = { $count ->
    [one] { $count } déclaration à faire
   *[other] { $count } déclarations à faire
 }
revenue-declarations-up-to-date = déclarations à jour
revenue-year-label = Année
revenue-view-label = Vue du chiffre d’affaires
revenue-tab-summary = Synthèse
revenue-tab-urssaf = Déclarations URSSAF
revenue-tab-urssaf-short = URSSAF
revenue-tab-ledger = Livre des recettes
revenue-tab-ledger-short = Recettes

# Déclarations URSSAF.
revenue-declared-on = Déclaré le { $date }
revenue-in-progress = En cours
revenue-declared = Déclaré
revenue-urssaf-intro = { $frequency ->
    [quarterly] Chaque trimestre, déclarez sur le site de l’URSSAF les sommes encaissées, puis marquez la période comme déclarée ici.
   *[monthly] Chaque mois, déclarez sur le site de l’URSSAF les sommes encaissées, puis marquez la période comme déclarée ici.
 }
revenue-urssaf-before-start = Votre activité a démarré en { $start } : rien à déclarer pour { $year }.
revenue-urssaf-none = Aucune période de déclaration n’a commencé en { $year }.
revenue-periods-label = Périodes
revenue-received-so-far = Encaissé jusqu’ici en { $period }
revenue-to-declare = À déclarer pour { $period }
revenue-amount-copy = le montant à déclarer
revenue-declare-zero = Aucun paiement reçu : déclarez zéro.
revenue-exact-amount = { $amount } exactement, arrondi à l’euro le plus proche
revenue-unmarked = Marquée comme non déclarée
revenue-unmark = Marquer comme non déclarée
revenue-period-open = La période n’est pas terminée. Déclarez-la avant le { $date }.
revenue-recorded = Déclaration enregistrée
revenue-declared-on-field = Déclarée le
revenue-mark = Marquer comme déclarée
revenue-contributions-estimated = Cotisations estimées
revenue-rates = Taux
revenue-to-pay = À payer, environ
revenue-filed-deadline = Déclarée le { $filed } · échéance le { $deadline }
revenue-deadline = Échéance le { $deadline }
# Taux de cotisation par défaut (Réglages › Fiscalité) ; un taux renommé garde son nom.
# Livre des recettes.
revenue-export-csv = Exporter en CSV
revenue-ledger-intro = Livre des recettes : tous les paiements encaissés en { $year }, le registre que tout micro-entrepreneur doit tenir.
revenue-ledger-empty = Aucun paiement enregistré en { $year }. Enregistrez les paiements depuis chaque facture.
revenue-ecb-rate = BCE { $rate } au { $date }

# Synthèse.
revenue-stat-received = Encaissé
revenue-stat-received-fees = { $fees } de frais bancaires, non déduits
revenue-stat-received-micro = La base de l’URSSAF et des seuils
revenue-stat-received-real = Paiements, hors TVA
revenue-stat-invoiced = Facturé
revenue-stat-invoiced-note = Hors TVA, aux taux de la BCE
revenue-stat-hours = Heures facturées
revenue-stat-hours-none = Aucune ligne horaire
revenue-stat-hours-rate = { $rate } de l’heure en moyenne
revenue-stat-contributions = Cotisations
revenue-stat-contributions-note = Estimées sur ce que vous avez encaissé
revenue-next-declaration = Prochaine déclaration URSSAF
revenue-declarations = Déclarations URSSAF
revenue-declarations-done = Toutes les déclarations de { $year } sont faites.
revenue-declarations-nothing = Rien à déclarer pour l’instant en { $year }.
revenue-month-by-month = Mois par mois
revenue-unconverted = Pas de taux BCE pour { $invoices } : exclues des montants facturés jusqu’à ce que le taux soit disponible.

# Seuils légaux.
revenue-thresholds = Seuils légaux
revenue-thresholds-vat-franchise = franchise en base de TVA
revenue-thresholds-charging-vat = TVA facturée
revenue-thresholds-vl = versement libératoire
revenue-thresholds-basis = { $basis ->
    [received] calculés sur les sommes encaissées en { $year }
   *[invoiced] calculés sur les sommes facturées en { $year }
 }
revenue-thresholds-change = Modifier le statut
revenue-thresholds-stale = Les valeurs de { $year } ne sont pas encore dans cette version : ce sont celles de { $valuesYear } qui s’affichent. Vérifiez-les avant de vous y fier.
revenue-threshold-quarters = { $quarters } trimestres sur 4
revenue-threshold-of = { $value } sur { $limit }
revenue-threshold-per-share = { $limit } par part
revenue-threshold-higher = Seuil majoré { $amount }
revenue-threshold-retirement-source = Estimation d’après l’abattement micro-social

# Le graphique mensuel.
revenue-chart-legend = Légende
revenue-chart-invoiced = Facturé
revenue-chart-received = Encaissé
revenue-chart-unit = EUR, hors TVA
revenue-chart-show-table = Afficher le tableau
revenue-chart-show-chart = Afficher le graphique
revenue-chart-month = Mois
revenue-chart-hours = Heures
revenue-chart-fees = Frais bancaires
revenue-chart-total = Total
revenue-chart-description = Chiffre d’affaires mensuel facturé et encaissé, en euros

# Marquer une période comme déclarée : ce que la déclaration a inclus, comme sur le site de l’URSSAF.
revenue-filing-next = Encaissé début { $period } : cochez ce que vous avez déclaré avec cette période.
revenue-filing-revenue = Chiffre d’affaires déclaré
    .hint = En euros entiers, tel que saisi sur le site de l’URSSAF.
revenue-filing-contributions = Cotisations
    .hint = Telles que calculées par le site de l’URSSAF.
revenue-declared-elsewhere = { $count ->
    [one] Un encaissement de cette période a été déclaré avec { $period }.
   *[other] { $count } encaissements de cette période ont été déclarés avec { $period }.
}
revenue-contributions-declared = Déclarées à l’URSSAF
