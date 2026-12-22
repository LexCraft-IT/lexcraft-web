# The practice: the reading table and its windows

## The search and the reader on the common controls

**The search and the reader on the common controls** (LC113, omologazione 8 of 14): `components/features/search/`
(with `caseLaw/`) and `practice/` draw `Button`, `IconButton`, `Input` and `Select`: the glosses' and margin notes' commands
(`Button` quiet, 36 px from md: a text command is never `sm`, which its border makes 34), the reading toolbar's tools (`Button` quiet with `vlx-hover-tile`; the highlighter's and the
note's tools take the bar's look by `triggerClassName`), ⌘K's fields (the box stays cmdk's and keeps the focus at the
opening), the find window, «Apri accanto» and «Azioni» of a row in «Fonti» (36 px from `md`, 44 on a phone). The case
law's section opens as an `Expand` under its heading (Esc closes it); a row's text sits in an open `Expand`, so «Mostra
tutto» follows the height on `REPEAT_OPEN` (LC132). «Fonti · Atti · Compiti» are `SegmentedTabs size="sm"`; «Seleziona»
carries `aria-controls`. `search/ricerca.guard.test.ts` refuses, in both folders, a bare `<button>`, `<select>` or
`<input>` without `bare-button: <reason>` on the line above, the old local looks (`ACTION`, `LINK`, `FIELD_INPUT`…),
a 6, 10 or 16 px radius and a duration by hand; the windows over the content still there (L-73) are listed, left out
of those checks, and no new one comes in.

## The practice and its two views

