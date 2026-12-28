# The dossier

**The «Atti» tab** (LC53, `components/features/atti/DossierAttiPanel.tsx`) is the case's: «Istruzioni per Claude»
(`IstruzioniPerClaude`, Markdown with «Grassetto» and «Elenco», saved by itself after `SAVE_DELAY_MS`, the pending save
flushed on unmount), «File» and «Carica un file» (`PraticaFilesPanel`, over LC50's `/api/dossiers/:id/files…` through
`praticaFilesService`: originals the last changed first, versions under them, the case's trash with «Ripristina» and
«Elimina», asked first; 25 MB checked before sending; the routes' ceilings reworded and a 503 said as «I file della
pratica non sono attivi su questo server.», `praticaFilesError`). Before the first upload a notice (point 8 of the
proposal, plus «È una prova: non caricare atti veri di clienti.»), remembered under `visualex.atti.avviso-visto` (a
`user` key). The editor's old acts of the dossier, while `/api/atti` holds them, are listed above with «Scarica come
Word» (`attoDocx.ts`: a DOCX built with the web's own ZIP writer).

A dossier is where the articles needed for a task are aggregated and read.
It is **di lavoro** (a practice: it may hold a client's data; the default, and what every older
dossier is) or **di studio** (a topic studied) — `Dossier.kind`, chosen in `DossierModal` and
«Modifica» (`DossierKindChoice`; a new one starts from the section's kind), listed by section — Opus the
dossiers di lavoro, Gymnasium those di studio, Academia and the Forum the last of the two (`useDossierKind`;
every dossier without Gymnasium); a dossier opened by its address switches to its kind's section
(`showSectionOfDossier`), and «Aggiungi a dossier» lists the section's kind first — and named in
the detail's header line (`kindLabel`, `dossierKinds.ts`); `published` (its copy in the Forum, the owner's alone) and
`forumBlocked` come from the server (spec `docs/superpowers/specs/2026-10-13-environments-into-forum-design.md`).
It is **grouped by act** (spec `docs/superpowers/specs/2026-10-04-dossier-per-atto-design.md`).

- **«Fonti», the page by act**: `dossierLayout.ts` (pure) turns the items into sections: the notes, one block per act in
  the order the acts entered the dossier, the decisions in stored order. An act's identity is a code's name (the codice
  civile with or without its R.D. is one act) or `tipo_atto|numero_atto|data`; its articles sort by annex, number and
  ordinal, the text in force before past texts. The page counts, the list's card (`actsSummary`) and the PDF read that
  layout; on screen `DossierDetailView` draws, in this order: `FontiToolbar` (the filter of acts, articles, decisions and
  notes, «N di M», `/` for the field; «Seleziona», whose bar in the flow has «Sposta in…» and «Togli»; the rows read both
  through `FontiToolsContext`, `practice/fontiTools.ts`), `DossierReadingView` (the acts and the decisions), then
  `DossierMeasuresSection` (the authorities' measures) and `DossierNotesSection` (the free notes; a note an application
  wrote is drawn by `NoteText` as the lessons' closed Markdown, its lines kept, `---` a rule, never HTML or a link; folded
  only when its drawn height is over the folded box; the PDF prints it without its marks, `noteMarkdown` — the user's own
  as written, D4).
- **The reading is the Corpus's own**: `DossierReadingView` builds the dossier's bound table and draws it with
  `ReadingRow` on a computer and `PracticePhoneView` on a phone, so an act is a `PracticeActBlock`, an article a
  `PracticeArticleRow`, the decisions a `PracticeDecisionsSection` («Lettura» in the paragraphs on a practice with a
  `dossierId`, above: what a row says and does in a dossier). It opens with its rows closed but the last article read
  (`lastRead.ts`). A drag of an act saves the dossier's whole order (`writeActOrder`, `dossierItemOrder`,
  `setDossierItemOrder`), which waits, never sending a temporary id, while an added item is pending
  (`pendingDossierOrders`). An act's title and each row's «rubrica» come from `useActDetails` (`/fetch_rubriche`, one
  cached call per act; the PDF falls back to the last title read, `lastActTitle`). `/fetch_rubriche` answers 200 even when
  the source failed, so `actStructureCache` keeps no empty answer.
