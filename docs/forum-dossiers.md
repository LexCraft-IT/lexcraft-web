# The Forum: published dossiers and suggestions

- `features/bulletin/` — the Forum. Its area «Dossier pubblici»: «I dossier di studio pubblicati dalla comunità» (spec
  `docs/superpowers/specs/2026-10-13-environments-into-forum-design.md`; it absorbed «Ambienti»). Folder and
  component names stay `bulletin` and `SharedEnvironment*` because they match the backend model; the route is
  `/forum`, the page's `h1` «Dossier pubblici», and what leaves it says so («Ritira dai dossier pubblici», toast
  «Dossier ritirato»; in the dossier's header «Copia pubblicata ritirata»), never «dal Forum»: the Forum is the section, which also holds «Community»
  (`ForumCommunityPage`, LC10): the feed of every discussion on a norm or a decision (`articleDiscussionService.feed`,
  `GET /article-discussions/feed`, by last activity, 20 a page with «Altre discussioni»), each row its title, «Scritta da
  … · N risposte · N voti», its subject as a pill, what it hangs on (`CommunityTarget`: a decision a link to its address,
  an article a button that opens it in the reader from its URN, as a card's anchor does; with no URN that names an
  article, the name alone) and the dark pill «Risposta accettata» when it has one; «Materia» filters on the server
  (`materia`); loading, empty («Nessuna discussione ancora.», or «… in questa materia.») and a failed read with «Riprova»
  each have their own state. A discussion opens at `/forum/community/:threadId` (`CommunityThreadView`, read with `get`):
  beside the list from `lg` (two panes, the row `aria-current="page"`), the whole page below it with «Torna alle
  discussioni», its heading focused once it is drawn; the replies in the server's order, the accepted one first under
  «Risposta accettata», each reply's comments one level under it; voting, replying, commenting and «Segnala» use the
  controls the panel under an article draws (`search/discussionControls.tsx`: `VoteButton`, `ReplyForm`,
  `ReportButton`: 44 px to touch below `md`, the panel's size from it; the vote named «Vota la risposta di …, N voti»;
  «Segnala» asks first in the page under its row, the reason from the server's closed list (`bulletin/reportReasons.ts`)
  and a few words if wanted; a report refused keeps the question and its words); the panel's «Nuova glossa» asks the subject, optional
  («Materia (facoltativa)», sent as `materia` only when chosen), which the feed filters by, and counts replies as the
  Forum does (not the comments under them); the discussion's author alone sees «Accetta» on another's reply (`accept`, «Ritira l’accettazione» on
  the accepted one), and the discussion is read again after each change, its feed row following it. The author of a
  discussion, a reply or a comment (`isOwner`) sees «Modifica» and «Elimina» on it, never «Segnala» nor a vote (LC114):
  «Modifica» edits in the item's place (the discussion's title and text, a reply's or comment's text; the text focused;
  `PATCH /article-discussions/:id`, `PATCH /article-discussion-comments/:id`; a refusal says the server's words),
  «Elimina» asks in `ui/wireConfirm/WireConfirm` and then `DELETE`s: `deleted` on a discussion goes back to the list
  with its row gone (`onDeleted`), `emptied` (others answered) reads it again, its place «cancellata dall'autore».
  «Commenta» opens a box that takes the focus (`ReplyForm`'s `focusOnOpen`, on a phone too: the keyboard was asked
  for); the box at the foot never takes it. «Invia risposta» is `IconButton` md, 36 px from md. The discussion and the
  list trade places through `layout/ViewSlide` (`view` «list» or «thread»). Never «validata»:
  that word waits for an expert's validation. `BulletinBoardPage.tsx` is a shell over three dumb views, the tabs «Esplora · I miei pubblicati ·
  Suggerimenti» (`ForumTabs`, drawn by `ui/SegmentedTabs`: short labels «Esplora · Miei · Suggeriti» sharing the row in
  equal parts below `sm`, whole from it — at 320 px the last was cut, S7a; the views, `ForumExploreView`,
  `ForumMyEnvironmentsView`, `ForumSuggestionsView`, in its `SegmentedTabPanel`, their order in `forumSections.ts`); the titles of «Dossier pubblici» and «Community» come from `features/sections/pageNames.ts`; Explore's filters are
  one row while the search keeps 14rem beside the rest (else the rest wraps under it) and, on a phone, the search
  across with the order, then the category («Tutte») and the 44 px refresh under it, M1. Since LC114 (omologazione 9 of 14) the order is a choice in a row, as «Ordina» in
  Pratiche (`ui/SegmentedTabs size="sm"`, no panel: a `radiogroup` named «Ordina i dossier pubblici», «Recenti ·
  Popolari · Aggiunti»), the category the common `ui/Select` («Filtra per categoria»), the search `ui/Input`; the menus
  made by hand over the content and their veil are gone. The tabs and «Ricevuti · Inviati» are `SegmentedTabs
  size="sm"` with 44 px tabs on a phone. Every button of the folder is `Button` or `IconButton`; 4 px for what is
  pressed or typed in, 8 for what holds things; no duration by hand. `bulletin/forum.guard.test.ts` refuses a bare
  `<button>`, `<select>` or `<input>` without `bare-button: <reason>` on the line above, the old local looks
  (`FILTER_BUTTON`, `INPUT`, `ACTION`, `LINK`), a 6, 10 or 16 px radius, a written duration and a new window over the
  content but the confirmations (L-74: the archive's «Elimina», «Ripristina versione», a published copy's and a
  discussion's «Elimina», a suggestion's two «Revocare…?»); since LC140 no other window is left in the Forum. While
  Explore's read travels the count's line is kept, empty, and the cards held are as tall as a card that came (P1, CLS 0.12
  on a phone and 0.04 at 1920 → 0; the height of a full card, a title on two lines, a description and labels: a short
  card that comes leaves a smaller shift upwards). The search's hint is «Cerca un dossier…» (whole at 768 with the
  sidebar, where the search is 226 px), its name «Cerca nei dossier pubblici». «Pubblica un dossier»
  is `PublishDossierPicker` (the user's dossiers not yet in the Forum, then the dossier's own form,
  `PublishDossierForm`, in the same space; LC138, L-73: an `Expand` under the Forum's header, not closed while the
  server works; the Forum never publishes a workspace); «Modifica» on a published dossier
  (`EditSharedEnvironmentPanel`, in the page since LC114, L-73: an `Expand` at the top of «I miei pubblicati», the
  common fields, not closed while the save travels) edits its name, description, category and tags only — what it
  holds changes from the dossier. «Suggerisci contenuto» on another's card (`SuggestContentPanel`, LC114, L-73: it
  was a window with a veil) opens in the page too, an `Expand` at the top of Explore: the focus on the space, Esc,
  «Chiudi» or «Annulla» close it and the focus goes back to the card's menu; a space left open closes with its tab.
  Its rows' checkboxes (`EnvironmentContentViewer`) are `role="checkbox"` named «Seleziona «…»», a dossier's chevron
  «Apri/Chiudi «…»» with `aria-expanded`. After «Elimina» in a discussion that stays (emptied, or a reply or comment
  gone) the focus lands on the discussion's title. Since LC138 (L-73) the Forum's other windows open in the page as
  `ForumSpace`s (an `Expand` with its title and «Chiudi»; Esc and «Chiudi» wait while the server works): «Segnala»
  (`ReportModal`) and «Aggiungi ai miei dossier» at the top of the card's tab, «Versioni» (`VersionHistoryModal`) above
  «I miei pubblicati»' cards (its rows parted by a line), an old link's import under the header (drawn open, it takes
  no focus; Esc closes it with the focus anywhere but inside another space). «Pubblica un dossier» stays open while it
  publishes, another space opened or not, and closes once the server answers. Since LC140 the suggestions too
  (`ForumSpace`s at the top of Suggerimenti, one at a time with the others, the Ricevuti/Inviati switch closing them):
  a received one's review (`SuggestionReviewDialog`; «Rifiuta» opens its note under the item, an alias whose trigger the
  user has, a 409 on «Prendi», opens `AliasConflictDialog`'s choice under the item, and its «Annulla», «Salta» and Esc
  give the focus back to «Prendi» by hand, disabled as it opened) and a sent one's editing (`EditSuggestionDialog`;
  «Aggiungi item» opens `AddItemsDialog`'s form under the command; «Revoca» keeps its confirmation, `focusBack` to the
  space). While an item travels the focus waits on the space, since the pressed button goes with the item's state; the
  list's placeholders show on the first read only, so its rows (and the focus back to them) stay. Content becomes the user's dossiers di studio through one form, `StudyImportDialog` (the
  dossiers listed, notes and highlights as switches, one server request, never an existing dossier changed;
  the toast is `studyImportSentence`): «Ai miei dossier» on a card (`AddToMyDossiersDialog`, `POST
  /shared-environments/:id/download`, then `forum_download` unless the item is the user's own), an environment
  of the archive (`ArchivedEnvironmentsSection` under «I miei pubblicati»: «Ambienti salvati (archivio)», «Recupera
  i dossier» through `POST /environments/:id/recover`, «Esporta JSON», «Elimina»; absent for a user with none; no
  environment is created any more) and an old share link (`SharedLinkImport`, reading `?import=`, through `POST
  /dossiers/import-study`, quick norms and aliases left out). Explore shows **the community's dossiers first** (S7a,
  the Forum's reason), under a visually hidden `h2` «Dalla comunità»: a grid of `SharedEnvironmentCard`s (`CARD_GRID`,
  «I miei pubblicati»' too: one column, two from `md`, three from `xl`, a row's cards one height, `h-full`), each an
  `article` with its title in EB Garamond 18 px, a plain line «● Civile · v1 · autore · 2 giorni fa» (the category's hue
  from its token `--category-*`, never a hand-written colour; one line where the card has room, wrapped between its parts
  on a narrow one, a long username cut, whole on hover), two tags then «+N», «Mi piace» a heart with its number
  (`aria-pressed`, named «Mi piace: N»; on a computer 36 px tall) and one action, «Aggiungi ai miei dossier», quiet (LC114: it was outlined)
  («Aggiungi» below `sm`, its name whole); a withdrawn card is a dashed edge on a quieter paper and
  the badge, never an opacity (it would trap the «⋯» menu in a stacking context, gotcha 22, and fade the text under AA).
  Beside the like, small, «aggiunto da 12» (nothing at 0); the views are the author's alone, beside it in «I miei
  pubblicati» (`showOwnerActions`), never on Explore; where a card is too narrow the action goes under them, whole. «I
  più aggiunti» is an `h2`, last on the page. The ready-made study packs («Pronti da LexCraft», `StudyPacksBand`, `data/exampleEnvironments.ts`) are gone since 4
  Dec 2026: Explore shows only the dossiers people published. One list of categories, `utils/forumCategories.ts`. `EnvironmentContentViewer` (the tree of a
  content's dossiers, quick norms, aliases, notes and highlights), `useLeftOutNotice` and `annotationLabels` serve
  the suggestions. The suggestion flow adds `SuggestionReviewDialog`, `EditSuggestionDialog`,
  `SuggestionItemCard` (all five itemTypes), `AliasConflictDialog`,
  `AddItemsDialog` and `AttributionChip` (see gotchas 20-21).
