# The planner (Work)

Personal tasks, filed under a dossier or in the inbox, with a planned date and a deadline the user writes
(`/api/tasks`, `apps/server/CLAUDE.md`). `components/features/planner/`; `types/tasks.ts`; `services/taskService.ts`
(maps the snake_case answer once). Wording: no string may suggest a computed deadline (`plannerStyle.test.ts`
checks the files; «termine calcolato» comes with wave 2 and its warning), and no Todoist names, icons or texts.

- **Pages**: `OpusPage` (in `PageFrame` with `section="opus"`; LC83, one compact header: «Attività» as the title over
  the three views, which the switcher focuses, «Cestino» on its row and the views' tabs on a row of their own under it
  from `md` (`beside`, LC130: the header wraps, the tabs last at full width); «Raggruppa» is in «Scadenziario»; from `md` the header sticks under the phone's bar, `--phone-bar-offset`; on a phone the
  tabs are the bar at the foot and the two options icons beside the title; each tab one name per width, the other
  `display: none`; the inbox's count on its tab, `plannerStore.inboxCount`; the trash keeps its own title; the view the
  frame's width, P2b), `OpusViews`: no view explains itself in a sentence; the quick add is the one way to add, in the
  flow at every width (no floating «+», no sheet, L-73). `TodayView` (by date: the missed deadlines under «Termini
  scaduti» — a past deadline is always there, whatever the planned date —, then the tasks planned before today whose
  deadline is not past or absent under «In ritardo», then today's under «Oggi · mar 17», drawn only with tasks, its
  rows not repeating «Oggi» (`dayShown`): `splitToday`; the owner's choice after the first pass, 20 October 2026; or,
  by «Raggruppa: per pratica», `plannerStore.grouping`, one group per dossier by title, the inbox last — the choice
  kept in this browser, `localStorage`; Learn's review is not a deadline and is not here, LC83; empty: «Nessun compito
  per oggi» on one line, then «Riprendi», the three dossiers last worked on, one row each), `UpcomingView` (P2c, LC83:
  the days' strip, `WeekStrip`, sticky under the header — one low row of the server's seven days from today, each
  «mar 17» on one line with its count under it, today in ink and `aria-current="date"`, the chosen day `aria-pressed`
  and underlined; a day chosen scrolls the content scroller alone so its block's heading stops under the strip where
  it sticks, smoothly unless reduced motion — never `scrollIntoView`, which also scrolls the layout's `overflow:
  hidden` ancestors once the scroller is at its end and slides the whole page up with no way back — then one block per
  day, «Oggi · mar 17», «Domani · mer 18», «Gio 19» (`blockHeading`), an empty day too, its rows not repeating the day
  (`TaskList.dayShown`: only a time); a task once, under its planned date when in range, else its deadline:
  `groupUpcoming`. The server answers today and six days, `view=upcoming`), `InboxView` (no dossier; empty on one line),
  `TaskTrashView` (`view=trash`: a task's trash is `deletedAt` on the row, not a `TrashEntry`, so it is not in the
  dossiers' `TrashPage`; «Ripristina», 30 days). «Today» is the server's day (`TaskViewAnswer.today`), never the browser's.
- **Groups** (`TaskGroup`, P2b): a view's groups fold and open by their heading (the accordion pattern: the toggle
  in the `h3`, `aria-expanded`), with the count and, for a dossier's group, «⋯» with «Apri la pratica»; folded for the
  session (`plannerStore.folded`, by key), instantly — only the arrow turns, and not under reduced motion. No «+
  Aggiungi compito» under the rows (LC83): a task for another day or dossier is typed in the field, «venerdì»,
  `#pratica`. Groups are by date or by dossier only (the views the server answers); by person comes with wave 4.
- **The row** (`TaskRow`, two levels, P2b; LC83: one line, 44–48 px, the signs at the right before «⋯», when its list is
  42 rem wide or more — a container query on `TaskList`'s `@container`, so a dossier's narrow panel keeps two levels): a real checkbox (Space ticks it), the title as a button (opens the
  task's sheet), the description in one grey line, then a line of signs: the planned day in its colour and in words
  (`rowDay`, `dayTone`, `DAY_TONE`: «Oggi» green, «Domani» amber, the weekday in the accent, a past one red with
  «in ritardo di N giorni»), the deadline bordered with its count (`countdown`: «scaduto da 2 giorni», «scade oggi»,
  «manca 1 giorno», «mancano 3 giorni»), the subtasks' counter (a button that opens and folds them in place; they
  start open in «Oggi» and «Prossimi giorni», where each is listed because it is due, folded in a list:
  `TaskList.subtasksOpen`), the repetition, the priority in words (1 «Urgente» is the most urgent, 4
  «Normale» the default and not shown; the tick's ring carries it too, in colour and in line, `PRIORITY_TICK`: thick
  and tinted red, tinted amber, dashed ink, thin — not a red-orange-blue scale with the last unmarked, which is another
  app's look —, the labels (first letter capitalised, as the dossiers' tags: `tagLabel`; stored as typed), the dossier at the line's right end in grey (a link; not in the dossier's own
  panel; it and the subtasks' counter lay their 44 px over the gaps from `md`, and take the line's height on a phone,
  where they would overlap the title's target), a thin rule under the row, «⋯» (Modifica, Aggiungi un sottocompito, Sposta nel cestino). `TaskList` nests subtasks one level under a
  parent in the same list (`nestTasks`; deeper ones under the top ancestor). **The dated lists miss the usual subtask**
  (`view=today`, `view=upcoming` answer the tasks whose own day falls there, and a subtask is written without one):
  `withSubtasks` (every list of «Oggi», «Prossimi giorni», «Senza data» and the month's) has `useMissingSubtasks` read
  each parent's own list — its dossier's, or the inbox — once per page (shared for 5 s, again after every write of the
  planner or of Work) and draw what it finds under the row, open, with the counter; a tick on one of them hides it the
  way the view's own rows are hidden (`useHiddenRows`). A read that fails is logged by its status and leaves the list as
  the view gave it. The task's sheet read the same lists all along, which is why a subtask showed only after a click; the arrows, Home and End move between
  the rows' ticks across every list of the page (`moveBetweenRows`, `data-task-lists`). A row that leaves (ticked,
  trashed) first hands the focus to the next row's tick, else the previous one's, else the view's heading
  (`focusAwayFrom`, `data-focus-fallback`), so Space and the arrows go on.
- **Writes** (`taskActions.ts`): a tick hides the row — until an answer read after the write landed
  (`optimistic.landed`, the write counter): a read that started before, or a failed one keeping the last answer,
  would show it again, not done — then `POST /complete` — a repeating task with its current
  `plannedDate` (the server needs it, and a stale one is a 409) — and the undo toast: «Annulla» reopens, or for a
  repeating task (`recurred`) puts the planned date back with a `PUT`. «Completa per sempre» (a repeating task only:
  the row's «⋯», the sheet's «⋯», and under the sheet's repetition) is `POST /complete { forever }`, the «Serie
  chiusa» toast, and «Annulla» `POST /reopen { recurrence }` with the rule it had. A deletion goes to the trash with its
  subtasks, «Annulla» restores. A refusal shows the row again and the server's Italian `detail` in the planner's toast
  — and a 4xx (409, 404) makes the views read again, or the stale row would be refused the same way at every try
  (`PlannerHost`, at the top: the undo toast holds the bottom). Every write bumps `plannerStore.version` and every view
  mounted reads again; nothing holds tasks between reads. No toast, log or error carries a task's title (it may name a
  client): `useTaskView` and the count log a status only.
- **Adding**: `QuickAddField` at the top of each view (a title and Enter, at 16 px on a phone; «Dettagli» opens dates,
  priority and dossier in a `ui/Collapsible` under the row, the box growing, its arrow turning, Esc closing it — U1b;
  a line says where the task goes; a task that will not show in the view is announced; the field keeps its hint whole,
  12 em of its own 16 px text whatever the text size, never wider than its line, the ＋ with it, and on a row too narrow
  for it and its two buttons — a phone — the buttons go under it, at the right); «c» (as in «compito») from anywhere opens
  `TaskDialog` (`PlannerHost`, mounted by `Layout`; not in a field, with a modifier, or under a dialog,
  a menu or a `data-find-overlay`), with the dossier chosen on `/dossier?dossier=` and today's date on «Oggi» and
  «Prossimi giorni»; a task the page will not list is announced, as from the field; listed in the «?» dialog. The
  origin follows the dossier's kind (`studio` or `lavoro`).
- **The line read** (LC78): the quick add's line is read as it is typed (`quickAddLine.ts`): a date in words, Italian
  or English (`datePhrase.ts`: oggi, domani, a weekday — today's is next week's —, «tra 3 giorni», «20 novembre»,
  «20/11» — a past day is next year's —, «alle 10», and the five repetitions only, «ogni! …» or «dopo il
  completamento» counting from the day it is done; any other «ogni …» stays text whole; a time alone is today's),
  `#pratica` (a whole title, the longest, or one word that begins one title only; never in the dossier's panel, where
  a `#` at a word's start makes the field say the task stays there, `lockedHash`, LC83),
  `@etichetta`, `p1`–`p4`, `{termine}` (the deadline, with its time). Symbols count at the start of a word only. What
  was read is a row of chips under the field, in the flow (L-73), and a chip clicked turns its words back into text;
  the dossiers a `#…` may mean are listed there too (the arrows and Enter choose, Esc closes the list, the next Esc
  empties the title). Under them, once something is typed, the summary — day and time, deadline, priority, labels,
  dossier or inbox — in a polite live region, always mounted and empty when idle, so what was read is said aloud
  (LC83). The title saved is the line without what was read; what was read wins over «Dettagli». The
  dialog («c») reads no words. `datePhrase` is pure and shared with the CSV import (LC80).
- **The task's sheet** (`TaskSheet`, P2a; a `ui/Modal` with its own header, `labelledBy`, the whole screen below
  `sm`, `phoneFullScreen`): the path (the dossier, a link, or «Lista d'ingresso»; a subtask's parent, which opens it),
  «Compito precedente» and «Compito successivo» (and j, k, not in a field or a menu: `aria-keyshortcuts`), «⋯»
  (Aggiungi un sottocompito, Sposta nel cestino), «Chiudi». On the left the tick, the title (edited where it stands:
  Enter or leaving it saves, Esc gives up the edit before it closes the sheet) and the description (its links live
  while read; «Modifica la descrizione» or a click on its words opens the field, leaving it saves), then the open
  subtasks (ticked there, each opening in the sheet; «N da fare»: the server lists open tasks only, so no «3/5») and
  «Aggiungi un sottocompito». On the right, under the title on a phone, `TaskSheetFields` in the brief's order:
  Dossier (`DossierPicker`, a combobox that searches the titles; a subtask's is its parent's, shown), Data
  pianificata, Termine finale with its count, Priorità (a `MenuButton` of four `menuitemradio`, a flag in the
  priority's colour, `MenuItem.iconClassName`), Etichette (chips, Enter or a comma adds), Ripetizione last. No field
  for what the server does not keep (reminders, an assignee, a place, comments). A change saves when it is made —
  a choice at once, a typed field (title, description, a date, a time) when it is left or at Enter, a date half typed
  (`validity.badInput`) put back, never saved as cleared; Esc in a field with a change not saved (the title, the
  description, a date, a time, a label being typed) gives the change up and keeps the sheet open, the next Esc closes
  it — one `PUT` at a time per sheet, the changes made meanwhile
  merged and sent after it, so the server never ends on an older value than the sheet shows; `draftProblem` refuses
  first what the server would refuse, and a refusal puts the sheet back to the last saved copy and says why in the
  server's words. The scope keeps the sheet's saved copy (`onSaved`), so a task moved out of the view (to a dossier,
  from the inbox) stays current in its sheet. `TaskSheetScope` wraps a view's lists (`data-task-lists`): one
  sheet per view, the arrows step through the rows as they stand on the page (a folded group or subtask is skipped;
  a task saved out of the view steps from its old place), and closing gives the focus to the task's row, else the row
  now in its place. Opened from «Aggiungi un sottocompito», the field to add one has the focus (`initialFocusRef`),
  and the request stays with that task. `Modal`'s Tab trap sends Shift+Tab from an element outside its list (the
  sheet's wrapper, `tabIndex -1`) to the last one, not out of the dialog. `TaskDialog` is the new task only («c»): every field (`TaskFields`; a repetition and a deadline
  switch each other off, and the times need their dates). `taskDraft.ts` checks what the server would refuse before
  sending and builds the input (a subtask's dossier is never sent: it is its parent's).
- **The dossier's panel** (`DossierTasksPanel`, after the header of `DossierDetailView`): its open tasks and the quick
  add with the dossier fixed.
- **The count** beside «Scadenziario» and on the switcher's Opus entry: the today view's length, set by `TodayView`'s read
  and by `PlannerHost` every two minutes while the tab is visible and after every write.
- **A new day**: every read stores the server's day (`plannerStore.today`); when one answers a different day (the
  count's, every two minutes) or the tab comes back into view, every view mounted reads again, and the quick add,
  keyed on the day, proposes the new one. A page left open overnight no longer files the morning's first task under
  yesterday.
- **Focus after the sheet**: a task saved out of the view leaves after the sheet gave its row the focus back;
  `focusWhenRowLeaves` watches for a few seconds and hands the focus to the row's neighbour (or the heading) when no
  row of the task is left. A subtask ticked in the sheet hands it to the next subtask, else the field to add one.
- **Origin**: a task's origin follows its dossier's kind when it is created or moved to another dossier (`studio`
  for a dossier di studio, else `lavoro`; a `forum` origin is kept); a subtask takes its parent's.
- Style: Gymnasium's tokens (`studia/progress/tokens.ts`) and `plannerStyles.ts`; every control 44 px at every width
  and no text under 11 px (`plannerStyle.test.ts` reads the folder). The tick (`TaskCheckbox`) is the native checkbox
  as a transparent 44 px square over the 20 px box it draws; the title is a 44 px button; the dossier's link is 44 px
  tall with its extra height laid over the gaps (`-my-3.5`). **A list that is a `grid` gets `grid-cols-1`** (a track
  that may shrink): with the implicit `auto` track one `truncate` line — the dossier's name — widened every row to
  763 px on a 390 px phone and clipped it (seen by «occhi», the headless pass, 20 October 2026).
