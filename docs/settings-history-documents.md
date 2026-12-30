# Settings, history and the other feature folders

## Settings

`features/settings/` — **Impostazioni as a page** : `SettingsPage`, the
route `/impostazioni`, with its parts as anchors (`#aspetto`, `#lettura` («Larghezza del testo», `frame.md`), `#colori`, `#norme-rapide`, `#alias`, `#scorciatoie`,
`#aiuto`, `#sviluppo`, `#amministrazione`, `#dati`, `#merlt`, `#sessioni` (`SessionsSection`: the account's open web sessions, never in the desktop app), `#app-collegate`, `#informazioni`, and Work's four, `#work-regole`,
`#work-festivita`, `#work-liste`, `#work-modelli`): an index at the left
from `lg`, a list at the top below it; the index changes the anchor with `replace`, and the part comes in view by the
page's scroller alone (gotcha 34), followed for two seconds while the page grows (the aliases' catalog arrives late).
«Informazioni» holds, in the desktop app, «Cerca aggiornamenti» beside the version installed (`AppUpdates`, `services/localUpdates.ts`): only
where the local server's `/version` says `app.updates`. The page asks and says it asked; the outcome and «Riavvia ora» are the app's own windows.
`KeyboardShortcutsSection`, `AliasSection` and `QuickNormsSection` are its parts (they were dialogs). «Work» (rules, holidays, lists and task templates: `work/WorkSettingsSection`, once Work's tab «Regole e liste») is a
group of the index and a part of the page only where `useWorkStatus()` is `present`, never on the web; `/work/impostazioni` is
`WorkSettingsRedirect` (`?vista=` becomes the anchor, `?elenco=` stays; absent, plain `/impostazioni`). Every caller asks
the store (`openSettings(section)`, `settingsRequest`, session-only) and `Layout` turns the request into the
navigation (`settingsRoute.ts`, `useSettingsRequests`), keeping where it came from (`settingsFrom` in the history's
state): «Indietro» and Esc (pressed in the page or with the focus nowhere) go back there, or to `/` when it was
opened by its address. It comes in with `PageSlide` and leaves the other way (`back`): `Layout`'s key for it changes
only entering and leaving Impostazioni. What opens inside it opens in the page (`Expand`). A section's views (Pratiche's
list, dossier and trash; Learn's and Opus's views) move through `layout/ViewSlide` (LC98) in 180 ms (LC132): sideways
by 12 px, in their order, only between a list and its detail (`drill`), every other change as `PageFade`,
the focus then on the page's `data-page-title`; what arrives after a wait comes in through `ui/Arrive` over a `Skeleton`.
«Indietro» above a page's frame is `ui/BackLink` (LC104, Amministrazione): the focus lands on the title reached or,
toward an anchor (`/impostazioni#amministrazione`), on the anchored part's heading once drawn; the browser's own focus
of an anchored part that is no control drops it to the body, and `focusLanding` gives it back. `ui/Switch` (one size,
44 × 24), `ui/Textarea` (on `controlStyles`, as `Input`) and `ui/Card` (one box, no variants) are the common ones.

## Planner, history, documents

- `features/planner/` — Opus's planner: pages and views (`OpusPage`, `OpusViews`), the row and its list, the
  task sheet (`TaskSheet`, `TaskSheetFields`, `DossierPicker`, `TaskSheetScope`), the groups (`TaskGroup`),
  `WeekStrip`, the new task's dialog, the quick add, `PlannerHost` (mounted by `Layout`), the dossier's panel; the pure helpers
  (`taskDates`, `taskTree`, `taskDraft`, `datePhrase`, `quickAddLine`, `splitLinks`, `moveBetweenRows`) apart from the components. See «The planner».
- `features/history/` — `HistoryView.tsx` (norms and decisions in one list by day), `historyRows.ts` (shared with the
  Scrivania's «Letto di recente», `RecentHistory.tsx`) plus `NormaChangesSection.tsx` (see History above). The page is in the sections' frame (W2): one `h1`, «Cronologia», on
  every width, with the one search field («/» focuses it) and «Svuota cronologia» beside it
  — until W2 a phone's and a computer's header were both drawn, one hidden by CSS, and «/» focused the hidden field
  on a phone; the saved norms that changed come under the title, then the card. On `/dossier` the `h1` is the visible
  title of the list, of the open dossier and of «Cestino», and what sits under it is `h2` (a dossier's card; an open
  dossier's notes, acts, «Giurisprudenza» and «Rimossi di recente»).
- `features/ownNotes/` — the Cronologia's fourth filter, «Note» (`?mostra=note`, never the words): `OwnNotesList`, every
  note and highlight of the reader's newest first, or those that hold the words in the page's field, a page at a time;
  shared with ⌘K (`search.md`, «The reader's own notes in ⌘K»). Its three empty states are three sentences: none
  written, none with these words («Mostra tutte»), not readable now («Riprova»).
- `features/measures/` — the authorities' measures (the Garante privacy, CONSOB): `AuthoritiesPage` (`/provvedimenti`,
  «Prassi e autorità», the search) and `MeasurePage` (`/provvedimenti/…`), whose `MeasureView` draws the text in plain
  paragraphs, with no mark on it yet. `services/measureService.ts` sends `X-Reserve-Copy: 1` with `/fetch_measure`: it tells
  the API that a copy kept in reserve is shown here as one, and without it none is given. A copy (`copia` in the
  answer) has a notice above the text with why and the day it was read (`measureCopyMessage`): never one without the other.
- `features/documents/` — `DocumentReviewPage.tsx` (the page), `DropZone.tsx` (the box), `DocumentRow.tsx`
  (the document's row), `documentJob.ts`, `DocumentText.tsx`, `CitationList.tsx`,
  `citationGroups.ts`, `documentFile.ts`, `docx/` (the DOCX reader: `zipPackage.ts`, `xmlTokens.ts`,
  `docxText.ts`, `readDocxPackage.ts`, `docxWorkerClient.ts`, `docxReader.worker.ts`, `docxErrors.ts`; the writer:
  `writeDocxPackage.ts`, `docxRuns.ts`, `docxSplice.ts`, `zipWriter.ts`, `docxWriterClient.ts`,
  `docxWriter.worker.ts`), `documentCandidates.ts` (vocabulary, candidates, resolution, inheritance, fallback: pure),
  `documentServer.ts` (the catalog and `/parse_query_batch`), `documentLinks.ts` and `documentLinkServer.ts` (the
  links: which rows, their addresses, the paste), `documentReview.ts` (the user's choices, pure), `CompletionPicker.tsx`,
  `LinksPanel.tsx`, `PasteBox.tsx`; invented sample files for the tests in `__tests__/fixtures.ts`, `__tests__/docx/` and
  `__tests__/docx-saved/`; the spec's corpus scored by `__tests__/documentCorpus.test.ts`.
