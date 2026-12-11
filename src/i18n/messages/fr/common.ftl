## common — Français
## Formulations partagées par toute l’interface. Les réutiliser plutôt qu’ajouter un message au même texte.

-brand = Ballast
-assistant = Tally

# Échéances, à partir du nombre de jours restants (voir dueLabel dans src/i18n/format.ts).
due-today = Échéance aujourd’hui
due-in = { $days ->
    [one] Échéance dans { $days } jour
   *[other] Échéance dans { $days } jours
 }
due-late = { $days ->
    [one] { $days } jour de retard
   *[other] { $days } jours de retard
 }

# Actions simples, telles que les boutons les disent.
action-save = Enregistrer
action-cancel = Annuler
action-undo = Annuler
action-close = Fermer
action-edit = Modifier
action-open = Ouvrir
action-retry = Réessayer
action-copy = Copier
action-copy-value = Copier { $label }
action-copied = Copié
action-copy-failed = Échec de la copie
action-show-more = Afficher { $count } de plus
action-show-all = Tout afficher
action-show-less = Afficher moins
action-hidden = { $count } masqués
action-filter = Filtrer
filter-no-match = Aucun résultat.
action-confirm = Confirmer
action-loading = Chargement
confirm-description = Confirmez l’action

# Listes qui affichent quelques éléments à la fois (Expandable). Les appelants passent leurs propres noms, traduits, en [one, other].
noun-item-one = élément
noun-item-other = éléments
noun-month-one = mois
noun-month-other = mois
expandable-filter = Filtrer { $count } { $noun }
expandable-show-more = Afficher { $count } { $noun } de plus