**The practice.** A practice is the table of one question (spec `2026-10-08-norm-tab-container-design.md`):
acts with their articles, then «Giurisprudenza», and the light windows beside the table. It is UI state saved in
the browser (gotcha 17); the store holds it as `practices` with `activePracticeId`, and every way in routes to it.
A court decision is an entry of a practice, never a tab: one entry per decision per practice (`openDecision`
reuses the entry `sameDecision` matches, and a later citation that adds a section to a still unresolved entry
replaces its reference, so the entry asks again with it). `openDecision(reference, { fromLink: true, besideId })` is
the read from a link — the practice `besideId` names (a practice, one of its windows or the phone's reader),
else the active one, created as «Sentenze» when there is none; on the desktop a window beside the table, the window
the link was clicked in being the asker and so never the one a third window replaces (`besideWith`, T16); on a phone the
full-screen reader. A found answer gives the entry its identity (`setDecisionEntryIdentity`); when another entry already
holds that decision the two merge — the survivor keeps the richer fields, its window, its row, its way-back entries and
the pending reveal follow, and it asks to take keyboard focus (`decisionFocusRequest`). The ways in:
the palette (a citation such as «Cass. civ. 10787/2024» is read by `decisionCitationParser.ts`
before the norm parser, unless the first word is one of the user's alias triggers), `DecisionLink` (a
plain click opens the decision's preview; its «Apri accanto», on the search page, opens the decision beside the
article and, given a `backEntry`, records the jump in `readingBackStack` so «‹ Torna a art. 2043 c.c.» works as
for a citation jump, and elsewhere («Apri la sentenza») goes to the address; any other click follows the real
`href`, which `DecisionAddress` turns into the same entry), the
palette's ⌘K on any page (there is no decisions page), the Cronologia
(a decision's row in `HistoryView`) and the address itself (queued in `pendingDecision`, drained by `SearchPanel`). The entry
persists its reference until the route has found it, then the identity (a cited section
travels with the reference to the route, which uses it to tell homonyms apart): the text is fetched again through `utils/decisionFetchCache.ts`.
The entry reads on the reading surface (`DecisionEntryView` over `DecisionAnswerBody`), where highlights and notes work as on an
article (see «A court decision takes the same tools»). «Cerca nella barra di ricerca», on a decision that was not found, opens the
palette with its citation typed in (`openCommandPaletteWith`, taken once). A subject has one mounted reading surface:
on the desktop the rows are drawn only in the overview, where no window is open, and the reading view's index mounts no
reading surface (a row whose subject a window shows still folds and says «Aperto accanto», a guard the two views no
longer reach; a phone's reader replaces the table instead), and the find window, the way back and the index reach the
row or the window through the store's reveal actions.

**The two views** (U2, L-61 and L-62, the owner, 5 November 2026; spec `2026-11-09-u2-practice-two-views-design.md`).
On the desktop a practice with no window beside is **the overview** («Panoramica»): one panel per act in a grid
(`OVERVIEW_GRID`: one column below about 1264 px of frame, two from there, three from about 1908 px; one act alone
takes the width), a hairline box on the page's ground with its tools beside its title (the title truncates, its
tooltip says it whole), and «Giurisprudenza» a strip of the frame's width under the panels in the decisions' tint —
the emerald the palette gives a decision, a wash and a hairline, the text ink —, its closed rows in columns of at least
26rem and an open one across the strip (`data-row-open`). With a window it is **the reading view** («Lettura»): the
table becomes an index of `INDEX_WIDTH` (320 px) on the left — the header compact, each act its 17 px heading with «⋯»
(Studio, Struttura, PDF inside it) and its articles one entry a line, «Giurisprudenza» one more entry —, the windows
share the rest (still at most two, D10), and below 420 px a window the index folds into the rail, whose overlay is the
same table, hidden while closed and never unmounted: the act blocks hold the structure window and Study Mode, which a
pick from them (it opens a window, which may fold the index) must not close. The index draws no act arrows (the
structure is in «⋯»). An entry (`PracticeIndexEntry`) opens its subject beside with the focus, or takes the focus to
its window; the entries shown beside are marked with the window's sign and, for a screen reader, in words («Vai alla
finestra: …, aperto accanto»; not `aria-current`, which would say it twice), and keep a hover «Togli dal tavolo». In
the reading view a row the practice reveals (a search that landed, a pick in the structure window, a find match, the
way back) opens beside and its row, opened by the reveal in the hidden overview, is closed again (`ReadingRow` takes
the reveal, `besideRefOfRow`; the column takes it only in the overview), with no focus taken. Entering the reading view
the page's scroller goes to its top; closing the last window brings the overview back at the place it was left at, one
kept per practice (followed on `scroll` while the overview is drawn: read after the switch, the browser would already
have clamped it). «Apri accanto» passes the focus to the window (`openBeside(…, { focus: true })`); a view that changes
under the focus by any other way (an entry's ✕, a link in an open row) gives it to the newest window, or to the
overview's first control.
The phone keeps its column (`layout="phone"`) and its full-screen reader. **The passage** (`practiceSwitch.ts`, L-62):
a row's «Apri accanto» that opens the first window and a window's «Chiudi» that closes the last play a View Transition
— each act's panel into its index entry (`vlx-practice-act-<id>`), the header and «Giurisprudenza» into theirs, the
windows (`vlx-practice-window-<n>`) in from the right and out again —, 260 ms on `--ease-out`, the pictures
unstretched and clipped by their box (`object-fit: none`, anchored at the top left, `overflow: clip`; the browser's
group animation moves the boxes and changes their width and height); any other change of view is immediate, as is
every change without View Transitions or under reduced motion. The pieces are named only while it plays
(`vlx-practice-switching` on the root, each piece's `--vlx-vt` on an element of class `vlx-vt`), as the section change
names `vlx-page`; a change asked while one plays waits for its end and then decides again what it does (the view may
have changed meanwhile). Closing the last window gives the focus to the subject's row (the act's heading when the act
is folded), closing one of two to the window left open. Dropping the passage's commit keeps the two views.

**The host props.** Despite their names, `ArticleTabContent`'s `tabId` and `readingOrigin.tabId`, `DecisionReadingSurface`'s
`hostTabId` and `CaseLawSection`'s `tabId` name the host a surface reads in: a practice (its row) or one of its windows
(or the phone's reader), never a tab. They give the find window the id it registers the text root under (`findHostId` overrides
it with the window's practice), the way-back entry its `tabId`, and the links they render their `besideId`. A surface with no
host (a preview such as the palette's result card, a decision read in the dossier) registers and records nothing, and a
decision's draws no «Cerca nel testo» (`DecisionReadingToolbar` without `onToggleFind`): the find window would have
nothing of it to search. Off the search page (the dossier) its `onLeave` takes the reader to the workspace when a norm or
a decision the text cites is sent there; a host with norms of its own (the dossier, D7d) takes the cited norms instead,
`citedNorms` (`holds`, `open(citation, link)`), and nothing is searched.

## The folders `features/workspace` and `features/practice`

- `features/workspace/` — what a practice's rows borrow from the old workspace: `LazyStudyMode` (the
  `StudyMode/` bundle behind `lazy()`; `CompareView` is lazy the same way) and
  `ArticleNavigation` (an act's previous/next arrows). The floating tabs, their dock and their panels are gone
  (round 6 of the norm-tab redesign).
- `features/practice/` — the practice, the norm-tab's replacement (spec
  `2026-10-08-norm-tab-container-design.md`): `PracticeTable` (the active practice on the desktop:
  header in the page frame's type — the name in `PAGE_TITLE`, the count line under it, «Salva come dossier» and «⋯» on
  its right; in the reading view's index (`layout="index"`, U2) the name in 22 px and «Salva come dossier» a 44 px
  icon —, the streaming bar, then
  `PracticeColumn`; the topic searches are windows beside it on the desktop and the full-screen reader's
  subject on a phone); `PracticeColumn` (the acts, dragged
  into order, then «Giurisprudenza»; `layout`: `phone`, `overview` — the grid, `rectSortingStrategy` — or `index`, see
  «The two views»; outside the index it takes the reveal once) of `PracticeActBlock` (an act, R3 — in the overview a
  panel, a hairline box, and in the index a heading that pins nothing, U2 —: a section
  with no card around it — its sticky heading, the act's name in EB Garamond 22 px over a hairline, with Studio,
  Struttura, PDF and «⋯» as neutral quiet buttons — on a phone one row, the title and «⋯», which holds Studio,
  Struttura and PDF, and the meta line only when it says more than the count —; the index line of its rows, drawn only
  for an act of more than one article, its chips in slate, on a phone one row that scrolls sideways beside the arrows;
  the rows; the structure window on the desktop, the drawer on a phone), `PracticeArticleRow` (an article, its reader mounted
  only while open) and `PracticeDecisionsSection` (the decisions, newest first, read in place through
  `DecisionEntryView`, under «Giurisprudenza (n)» in the act's type, no card; in the overview a strip in the decisions'
  tint, in the index `PracticeDecisionEntry`s), both rows on `PracticeRowShell` (the header-scoped toggle, «Togli dal tavolo»,
  «Apri accanto» (on the desktop a row whose subject a window shows folds and says «Aperto accanto ·
  Chiudi la finestra», so one subject has one mounted reading surface, T5 — a guard the two views no longer reach,
  kept and tested in `PracticeRowShell.test.tsx`; on a phone it opens the
  full-screen reader, icon-only so the row's name keeps its width, and no row ever folds));
  `PracticeBar` + `PracticeChip` (the bar of practices: since LC21 a still row of tabs over the reading columns, in the page's flow,
  `#tour-practice-bar`, reporting a height of 0; it was a card `fixed bottom-6`; a «⋯» per chip);
  `PracticePhoneView` (the phone's table: its head, `PhonePracticeHead`, one row, is the practice's name with «▾» — a
  tap lists the practices with «Nuova pratica»; R3 took the carousel's chevrons and dots away —, the count after it,
  which gives way first, «Salva come dossier» as a 44 px icon and its «⋯» (`usePracticeSaveActions`); with all of R3
  the text of «art. 1453 c.c.», one article of an act whose title takes one line, starts 251 px under the bar at the
  top at 390 and 360 px (each more line of title or meta, about 25 px more); R3b: below `md` neither the page, the
  column, a row nor the text root steps in — the layout's 16 px are the edge, the text runs from 16 to 16 —, the icons
  on the column's right edge reach 12 px into that margin (`-mr-3`: the row's ✕, the act's and the head's «⋯», the
  reading bar's tools, so the status keeps one line at 320 px), and a row shows a bolt when its article is among the
  quick norms, said in its toggle's name,
  over the same column; while `phoneReader` is set it draws `ReadingFullScreen` in the column's place
  — the column is not kept mounted under it, gotcha 26 — and gives the column back at the scroll
  position of the page's content scroller it left, asked for again while the remounted column grows
  until reached, the user scrolls or 3 s pass) and `ReadingFullScreen` (the phone's reader, T19:
  «‹ Pratica» at 44 px, the title, and `ReadingWindow`'s own body — `ReadingWindowBody` — for what
  `phoneReader` names: an article, a decision or a topic search). `phoneReader` (`{ practiceId, ref }`)
  is session state of its own, never saved and never the desktop's `beside`: `openPhoneReader`,
  `closePhoneReader`; on a phone `openDecision(…, { fromLink: true })` and `openTopicSearch` set it and touch
  neither `beside` nor the rows, the way back sets or clears it, a screen that widens clears it
  (`SearchPanel`), a reload starts on the table; every reveal of a row, the act's index and any other
  practice coming on screen (`activate`) clear it in their own update, and it is drawn only for the
  active practice. The practice list (a tap on the name) has «⋯» per practice: Rinomina, and Chiudi la
  pratica, at once with «Annulla» (`practiceUndo.ts`, K1a: the practice back at its index with its rows and its being
  active; «Chiudi tutte» and «Rimuovi l'atto» the same way, through the store's `reopenPractices` and
  `restorePracticeAct`: what was opened meanwhile stays, the windows come back only while the row has room for two,
  and the same act added again meanwhile takes the removed articles instead of a second copy; the structure window
  and the phone's reader are not brought back);
  `PracticeParts` (the migration's notice, taken once and mounted by `SearchPanel` over both layouts, in
  the toast band; the empty practice; the name editor); `practiceView.ts` (helpers kept out of the
  component files). `ReadingRow` (the table and the active practice's windows beside it, `ReadingWindow` each, on widths
  from the pure `besideLayout`: with no window the overview, the table the whole area; with windows the reading view,
  the index at `INDEX_WIDTH` (320 px) and the windows sharing the rest while each gets 420 px, else a 48 px rail that
  opens the index as an overlay closed by Esc or a click outside — the same table, hidden while closed (U2, «The two
  views») —; `SearchPanel` mounts it on the desktop in
  place of the bare table, at the frame's width with or without a window beside: the search page is a `full` page
  with no cap of its own, so the row never reaches past its parent (U1; it escaped `ReaderLayout`'s `max-w-5xl`, now
  gone)) and `ReadingWindow` (the light window: title, «Chiudi», a scrolling body with
  the column's bottom padding, the body by kind; it reads under its own id and passes its practice as
  `findHostId`, and an article as `ArticleTabContent variant="beside"`: the compact `ReadingToolbar`
  (notes and highlights in words, and behind «⋯» discussions, the find window and copy), and no Studio,
  Studia row, MERL-T entry or graph rail; the `row` variant is the table's). «Salva come dossier» and «Aggiungi a un dossier…» (spec §7): `practiceDossierItems`
  (pure: the items in table order, each article from its own `norma_data`, a code's search and index
  copies one item; `dossierHoldsArticle`), `useSavePracticeAsDossier` (create first, add, order once,
  wait for the items to settle and count them; one save at a time per practice, `usePracticeSaving`),
  `usePracticeSaveActions` (the header's button, the «⋯» entries, the picker and the outcome's toast,
  portalled in the toast band: inside the bar a `fixed` child would be placed against it, gotchas 22
  and 26) and `PracticeDossierPicker` (a `ui/Modal`). Three CSS variables carry measured heights:
  `--practice-head` (the act block's heading, sticky from `md` up over the open rows' toolbars
  (`Z_INDEX.stickyHead`); on a phone it wraps and scrolls with the block, and the variable is 0; the
  rows' scroll margin reads it, and an open row passes it on as `--reading-toolbar-top`, which
  `ReadingToolbar` reads with a `0px` fallback, so the toolbar pins under the heading and is unchanged
  elsewhere) and `--practice-bar-height` (the bar's
  height, set by `SearchPanel` on the workspace area: the column's bottom padding keeps its last row
  clear of the bar).
  The tours are gone (16 Nov 2026, `config/tourConfig.ts` version 3): the eleven driver.js popover tours gave way to the
  first-run guide, two pages (`features/welcome/WelcomeGuide`). `useTour` opens it only for `welcome` (held while a
  first-run screen that must be answered is up, `holdTours`); `PracticeTable`'s `practice`, `PracticeActBlock`'s
  `practiceAct` and the other pages' asks (`tryStartTour`) show nothing. The `#tour-…` ids stay in the pages, and some
  tests find elements by them.
  `SearchPanel` mounts them (imported statically: the table is the app's main surface; Study Mode and
  `CompareView` stay behind `lazy()`; `PDFViewer`, a space in the page since LC124, is static too), one layout per breakpoint (`useIsDesktop`); a decision opened from any link lands in its practice
  and opens beside on the desktop (the window a link was clicked in is never the one a third window
  replaces) or in the full-screen reader on a phone (`isDesktopViewport`), a norm cited in a window (or
  in the reader) enters its act and opens beside that window (in the reader, on a phone; `SearchPanel`:
  `besideId` naming a window or the reader's subject), and searches, the index, topic searches and
  the dossier's «Apri tutto» (`dossier/openInPractice.ts`: one practice, its decisions unread, identified
  from what the dossier kept, `addKnownDecisions`, so «Salva come dossier» saves them back) land in
  the practices.
