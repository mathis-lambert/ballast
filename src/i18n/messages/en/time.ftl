# Time tracking: the time page, projects and contracts, the timer, invoicing tracked time.

time-title = Time
time-week-range = { $from } – { $to }
time-week-this = This week
time-week-previous = Previous week
time-week-next = Next week
time-add-session = Add a session
time-projects = Projects
time-empty-title = Track your first hours
time-empty-body = Create a project for a client, then start the timer with T.
time-empty-action = Create a project
time-budget-left = { $hours } h left
time-budget-over = { $hours } h over
time-rate-per-hour = { $rate } / h

## Timer
timer-start = Start timer
timer-stop = Stop timer
timer-switch = Switch
timer-switch-hint = Rename, or switch to another project
timer-untitled = Untitled session
timer-picker-title = Timer
timer-picker-description = Name the work, then pick its project.
timer-title =
    .placeholder = What are you working on?
timer-start-on = Start on
timer-switch-to = Switch to
timer-pick-project = project
timer-running-here = running
timer-no-projects = No project yet. Create one in Clients → Projects.

## Session editor
time-entry-new-title = Add a session
time-entry-edit-title = Session
time-entry-description = Times are in your business time zone.
time-entry-running = This session is running; stop the timer to set its end.
time-entry-billed = An issued invoice bills this session: it can't change.
time-entry-open-invoice = Open the invoice
time-entry-project = Project
time-entry-work = Work
time-entry-day = Day
time-entry-from = From
time-entry-to = To
time-entry-now = now
time-entry-billable = Billable
time-entry-time-invalid = Use a time like 9:30.
time-entry-add = Add
time-entry-added = Session added
time-entry-moved = Session moved
time-entry-saved = Session saved
time-entry-delete = Delete
time-entry-delete-title = Delete this session?
time-entry-delete-body = Its hours leave your totals and won’t be invoiced.
time-entry-deleted = Session deleted

## Invoicing tracked time
time-invoice-action = Invoice these hours
time-invoice-title = Invoice hours · { $client }
time-invoice-description = One line per project and rate. You review the draft before issuing it.
time-invoice-unbilled = All unbilled
time-invoice-last-month = Last month
time-invoice-this-month = This month
time-invoice-from = From
time-invoice-to = To
time-invoice-summary = { $sessions ->
    [one] 1 session
   *[other] { $sessions } sessions
} · { $hours } h
time-invoice-over = { $excess } h past the { $volume } h volume ({ $from } – { $to }): { $rule ->
    [excluded] left out.
   *[included] included.
}
time-invoice-exclude-over = Leave out hours past the volume
time-invoice-other-currency = { $count ->
    [one] 1 session tracked in another currency stays unbilled.
   *[other] { $count } sessions tracked in another currency stay unbilled.
}
time-invoice-annex = Attach the timesheet
time-invoice-create = Create the draft
time-invoice-creating = Creating…
time-invoice-created = Draft created with { $hours } h

## Projects and contracts
time-projects-none = No project yet.
time-projects-no-clients = Add a client first
time-projects-no-clients-body = Projects belong to clients: their rate and currency come from there.
time-project-new = New project
time-project-add = Add a project
time-project-edit = Edit the project
time-project-description = Its name is the work order of the invoice lines.
time-project-client = Client
time-project-name = Name
    .placeholder = Agent platform
time-project-color = Colour
time-project-rate = Hourly rate
time-project-rate-hint = Leave empty to use the client’s rate ({ $currency }).
time-project-billable = Billable
time-project-archived = Archived
time-project-archived-badge = Archived
time-project-not-billable = Not billable
time-project-create = Create
time-project-created = Project created
time-project-saved = Project saved
time-contract-add = Set a volume
time-contract-title = Volume · { $client }
time-contract-description = Replaces the current terms from its start date.
time-contract-hours = Hours
time-contract-period = Per
time-contract-per-week = week
time-contract-per-month = month
time-contract-per-quarter = quarter
time-contract-scope = Applies to
time-contract-all-projects = All projects
time-contract-starts = From
time-contract-rate = Hourly rate
time-contract-over = Past the volume
time-contract-over-ask = Ask when invoicing
time-contract-over-billable = Billed
time-contract-over-not_billable = Not billed
time-contract-over-ask-hint = Hours past the volume are flagged; you decide when you invoice.
time-contract-over-billable-hint = Hours past the volume are billed like the others.
time-contract-over-not_billable-hint = Hours past the volume stay out of invoices.
time-contract-notes = Notes
time-contract-save = Save the terms
time-contract-saved = Terms saved
time-contract-change = Change
time-contract-end = End
time-contract-end-title = End this volume today?
time-contract-end-body = Hours from tomorrow have no volume. Past periods keep theirs.
time-contract-ended = Volume ended
time-contract-since = since { $date }
time-contract-history = Earlier volumes
time-contract-summary-week = { $hours } h a week
time-contract-summary-month = { $hours } h a month
time-contract-summary-quarter = { $hours } h a quarter

## Period overview
time-view = Period
time-view-week = Week
time-view-month = Month
time-month-previous = Previous month
time-month-next = Next month
time-month-this = This month
time-by-client = By client
time-activity = Activity
time-sessions = Sessions
time-period-empty = Nothing tracked in this period.
time-stat-hours = Hours
time-stat-hours-split = { $other } h not billable
time-stat-value = Revenue generated
time-stat-currencies = { $count ->
    [one] 1 currency
   *[other] { $count } currencies
}
time-stat-pace-month = By the end of the month
time-stat-pace-week = By the end of the week
time-stat-per-day = Per day worked
time-stat-unbilled = To invoice
time-stat-unbilled-none = Nothing
time-client-volume = { $used } / { $volume } h agreed
time-client-volume-pace = { $hours } h at this pace
time-client-invoice = Invoice { $hours } h
time-client-draft = Open the draft
time-client-invoiced = Invoiced
time-client-nothing = Not billable
time-session-invoiced = Invoiced
time-session-draft = On a draft
time-sessions-more = { $count ->
    [one] Show 1 more day
   *[other] Show { $count } more days
}
time-month-week = Week
time-month-open-week = Click to open the week
time-week-draw-hint = Drag to add, move or resize a session.
time-color-coral = Coral
time-color-orange = Orange
time-color-gold = Gold
time-color-lime = Lime
time-color-green = Green
time-color-teal = Teal
time-color-cyan = Cyan
time-color-blue = Blue
time-color-indigo = Indigo
time-color-purple = Purple
time-color-pink = Pink
time-color-slate = Slate
