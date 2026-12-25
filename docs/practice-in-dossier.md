# Pratiche on screen, and the dossier's «Lettura»

## «Pratiche»

**LC60, «Pratiche».** What a user reads says «pratica» / «Pratiche» for a dossier (the code keeps `dossier`;
`pratiche.guard.test.ts` refuses the word in literals and JSX text outside the Forum, which keeps «Dossier pubblici»). The
Ricerca is one reading bench of the session: no bar of practices, no «Salva
come dossier», «Nuova pratica», «Sposta in un'altra pratica», list of practices on the phone, «Apri tutto in Ricerca» or
«Apri anche in Ricerca»; its table is closed with «Chiudi il tavolo» and added to a pratica with «Aggiungi a una pratica…».
A reload is the same session: what is open is written to this tab's `sessionStorage` as the page goes and taken back once, by
the same person (`store/readingBench.ts`, 25 Dec 2026): references only, each text read again when it is on screen
(`useRowText`); closing the tab or signing out ends it.
`partialize` saves no practice, except the Corpus practices a browser kept from before, while they wait for the riquadro
(`corpusPracticesPending`, set by the load that finds them; parked at a sign-out as before). `CorpusPracticesDialog`
(mounted by `Layout`, once `dossiersLoaded` says the dossiers were read) drops the empty ones and those holding exactly a
dossier's articles and decisions, offers the rest ticked, saves each through `savePracticeAsDossier` and closes it, and
then `endCorpusPractices`; a failed save takes nothing else away and the riquadro stays (a retry adds to the dossier a
first, partial try made). No key of its own: the riquadro shows while such practices are in the browser.

## The table bound to a dossier

A practice with a `dossierId` (LC51: a reading table bound to a dossier, built by `openDossierPractice`, its articles
without text until `setPracticeArticleText`, re-synced additively by `resyncDossierPractice`) is the session's: `partialize`
leaves it out (`corpusPractices`), `sanitizePractices` drops one found saved, it is never the active practice, and
`isBoundPractice` keeps it out of the bar, the moves, «Salva come dossier», the closings, «Annulla» and «Tutte le pratiche».
The reading containers (`PracticeTable`, `ReadingRow`, `PracticePhoneView`, `ReadingFullScreen`) take an optional
`practiceId` (LC52 c2; `useHostedPractice`, default the Corpus's active one), and the reader's search gestures go to
`ReadingHostContext` (`practice/readingHost.ts`; `SearchPanel` provides the store's `triggerSearch`, no host falls back
to it). A bound row read without text loads it once (`useRowText`). The phone's reader and a pending reveal never act
across the line between a bound table and the Corpus (`readerGivesWay`, `revealWaits`).
The dossier's «Lettura» tab (LC54 c3, `dossier/DossierReadingView`, `?vista=lettura`, mounted only once chosen) builds
and re-syncs its table with `openDossierPractice` on every change of the page's dossier, and hosts the reading: a search
gesture fetches its article as Ricerca does and puts it on the bound table, revealed or beside its window, never in the
dossier (a failure leaves the row with its error); a norm of the same act and the PDF go through `practice/hostGestures.ts`,
which `SearchPanel` shares. A bound table draws no practice header, «Salva come dossier», practice actions, «Sposta in
un'altra pratica», tours or room for the bar (`isBoundPractice` inside the containers); its act takes a URN from the
dossier item or from its first loaded text; a bound row without text says «Carico il testo…», after a failure «Non
riesco a leggere il testo.» with «Riprova» (`RowTextStatus`, `retryRowText`); a decision read there is not recorded in
the Cronologia (`DecisionEntryView`).
In the «Lettura» (LC55 c4) the host carries the dossier (`ReadingHost.dossier`, `useHostDossier`) and every row, index
entry and decision says whether it is in it, read from the store's dossier and never stored on the table
(`practice/inDossier.ts`: an article by `dossierArticleKey`, a decision by `decisionKey`): nothing for what is, the word
«Non nel dossier» for what is not. A row's «⋯» names its commands: «Togli dal dossier» (`removeItemsWithUndo`, the trash
with «Annulla»; the row stays, marked) on a dossier row, «Aggiungi al dossier» (`addToDossier` with the row's own
`norma_data`, as the reader's popover) and «Togli dal tavolo» on one that is not; on a computer «Aggiungi al dossier»
also stands beside the mark. The act's «Rimuovi l'atto» becomes «Togli dal dossier» when it holds dossier articles;
dragging an act of the dossier writes that one move on the dossier's own order (`writeActOrder`, `setDossierItemOrder`
as «Fonti»; an act only on the table writes nothing, and a reorder made in «Fonti» meanwhile is kept). In «Lettura»
«Apri tutto in Ricerca» moves into the header's «⋯» as «Apri anche in Ricerca», and «Apri accanto» and the act's article
numbers are 14 px. The reader's dossier command
(an article's, a decision's) reads «Aggiungi a questo dossier» and adds there without the popover. The re-sync stays
additive: what leaves the dossier elsewhere stays on the table, marked. The Corpus, with no host dossier, keeps none of
this; there (LC59) every article and identified decision row (`PracticeRowShell`'s `corpusItem`) and every hit of case law
our reader opens (`CaseLawRow`'s `dossierItem`: the Cassazione's hits, the Union's judgments; wherever drawn, a dossier's
«Lettura» included, where it too opens the space) says «Aggiungi al dossier» and opens the reader's `AddToDossierPopover`, in the page under the row (LC125, L-73: an `Expand`, no popover or sheet), nothing saved before a dossier is chosen (`dossier/addFromResult.tsx`); a row
held says «Nel dossier «X»» or «In 2 dossier» by the popover's own rules (`dossierContainsArticle`, version included). On a
phone a table row has it in its «⋯» with «Togli dal tavolo» (the same space under the row); a hit of case law, which
has no «⋯», keeps the named button at every width. Massimario passages add nothing: a dossier holds no massima. The
index entries of the reading view are not marked: the window they open beside has the reader's command.
In the «Lettura» (LC58 c5) the dossier's own work is there too. A row of the dossier knows its entry (`RowDossier.itemId`;
a window and the phone's reader through `useDossierItemId`) and gives it to `ArticleTabContent` and `DecisionEntryView`
(`dossierItemId`): what an application proposed on it is drawn and acted on as in the dossier's readers (D7b,
`useEntryProposals`, glosses, «Sposta», the lost lists), never in the reader's copies or exports. Under an article's
text, «Note della pratica» lists the dossier's notes about any copy of it (`DossierNoteList`, shared with «Fonti»'s row).
A row of the dossier's «⋯» has «Segna come importante» / «Rimuovi da importanti» (`updateDossierItemStatus`) and a starred
row shows the star and says «importante» in its name; the simple reading, with no row «⋯», has the star over the text
with its name («Segna come importante», pressed «Importante»). A decision's cited norms go through `useTableCitedNorms` (D7d):
the preview knows the dossier's («Apri tra le norme», else «Apri in Fonti»), a click puts the norm on the table,
revealed or beside its window. «Aggiungi al dossier» from a row says «Aggiunto al dossier» («Aggiunta» for a
decision); the dossier is read again on opening the tab and on every return of the window, without the page's 15 s
window; the decision reader's «Aggiungi a questo dossier» is 14 px; the act's «⋯» draws no separator over its first
command.
