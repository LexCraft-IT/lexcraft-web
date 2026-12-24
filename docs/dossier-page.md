# The dossier: list, collection, versions and files

## Collection, rows and versions

- **Collection**: `AddToDossierPopover.tsx` is the add-from-reading entry
  point for articles (from `ReadingToolbar`, opening under it) and for
  decisions (`DecisionView`'s actions, with `sentenza`, opening under them): a space in the page (LC125, L-73, `Expand`). It lists recent dossiers,
  guards duplicates, and its inline "Nuovo dossier" waits for the server id
  before adding — `createDossier()` returns `Promise<string | null>`.
  `DossierModal` is create-only and opens on its form («Nuovo dossier», the name field focused; B7), and the list
  opens the dossier it made (`onCreated`, W8). In the desktop app «Nuova pratica» of «Pratiche» is not it: it is the
  register's `WorkRegisterNew` (client, counterparty, name, code), the one way a practice begins there (W1); its
  practice makes the dossier and opens. **Where Work is (the gate says `present`) «Pratiche» is one list by deadline**
  (R8, G-815; W7), `work/PracticeDeadlineList`: no cards, no table, no choice between them. A row is a link to the
  practice's «Quadro» and says the day it waits for in a block (`DayBlock`), its name in the reader's serif over its
  line (code, state when not «Attiva», the matter, court and R.G. of its open proceeding — else of its first —, else its
  parties), the thing
  to do with its day and, for a term a rule computed, the rule's norm (`WorkRule.reference`), and how far it is
  (`TermChip`). What it waits for is its earliest open dated event, **a past one included**; with no such event (an
  out-of-court matter), its earliest dated plain task, on its deadline, else on its planned day (`dueByPractice` in
  `work/practiceDeadlines.ts`; not `nextByPractice`, the earliest *not past*, which the Agenda's «Riprendi» still
  reads): hearings, terms and checks are what expires, and an expired term opens the list. **Nothing expired stays out
  of sight** (Guglielmo, 14 Dec 2026): a practice that waits for an event keeps the event on its row, and its tasks
  whose day is past are one more red sign beside the term («un compito scaduto», `overdueTasksByPractice`); such a
  practice is in «Scadute», and the page's sentence counts those tasks. **An open event with no date** («Senza data», T199: the firm's register has them, core `no_date` alert) is no day to count to, so it never stands in the term: `undatedByPractice` says it apart (`PracticeDeadline.undated`), the row adds the red «un evento senza data» beside the term (alone, with the event's title and «Senza data», for a practice that waits for nothing else), the practice is in «Scadute» and not in «Senza eventi», the sentence counts the events, and `needsAttention` (a past term or such an event) puts it before the others in «Per scadenza» (`sortByDue`'s `alertOf`); the practice's head and «Prossimo evento» of the lists and of the Registro (cards: the text; table and «Elenco»: the button that opens the event) say «Senza data» when nothing dated is to come, and the event's form («Nuovo evento»: «Senza data») and sheet (an empty «Data» takes the hour with it) write it. Five reads
  (`usePracticeDeadlines`: practices, events, the dated tasks of the 180 days before and after today, proceedings,
  rules); the list waits for the first three and never says «nessun termine» of what is not read; if one of them fails
  it says so with «Riprova», the rows say nothing of a term and only «Tutte» of the filters answers. Over
  it: the search («Nome, cliente o R.G.», also the code, the parties, the court), the filters that count (`ui/FilterChip`:
  «Tutte», «Scadute», «Questa settimana» — today and the seven days after —, «Senza eventi»; a closed practice is only in
  «Tutte»), «Filtra per categoria» when there are categories, and the order, three (`PRACTICE_ORDERS`: «Per scadenza»
  by default, «Più recenti», «Nome», none of them with the pinned first: a row shows no pin; remembered in
  `lexcraft.pratiche.ordine`). The page's sentence under the title counts the section's dossiers whose practice is not
  closed and what expires («5 pratiche aperte: 1 termine scaduto, 1 compito scaduto, 2 scadenze entro sette giorni.»). A dossier of the
  app that is no practice keeps a row, with what it holds and no term. A row has no «⋯»: «Modifica» and the trash are
  on the practice's page (a practice's dossier is not deleted from a list: the core answers 409). **A term has three tones**
  (R10, G-817; `work/term.ts`, `work/TermChip.tsx`): red once past, amber from today to seven days on
  (`TERM_NEAR_DAYS`), plain beyond; «scaduto da 3 giorni», «oggi», «domani», «tra 23 giorni», «nessun termine», a term
  kept «fatto»; the inks are the highlighters' (`--hl-*`), in the dark the state colours over a veil of them. The planner's
  own count (`countdown`, «mancano 3 giorni») stays the tasks'. The cards and the table (`DossierRows`) are the study
  dossiers', on the web, where nothing of Work is read; in the app, while Work's status is on its way, the list waits
  for it rather than drawing the cards first. With no dossier in the section no search, order or view is drawn over the
  empty list, which is the states' `EmptyState` with the empty folder's engraving; in the app its words say what a
  practice is and offer «Crea la prima pratica» and «Importa da un file» (where Work is: «Importa da file JSON» and «Importa da foglio Excel»).
  **A dossier's page with a Work practice** (the desktop app, `useDossierWork`) is the practice's page (R9, G-816).
  Over the name, in the `h1`, a label's line with its code and its state (`PracticeEyebrow`: «Attiva» in the green of a
  term kept, the others plain; a pinned practice says «Tra i preferiti» there), so the title a screen reader hears is
  code, state and name. Beside the title one full button, «Aggiungi» («Udienza o termine» first — the Agenda's window
  open on an event —, then what goes into the dossier; a task is added from the Quadro's quick field alone, G-806: no
  «Nuovo impegno» on the page), and «Altre azioni» with the rest (edit, pin, compare, the exports, «Pubblica nel Forum», the trash — the
  practice's, never the dossier's); the Forum's state menu shows beside them only once the practice is published.
  Under it **four boxes** (`work/PracticeHead`): «Cliente» with its role, «Autorità» with the section and the judge (a
  party of the practice), «R.G.» with the rite — all from the open proceeding, else the first — and «Prossimo termine»,
  the earliest open dated event, a past one included, with the norm of the rule that computed it and the event it is
  counted from; its words open the event's sheet (`WorkEventSheet` is mounted there). A box with nothing to say says
  what is missing. No line of facts («Pratica di lavoro · creata il…»). In the app, while the practice is read the
  head keeps its place empty, never the dossier's row of buttons first; a status of Work that could not be read is not
  waited for (`useDossierWork`: `pending` is false then), and the page is the dossier's. Then **seven tabs** in the
  order of the work (`ui/PageTabs`: words on a line, a rule that slides under the chosen one, a count where it is a
  number worth reading and only once it is read): «Quadro», «Procedimenti», «Atti», «Documenti», «Fonti», «Diario»,
  «Contabilità». «Atti» (the dossier's: the acts written, the product) and «Documenti» (the practice's: the material)
  stay two tabs (G-792, Guglielmo on 14 Dec 2026: «Atti sono il prodotto, documenti sono il materiale»). Nothing is
  twice (W2): the dossier's «Compiti» and the practice's «Parti» are in «Quadro», the practice's diary over the dated
  facts of the sources in «Diario» (the view's id stays `cronologia`). Old addresses lead where things are:
  `?vista=compiti` and `?vista=parti` open «Quadro», `?vista=diario` «Diario», `?vista=tempo|addebiti` «Contabilità»
  (`WORK_SECTION_MOVED`,
  `WORK_FOLDED_VIEWS`). With no `vista` the page opens on its first tab: «Quadro» in the desktop app, «Fonti» on the
  web. **«Quadro»** (`work/PracticeQuadro`) is two columns, one where the page is narrow (a container query): the
  practice's terms and hearings by day (W12: no longer by number under their proceeding) — the latest three dated
  closed ones struck through with «fatto» and every open one with its `TermChip`, the norm of its rule and the core's marks,
  its words opening the event's sheet; «Nuovo evento» is the Agenda's window open on an event —, the dossier's tasks
  («Da fare»: `DossierTasksPanel quadro`, mounted by the dossier's page and handed in, so a task being written
  survives a change of tab: the Quadro stays mounted, hidden) and the practice's own data; beside them the parties
  (`WorkPartiSection`: a row's order, «Modifica» and «Togli dalla pratica» are in its «⋯»), the latest three documents
  and the time and money in one sentence, each leading to its tab. Without a practice the page is the dossier's as it
  was: «Fonti», «Atti», «Compiti», «Cronologia» in `SegmentedTabs`, the line of facts and the row of buttons.
- **Rows**: an article's row in «Fonti» is the table's (`PracticeArticleRow` in `PracticeRowShell`); in a dossier its
  «⋯» has the star, a note, the move to another dossier and the removal (`rowDossierItems`, `practice/inDossier.ts`).
- **Versions**: an item keeps the version it was added with (`versione`,
  `data_versione`), whichever button added it (`normaForDossier` for the window
  header's), and `dossierContainsArticle` tells two versions of one article apart,
  so both can sit in one dossier. A row shows "Testo al 29/12/2007" for a past
  text; the reader is read-only on it (gotcha 32).
  The item key (`buildItemKey`) carries no version, by contract (annotations are
  keyed on it), so whatever caches, groups or compares items by article adds
  `versionKey` (`utils/versionDisplay.ts`): the reader's fetch cache
  (`articleFetchCache`), `computeNormaGroups`, `dossierContainsArticle`. "Apri tutto"
  and the quick-open of the list view build their searches from a group
  (`searchParamsFromGroup`, `searchesForGroups`) into ONE practice (`dossier/openInPractice.ts`): a
  group asking for a past text lands as rows of its act, beside the text in force; the dossier's
  decisions come too when the whole dossier is opened, unread (`addKnownDecisions`).

## The folder `features/dossier`

`features/dossier/` — `DossierPage.tsx` is a thin shell routing list/detail via
`?dossier=<id>`; `DossierListView.tsx` (a grid of cards of at least 20rem, `CARD_GRID_COLUMNS` — U1: as many
columns as the frame holds, four at 1920 px, seven at 2560 in full screen —, context menu, shortcuts `n` `/`
`i`; the search (`ui/Input`), then the order — a choice in a row since LC106, «Data · Nome · Elementi», a small
`ui/SegmentedTabs` with no panel (`radiogroup`, named «Ordina le pratiche», no «Ordina» in sight) — and «Filtra per
categoria» (`ui/Select`), one category at a time, «Tutte le categorie» first («Tutte» on a phone, by `useIsDesktop`), the categories of the section's dossiers, absent when
there are none — on one row on a computer; on a phone under the search, side by side while they fit, else the menu
wraps under the order; every button and menu of `features/dossier/` is a common one (`pratiche.guard.test.ts`: a
bare `<button>` or `<select>` only with `bare-button: <reason>` on the line above); on a phone the title keeps its row with «⋯» — «Importa da file JSON» (where Work is, also «Importa da foglio Excel»), «Cestino (n)» — and «+», M1; where Work is, «Importa» is a menu named «Importa (JSON di una pratica o foglio Excel)» whose workbook opens the preview in the page (`WorkExcelImportPanel` on `ui/Expand`, T199 PR F); the cards since S7c: an EB Garamond title, the
counts in one line from `countsParts`, «Creato il …», the quick open and «⋯»
always there at 44 px; with no dossier, the states' `EmptyState` with the empty folder's engraving, its words and the way to begin;
«Modifica pratica» and «Importa una pratica» open in the page since LC107 (L-73; `EditDossierPanel`,
`ImportDossierPanel` on `ui/Expand`): at the top of the list (a share link's `?import=` is read there) and under the
dossier's header; an import the server cut short (its caps, a 409 in Italian, G-576) stays open and says how many
items came in and why the others did not, in the server's words; a whole one opens the new dossier. The items go
one at a time at the write limit's pace (`IMPORT_PACE_MS`, under `WRITE_POINTS`' 200 a minute); a 429, a 5xx or no
answer waits (`Retry-After`, else 2, 4, 8 s) and tries again, and if it keeps failing the import stops, says why
(«Connessione persa», the server asking to slow down), counts what is left as «non ancora importate» (never
«scartate», which is a cap's 409) and offers «Riprendi» into the same dossier; while it runs the browser asks
before the page is left (`beforeunload`, L-74) and a line says that leaving stops it), `DossierDetailView.tsx` (tabs and header), `FontiToolbar.tsx` (the filter and «Seleziona»),
`DossierReadingView.tsx`, `DossierMeasuresSection.tsx`, `DossierNotesSection.tsx`, `dossierStyles.ts`
(the page's tokens, in the planner's measures), `DossierItemReader.tsx` (in-place article),
`AddToDossierPopover.tsx`, one file per space (LC125: the note, «Importa da norma», the PDF and «Pubblica nel Forum»
open under the header as `Expand`s, as «Modifica»; only the confirmations stay windows), shared helpers in
`dossierUtils.ts`, `dossierLayout.ts`, `dossierPdf.ts`, `pdfExcerpts.ts`, `dossierPdfMarks.ts`, `DossierPdfDialog.tsx`, `useActDetails.ts`.
