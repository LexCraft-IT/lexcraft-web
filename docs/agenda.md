# The Agenda (Work)

- **The Agenda** (Work's planner, 4 Dec 2026: «Attività» of Work is «Agenda»; Learn's and the Forum's stay «Attività»). One page
  for tasks and events, `OpusPage` with `section` Work. **Online** (`workStore.gate` not `present`) it is the planner as it
  was: «Scadenziario», «Prossimi giorni», «Lista d'ingresso», the tasks alone, no request to `/api/work`. **With Work** (the
  desktop app) the tabs are «Scadenziario», «Settimana» (`/work/prossimi`, the same view with the events), «Mese»
  (`/work/mese`, `AgendaMonthView`) and «Lista d'ingresso»; the trash and the quick add are the planner's. The data come
  from one place, `useWorkAgenda` (the week's events, `GET /views/week`, and the open events): an event shows the tasks the core made
  from it (`Task.workEventId`, which `/api/tasks` does not send: the web learns it from `event.openTasks`) as «N compiti
  collegati», and the task lists leave them out (`withoutLinked`): a deadline and its task are one thing, not two. «Scadenziario»
  lists today's open events above its tasks; «Settimana» puts each day's events above its tasks, «Da guardare subito» (overdue or
  undated events) first. **The days are the page's titles** (rifinitura 2, R10; `work/agendaWords.ts`): with Work a day's
  group is headed «Oggi» or «Domani» with the day in full beside it («mercoledì 10 marzo»), any other day by its weekday
  with its date (`dayTitle`; `TaskGroup` `title` and `second`), and «Scadenziario» opens with one sentence: the day in full
  and the open hearings and terms that expire, «Udienze e termini: 1 scaduto, 2 entro sette giorni» (`agendaSentence`; it
  names what it counts, since the tasks below are not in it). Online the planner's short headings («Oggi · lun 14», `blockHeading`) stay. **An event is
  one row everywhere** (`WorkEventRow`: the Agenda, the practice's Quadro and Procedimenti): the day and the hearing's time,
  the title opening its sheet, a quiet line (code and kind, the practice unless `showPractice={false}`, the norm of the
  rule that computed the date — `useRuleReference`, the rules read once, `readRulesShared` — or «regola <code>»,
  «perentorio», «regola non convalidata», the core's marks, «N compiti collegati», the priority, who answers for it), then
  its `TermChip`, «da fissare» with no date, «fatto» once closed. «Per persona» and «Per area» (`AgendaFilters`, in the address: `?persona=` a member's id, `?area=`) filter the
  events; with one on, the tasks are not listed (they have neither). A person is a member of the firm (`useWorkMembers`, `GET
  /work/members`): the events he answers for, his own or his practice's (`answering`, the core's rule). No name of a person is
  written as text anywhere in Work (core #830, #836): a practice's, an event's and an impegno's responsible are members chosen
  from the list (`RecordField` kind `member`), a rule is validated by a member (the session's by default), and the client, the
  counterparty, its lawyer and the judge are parties, subjects of the address book (`workParties.ts`); a practice answers only
  `parties: { client, counterparty }`, the names for the lists. The firm's lists have no «Persone» any more. The task that IS
  an event (an impegno, `is_event_task` on `/api/tasks`, local only) never reaches a task list (`taskService.list` drops it):
  the event is the row, and the planner's routes refuse to close or move it. The old addresses lead here: `/work/agenda` → `/work/prossimi`,
  `/work/allarmi` → `/work/scadenziario?avvisi=tutti`, `/work/persona/:p` and `/work/area/:a` → `/work/prossimi` with the filter.
  **The Quadro** (`WorkQuadroView`) draws the plain tasks beside the events: the week's view carries events only, and an
  impegno of kind «Compito» — what «Nuovo impegno» makes by default — is a task, so for a time a task for today, urgent, was in no
  box (owners' memo, 12 Dec 2026). It reads the planner's two dated lists (`useTaskView('today' | 'upcoming', …, 'work')`, the
  Agenda's own) and sorts them as «Oggi» does (`quadroTasks.ts`: `splitToday`; a task is in one box only): today's under the
  events in «Oggi» (with «N compiti» in its count), a past day or a past deadline in «In ritardo», the six days after today in «Prossimi
  7 giorni», merged with the events by day. The tasks an event made and the task that IS an event are left out (`linkedTaskIdsOf`,
  the Agenda's rule); a row opens the task's sheet (`TaskSheetScope`) over the Quadro. **«Nuovo impegno»** (`TaskDialog`): the form of
  a hearing, a term and a check is one, kept across the three — no `key` on it — and where it goes (area, practice, proceeding:
  `ImpegnoWhere`) is the window's, so it also survives a pass through «Compito»; the form comes in the way the choice moved (a fade and a
  shift of 12 px, `Element.animate` on the box that holds it, not under reduced motion), as `SegmentedTabPanel` does for tabs.
  **«Avvisi»** (`AvvisiBand`, it was «Allarmi») is a band over the three views: short — at most three rows, only what is
  overdue, hearings without outcome and filings without receipt, the most urgent first — with «Mostra tutti», which opens
  the whole list under it (`Expand`; `?avvisi=tutti`). «Rimanda» is on each row; the alerts never shown come marked «Nuovo»
  and are marked seen. **Practice names** (`usePracticeNames`, `PracticeLink`): wherever Work's views wrote `P-001` they write the
  dossier's title, linked to the practice's page; the code is the practice page's own small label. The month view draws events only, though
  the core's `GET /views/month` carries each day's open plain tasks too (`WorkMonthView.days[].tasks`, the wire's snake_case).
  **The client is whole** (phase 0 of the Work UI plan, 9 Dec 2026): `workService` and `types/work.ts` hold every route of the
  core's develop — impegni (`createImpegno`, `impegni`, `undatedImpegni`, `updateImpegno`, `completeImpegno`; the task of an
  impegno is the core's snake_case `WorkTaskWire`, never mapped, and `PATCH` and `DELETE` carry no `version`), the tasks'
  assignee, entries, fee documents, collections, a practice's accounts, the hours, to-bill and fees views, and the Excel
  export. A 409 is a `WorkConflictError` with the core's `code` and, on an issue refused, `missing`. **One folder per area**
  under `features/work/`, each empty until its session builds it, mounted once: `impegni/` (no mount: the planner is the
  page), `studio/` (Impostazioni → Work → «Studio e persone»), `rubrica/` (`/work/rubrica`), `parti/` (the practice's
  «Parti»), `tempo/` and `addebiti/` (the hours and expenses, the proforma, parcelle and collections of a practice),
  `contabilita/` (T169: the window «Contabilità», `/work/contabilita` with its tabs in `?scheda=`, which took in the old
  `/work/ore`, `/work/da-fatturare` and `/work/compensi`; and the practice's single tab «Contabilità», which mounts the
  two folders above; a document's lines are `addebiti/WorkDocumentLines.tsx`, the advance's form `WorkAdvanceForm.tsx`, the
  firm's accounting `studio/StudioAccounts.tsx`: core spec 2026-12-13-work-contabilita-design §2–§4; an issue sends the
  `totalCents` and `netCents` it showed). T199 (the firm's workbook, core #964, spec 2026-12-17-work-firm-workbook-format-design §2.5, §2.6, §5): a fee document
  carries its proceeding, «Entro il» and responsible (`addebiti/WorkDocumentFollow.tsx`, shared with the quotes; writable after the issue),
  «Annulla documento» (confirmed; a cancelled one is read and only «Riapri» is offered, the practice's list shows it behind «Mostra gli
  annullati», the window's state filter as «Annullati»); the practice's «Preventivi» (`contabilita/WorkQuotesSection.tsx`, `WorkQuoteForm.tsx`)
  sit under its documents — the practice's quote state and amount follow the latest quote, the server does that; a proceeding of type
  «Concorsuale» (or one that already has the data) draws «Procedura concorsuale» (`WorkInsolvencyBlock.tsx`: `PUT` writes all four fields whole,
  «Svuota» is the `DELETE`); an event's channel may be «Notifica UNEP» or «Altro» (no receipts), «Anomalia nelle ricevute» is asked for on a
  telematic or PEC one, and the party role «Curatore» is neutral), `excel/` (Impostazioni → Work → «Excel»; T199 PR F: the import takes LexCraft's workbook and the firm's, the preview names the format
  (`WorkExcelPreviewBody`) and, for the firm's, asks the choices of §4 — a name that is no member: «Crea persona» (never for a composite name
  or a party's), «È …» a member, «Lascia vuoto»; a party that could be several subjects: a candidate or «Uno nuovo» — and «Importa» waits for all
  of them; they go in the apply's body by the server's `key`, and a 409 `excel_choices_missing`/`excel_choices_invalid` keeps the preview
  (`useWorkExcelImport`, shared with the practices' page); each name starts from the server's `suggested` («Crea persona» or «Lascia vuoto», nothing when it has a reason), under each sheet's counts «Righe non importate:» gives `refusedBy` (the refused rows grouped by reason; a sheet that refuses some opens on it, its rows behind «Elenco delle righe»; «Righe importate con una correzione:» gives `adjustedBy` the same way, as a note in amber, not an error), and while the apply runs — one transaction, minutes, no client timeout — the page says «Importazione in corso…» (`ApplyingNote`). «Esporta nel formato dello studio» and «Cambia il modello» write into the firm's
  template through the shell's dialogs and show the server's report (`WorkFirmExportReport`)), `modelli/` (Impostazioni → Work → «Modelli di
  documento» with the letterhead, and «Nuovo da modello» in the practice's «Documenti»: `workTemplatesService.ts`,
  `types/workTemplates.ts`; the editor is Tiptap, loaded only when it opens, with the core's own nodes and no other
  (`editor/extensions.ts`), and `editor/templateJson.ts` turns its document into the core's tree: a new node goes in both
  and in the core's `body.ts`; it writes on the editor's sheet with the editor's bar, below), `editor/` (the look of a
  document being written, rifinitura 2, R11, G-794, G-819: `sheet.ts` the window, the table and the white sheet — white
  in the dark too, with the document's black and Times, the only values not Pietra's; `EditorBar` the short bar, the few
  commands of every day in view as data (`commands`), the rest behind «⋯» (`more`, `onAllCommands` for the engine's own),
  the state of the saving in the caller's words (`status`, `statusTone`) and the counter at its right end;
  `CharacterCounter` and `characterCount.ts` the count against the limit of D.M. 110/2023 — characters without spaces of
  the limit the server gives (`Editing.limit`, core spec 2026-12-14-work-document-editor §7), drawing nothing until both
  are there, amber from nine tenths, red over it with art. 5, the limit only a reference with no value of the case; it
  never blocks. The bar and the counter draw, the caller acts: the templates' editor and the documents' (`documenti/editor/`)
  import them), `documenti/` (the practice's
  «Documenti»: its own client and types, `workDocumentsService.ts` and `types/workDocuments.ts`; the files travel through
  `legalFetch`; a Word file's preview is the core's HTML in a frame with an empty `sandbox` and a policy that fetches
  nothing, an image is drawn only from bytes whose signature says it is one). An area's session works in its folder
  and in `__fixtures__/<area>.ts` (data and `…Routes` for `fakeWorkApi`) and touches no shared file.