- **The header**: `PageFrame` with the section's phrase over the dossier's name (`kicker`: Gymnasium for a dossier di
  studio, else Opus) and the description under it; then the tags, one line of the facts (`countsLine`/`countsParts`, which
  the list's card says alike) and the actions in one row under them at every width: beside it, a long name was squeezed
  into a narrow column. A dossier with a practice of Work has `PracticeHead` in the place of that line.
- **Notes**: every note a dossier gets from the web takes the notes route
  (`addNoteToDossier` → `POST /dossiers/:id/notes`), the one Claude's notes take
  through MCP. A note about an article (`aboutItemId`) sits with it: a count on
  the closed row, the notes under the text when open, «Aggiungi una nota
  all'articolo»; a note whose article is no longer in the dossier shows among
  the free notes. Nothing on the dossier's page draws who wrote an entry (D7b): not the rows of articles and
  decisions, in their name neither, nor the notes, whose application's ones say it by their validation
  (`AiNoteEntryReview`). `createdBy` stays in the database, the account export and the PDF, which writes
  `claudeMarkSentence` («scritta da Claude Code (applicazione collegata)»); `ClaudeMark` is Studia's now. An undone removal
  keeps the ids (question 181): «Annulla» restores the trash entry, so a note stays
  about its article and Claude's mark survives, as in the MCP trash. The note dialog closes only once
  the server has the note, so a refused note keeps its text.
- **«Pubblica nel Forum»** (`DossierForumActions` in the header, spec
  `docs/superpowers/specs/2026-10-13-environments-into-forum-design.md` D3–D7; the owner's answers of
  14 October 2026): a dossier never published shows «Pubblica nel Forum» (disabled, «Ritirato dai dossier
  pubblici», when the admin withdrew its copy: `forumBlocked`); a published one a «Forum» menu naming its state
  («Nel Forum · v N», «Ritirato dai dossier pubblici», «Ritirato dall'amministrazione») with «Aggiorna la versione
  pubblicata», «Ritira dai dossier pubblici» / «Ripubblica nel Forum», «Apri i dossier pubblici» and «Elimina dai
  dossier pubblici» (danger confirmation, «Eliminare la copia pubblicata?»);
  each reads the dossier again (`refreshDossier`). `PublishDossierDialog` (in the page since LC125, L-73: an `Expand`
  under the header that `DossierDetailView` holds, not closed while the server works; its form is `PublishDossierForm`,
  which the Forum's `PublishDossierPicker` holds too, in its own `Expand` since LC138) asks title,
  description, category (`utils/forumCategories.ts`, the one list) and tags, reads the marks once, at
  opening, from the server (`publicationMarks.ts`: `loadPdfMarks`, never the browser's partial cache; a
  decision's anchors only when their words are still in its current text, `travellingSelection`, what is
  left out said in a sentence), and shows the preview built by
  `dossierPublication.ts` (`buildPublication`, pure: one function makes the rows and the payload, so
  nothing leaves that a row did not show). Every entry travels except a norm the rebuild refuses (listed
  as left out); highlights start ticked, every note — the dossier's own, those on its articles and
  decisions — unticked; a row whose article also sits in one of the user's dossiers di lavoro says so
  (the name is never sent). Marks are read under the private item's keys and sent under the rebuilt
  entry's (`rebuildNormEntry` then `buildItemKey`), so a downloader's reader finds them; text and anchors
  as stored (root rule 23). The machine's check (`utils/personalDataPatterns.ts`: codice fiscale,
  partita IVA and IBAN with their check digits, e-mail and PEC, Italian telephone numbers; never names)
  marks what it finds in the fields and the rows, changing no character; the owner's warning, one more
  line for a dossier di lavoro, and the required «Ho controllato: non contiene dati personali» stand
  before «Pubblica». An update starts from what the Forum holds (`getById`, once, never over a field the
  user changed; the minute's `refreshDossier` neither resets it nor reads the marks again) — its ticks too:
  exactly the notes, highlights and note entries the published copy carries (`ticksFromPublished`, by each
  row's `match`), so an update never drops a note sent before nor sends one left out — sends a new
  version and clears an emptied description (`null`); a 409 on «Pubblica» reads the dossier again and the
  dialog becomes the update.
- **The trash** (what a connected application deleted, and the dossiers, the entries removed from a dossier and the study cards the user deleted, 30 days; spec §10-11):
  one `useTrash` in `DossierPage` feeds «Cestino (n)» on the list (shown only
  when there is something), the page `?trash=1` (`TrashPage`: dossiers, entries
  «Da «dossier»», «Schede di studio» by their first questions, «Percorso «…»» with its modules and cards and
  «Modulo «modulo» · percorso» (the server's label split at its first « · ») for the courses of «Percorsi», `LINGO_CORSO` and `LINGO_CORSO_MODULO`, whose 404 on a
  restore — a module whose course is gone — keeps the entry with the server's words when the trash still has it) and a dossier's
  own «Rimossi di recente (n)» at its bottom (`DossierRecentlyRemoved`). Each
  entry (`TrashEntryRow`, `trashSummary.ts`) is restored whole — a 409 asks
  which dossier to restore into; a 404 drops an entry the server no longer has, and with a dossier
  chosen the trash is read again to tell that from the chosen dossier gone (asked again) — or
  emptied behind a danger confirmation; a
  restore reloads that dossier from the server (`refreshDossier`). A dossier deleted
  from the web goes there (owner, 13 October 2026, question 160): `deleteDossierWithUndo`
  (`dossier/deleteDossierWithUndo.ts`, the list's and the detail's «Elimina») removes it
  from the store, the server answers the trash entry's id, and the toast «Dossier «…»
  spostato nel cestino» has «Annulla», which restores that entry and reads the dossier
  back; a refusal puts it back where it was with a sync error and no toast. «Salva come
  dossier» that saved nothing discards its empty dossier from the trash at once
  (`discardEmptyDossier`, only when the server says it held nothing). Nothing replaces a
  workspace any more: «Sostituisci» went with environments (spec
  `2026-10-13-environments-into-forum`, D10). The page's trash is read again after a deletion and after «Annulla». Entries removed from
  a dossier go there too (owner, 13 October 2026, question 181): one article, a whole act
  («Rimuovi l'atto»), a multiple selection, a note, a decision. `removeItemsWithUndo`
  (`dossier/removeItemsWithUndo.ts`, wired in `DossierDetailView`) calls the store's
  `trashDossierItems(dossierId, ids)`, which removes them from the store and sends ONE
  `POST /dossiers/:id/trash-items`, so one action is one trash entry («3 articoli da «Ricorso
  Rossi»», «Rimosso da te»); the toast («Elemento rimosso», «N articoli rimossi») has «Annulla», which
  restores that entry and reads the dossier back (`refreshDossier`, not quiet); a refusal puts the
  entries back where they were with a sync error and no toast. An entry still saved (a temporary id in
  `pendingDossierItemIds`) refuses the whole removal with «Riprova tra un istante»: nothing is half removed.
  A multiple selection is removed with no confirmation, like the rest: «Annulla» is the way back (K1a). Nothing the web
  reaches deletes an entry for good any more (`removeFromDossier` and `restoreDossierItem`, which
  re-created entries under new ids, are gone). Study cards go through it too: «Elimina» on a draft or an archived card in
  «Le mie schede» (`studiaService.trash`) moves it at once, with no confirmation (LC89, L-80); the notification's «Annulla» restores the trash entry (`trashService.restore`) and lists it again (K1a), its
  «Apri il cestino» opens the shared trash (`/pratiche?trash=1`), and the focus goes to the next card or the title.
  A decision in the trash is named by the server's citation.
- **What another application changes shows without a reload** (`useDossierRefresh`, mounted by
  `DossierPage`): the open dossier (`refreshDossier(id, { quiet: true })`) or the list
  (`refreshDossiers`) is read again when the window comes back into focus or into view, and every
  minute while visible, at most once in 15 s; the trash joins the focus and the poll. Quiet reads
  only log a failure; they are skipped, or their answer dropped, while any dossier write is on its
  way (`dossierService.writesInFlight()`, counted around every write the service makes) or when the
  dossier (or the list) changed here while they travelled (Immer's new object); a dossier with an
  add, an undo or an order pending is kept as it is, never merged. The pushes a read may have
  beaten (`createDossier`, `importDossier`, `addNoteToDossier`) replace an entry with the same id
  instead of adding it twice. No websockets.
- **Decisions** (`type: 'sentenza'`): the item stores the identity, the attributes the item
  schema accepts and a label, never the text. They are added from the decision's reading surface
  («Aggiungi al dossier», `AddToDossierPopover` with `sentenza`) and read in «Fonti» on the dossier's table
  (`PracticeDecisionsSection`), with the decision's own reader, never another, so the text is the reader's (gotcha 23). A
  norm a decision cites goes on that table, revealed or beside the window it came from, never into the dossier
  (`useTableCitedNorms`, through the surface's `citedNorms`): `citedArticleOf` (`dossier/citedNorm.ts`) says whether the
  dossier holds it — a code of `CODE_NAMES` by its name, any other act by its type, then by number and year only where
  both sides give one; the article in any spelling, outside annexes; the text in force first. `DossierDecisionReader`, a
  decision opened in place, is the study courses' (`studia/corsi/CitationPanel`). The stored `etichetta` is a copy (source convention, D9):
  `decisionCitationOf` recomputes the citation from the identity and the attributes, every write
  sends it (`itemContentFor`, `serverItemFor`), the server recomputes it again on every write
  (`withDecisionLabel`), and every screen shows the recomputed one, never the copy.
  `parseSentenzaContent` (dossierUtils) mirrors `apps/server/src/schemas/decisionItem.ts`:
  change both together. Every switch over item types ends in `assertNever`, so a new type cannot
  fall silently into "note".
- **jsPDF is loaded on the first export** (`utils/loadJsPdf.ts`, a dynamic `import()` kept for the next
  export and retried after a failed load — a chunk a deploy removed keeps failing until the page is
  reloaded, as a lazy route does): with pako and fast-png it is ~120 KB compressed that every page,
  sign-in included, would otherwise download. Its users — `writeDossierPdf`, `writeDecisionPdf`,
  `AdvancedExportModal` — are async and name jsPDF with `import type` only; `loadJsPdf.guard.test.ts`
  refuses, in any source file, a value import or re-export of it or of what it brings. A button that
  writes a PDF shows the wait (spinner, disabled, `aria-busy`) with its own label, no new text; a load
  that fails says what a failed write already said («Download non riuscito: riprova.», which «Esporta
  articolo» borrows; the dossier's toast). «Esporta articolo» cannot be closed or changed while its PDF
  waits, as `DossierPdfDialog`; a host that closes or unmounts it meanwhile (StudyMode's Esc leaves the
  whole mode), or a reader who leaves a decision, cancels the download. `pdfIdentity.test.tsx` holds the bytes of a dossier, a
  decision and an article PDF (date, time zone and `Math.random` fixed), so a change in how jsPDF is
  reached cannot change the file.
- **The PDF** (`dossierPdf.ts`) is grouped the same way and prints each
  article's text as the reader shows it, fetched through `articleFetchCache` —
  never a stored `article_text`, which items added through MCP or «Importa da
  norma» do not have (spec `docs/superpowers/specs/2026-10-13-dossier-pdf-decisions-design.md`).
  «Esporta → PDF» opens `DossierPdfDialog` (in the page under the header since LC125, L-73: an `Expand`), which only asks: «Cosa
  stampare» («Testo completo», the default, or «Solo le parti evidenziate e annotate») and, when the
  dossier holds decisions, «Sentenze» (a checkbox per decision, labelled `decisionCitationOf`, all ticked,
  «Tutte»/«Nessuna»); `DossierDetailView.handleExportPdf({ excerpts, decisionIds })` loads and writes, the
  dialog shows «Preparo il PDF… n di m» (`role="status"`, one count for texts and decisions), cannot be
  closed meanwhile and closes when the file is saved. The chosen decisions are a «Giurisprudenza» section after
  the acts, in the dossier's order: `loadDossierDecisions` reads each through `fetchDecisionCached` (three at a
  time), `decisionPdfModel` lays it out with the reader's highlights and notes exactly as its own PDF
  does and `drawDecisionHead`/`drawDecisionBlocks`/`drawDecisionTail` (`decisionPdf.ts`, the pieces of
  `writeDecisionPdf`) draw it into the dossier's writer; one that cannot be read says
  «Testo non disponibile al momento» and counts in the toast. The full text of an article carries its highlights and notes
  too (`markedArticle`, `drawMarkedText`): painted passages, «Nota su «…»: …» after the text, «Non ritrovate nel testo
  attuale» for those whose words are gone (`PdfAside`: also the marks of a past, blocked or unread text and of an unread
  decision, listed and never dropped), and under its heading the reader's status line («In vigore dal …»); the dialog
  says so before the download. «Solo le parti» (`pdfExcerpts.ts`, pure)
  prints per article and decision the passages the reader marked: `resolveAnchors` over the projection the
  anchors were made on (`article_text` without `\n`; `decisionProjection`), anchors that overlap or touch
  merged, each passage followed by the notes anchored in it («Nota: …»), «[…]» where text is left out,
  «Nessuna parte evidenziata o annotata» for a text with none. The passage is cut from the stored text
  (`articleTextBetween`, `decisionTextBetween`): no character changes, the `\n` inside an article's passage stays
  and a decision's paragraphs and lines are joined as `decisionPdfModel` joins them (root rule 23). A past text
  takes no marks (gotcha 32); the notes about an article as a whole and a decision's free notes and lost
  anchors print as in the full text. `loadPdfMarks` (`dossierPdfMarks.ts`) reads the marks from the server with the
  store's wire prefix and mappers (`getByNormaKeyPrefix`), not through the store's `load…ForArticle`, which
  swallow a failure and return while a reader's own load is on its way, and keeps those under the readers' keys
  (`buildItemKey` + `uniqueArticleIdFromNorma`; `decisionKey` + no article). A text whose marks could not be
  read prints «Evidenziazioni e note non disponibili al momento» and counts in the toast, never «Nessuna parte
  evidenziata o annotata».
- **An article opened in place outside the table** (the cards' review and the study courses' `CitationPanel`) is
  `DossierItemReader.tsx`, on the dashboard's reading layer (markers, `SelectionPopup`, note composer and popover), with
  «Apri in Ricerca», «Copia citazione» and «Copia link Normattiva» (below, «The source's link») in its footer.
- **Fetching**: `utils/articleFetchCache.ts` — session-only cache, in-flight
  de-dup, max 3 concurrent fetches, errors not cached so "Riprova" really
  refetches.
- **Important star**: reading statuses (unread/reading/done) were removed. The
  star persists through a `_dossierMeta` envelope packed into the item's `content`
  JSON — no backend schema change — via `packItemContent`/`unpackItemContent` in
  `dossierUtils.ts`. `updateDossierItemStatus` writes only `'unread' | 'important'`
  and defers the PUT while an item is still in `pendingDossierItemIds` (its
  `addItem` POST hasn't returned a server id yet), replaying it once settled.
  Legacy status values still hydrate and simply render as unstarred.
