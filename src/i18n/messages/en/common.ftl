## common — English
## Wording shared by every part of the interface. Reuse these rather than adding a message with the same text.

-brand = Ballast
-assistant = Tally

# Deadlines, from the number of days left (see dueLabel in src/i18n/format.ts).
due-today = Due today
due-in = { $days ->
    [one] Due in { $days } day
   *[other] Due in { $days } days
 }
due-late = { $days ->
    [one] { $days } day late
   *[other] { $days } days late
 }

# Plain actions, as buttons say them.
action-save = Save
action-cancel = Cancel
action-undo = Undo
action-close = Close
action-edit = Edit
action-open = Open
action-retry = Retry
action-copy = Copy
action-copy-value = Copy { $label }
action-copied = Copied
action-copy-failed = Copy failed
action-show-more = Show { $count } more
action-show-all = Show all
action-show-less = Show less
action-hidden = { $count } hidden
action-filter = Filter
filter-no-match = Nothing matches.
action-confirm = Confirm
action-loading = Loading
confirm-description = Confirm the action

# Lists that show a few items at a time (Expandable). Callers pass their own nouns, translated, as [one, other].
noun-item-one = item
noun-item-other = items
noun-month-one = month
noun-month-other = months
expandable-filter = Filter { $count } { $noun }
expandable-show-more = Show { $count } more { $noun }
