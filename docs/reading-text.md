# The article's text: structure, offsets, parts, versions

## Structure

**The text is structured, never rewritten** (round A, spec
`docs/superpowers/specs/2026-09-25-lettura-testo-design.md`).
`parseArticleStructure` (`utils/articleStructure.ts`) reads heading, rubric,
commi, items with their printed enumerator and level, Normattiva's
`((modifications))` and repeal notices, `(119)` references and the
AGGIORNAMENTO notes, as raw ranges that partition `article_text`;
`renderArticleHtml` (`utils/articleRender.ts`, behind `useArticleMarkers`)
emits one `div.vlx-b.vlx-{kind}` per block, cutting the text at every block and
mark edge and nesting marks with a stack, so the HTML is always well-formed and
escaped. Styles are the `.vlx-*` rules in `index.css` (READING SURFACE): the
source's measure (`--container-reading`, 35rem of text, R1, with «Larghezza del testo: Contenuta»; the whole box with «Piena», the default: `frame.md`), centred in a wider row, commi
divided by space, hanging numbers and items — a list starts at its comma's edge (under a numbered comma, where its
words begin; on a phone the enumerators share the numbers' column) —, the rubrica as the page's title (34 px where the
frame holds the measure, 27 px in a narrower column), a note's call «(119)» in the apex, Normattiva's `((…))` under a
dotted rule in the yellow highlighter's ink, and the update notes as footnotes (a short rule, the notes small, each
«AGGIORNAMENTO (119)» collapsed to its call drawn from `data-note-head`, the source's line of dashes not drawn:
collapsed and hidden, never removed; «Cerca nel testo» passes over words collapsed to nothing as over hidden ones,
`collectSearchableText`). Study Mode's shades of these (`.vlx-art.vlx-art--study …`) stand before the rules they
answer and outweigh them by their two classes; the dark theme's own answers are `:where(.dark)`. The contract is
gotcha 23: the rendered text nodes spell `article_text` minus `\n` — any new
label goes in CSS (`content: attr(...)`), never in a text node.
`articleRender.test.ts` enforces it on 27 real texts
(`utils/__fixtures__/articleTexts.ts`). The practice's rows and windows, the dossier reader and Study Mode all
render this way; Study Mode hides the heading and rubric blocks
(`vlx-hide-header`) instead of cutting them, so its offsets are
document-relative like everywhere else. No surface renders flat (`structure: null`) since the
Brocardi sections went (D-078); the mode stays under its tests.

## An article in parts

**An article in parts** (G-387 (a), spec `2026-10-29-normattiva-article-parts-design.md` in the core): Normattiva splits
a very long article («art. 1 (commi 701-800)», l. 296/2006), and each part is an entry of its own, the article plus
`NormaVisitata.parte`. The first part has no `parte`: its keys, its request and its text are the article's, so nothing
saved before moves (root rule 23). `utils/articleParts.ts` is the one place that reads a part (`partOf`: any other shape
is no part) and writes its id (`1~c701-800`) and its label; `buildItemKey` adds `c701-800`, as the server's copy
does. Whatever copies a norm field by field must copy `parte` too, or a part is saved or asked for as the first.
`articlePartsAnchors.test.ts` checks on real texts that a mark lands on its own part only.
**Moving between them**: with the switch `article_parts` on (`store/articlePartsSwitch.ts`, read with the assistant's in
`loadAssistantFeatures`) the index lists every part in its place (`buildActTree(…, parts)`; a comma typed in the filter
finds its part) and the arrows walk them (`withParts`); off, the article is listed once, as before. `ArticlePartNotice`
stands over the text of any article served in parts, switch on or off («Testo parziale: commi 1-100 di 1364…»), never in
it; its menu «Vai ai commi» is there with the switch on and a host that can open another part (a practice's reading,
not a dossier entry's reader).

**A text that lacks words** (`testo_mancante: "testo"`: the source's page prints more than the core could read) is said by
`IncompleteTextNotice` over it, with the link to Normattiva, in every reader: the article's page, Study Mode, a dossier's
entry, Learn's. A rubrica missing alone is not said.

**A long wait** for an article known to be in parts is said after three seconds, until its text is there (`utils/longArticleWait`,
at the four places that read an article: the search, the act's arrows and index, a dossier's row and its table).

**A search with several parts open** counts them as one article (`countArticles`) and «Aggiungi a una pratica…» takes the
part being read — those in a window, else the one opened last (`articlesToKeep`) —, with every other article of the act.

**A comma in the search**: «art. 1, comma 773, l. 296/2006» sends the comma with the article (`extractComma`,
`ParsedCitation.comma`, `SearchParams.comma`), and the API opens the part that holds it; with `article_parts` off it is
not sent (`citationSearchParams`). Two articles or two commi name none.

## Selection and offsets

**The selection** (LC4, `index.css`): one translucent stone for every paper, `rgb(138 132 120 / 0.3)`, the text's
colour left alone, so a highlight under it keeps its hue. One rule, no `.dark` or Study Mode variant: Study Mode's papers
hold islands of the app's theme (the note cards, the «Nuova nota» field), so no ancestor can say which paper a selection
is on. `theme.test.ts` composites it over every paper, the note cards and the eight highlighters (text 4.5:1, tint
1.3:1 from its paper).

**Offsets are measured from the text alone.** `SelectionPopup` takes a
`textRootRef` (the element holding only the article text) and stores the anchor
from `getSelectionAnchor` (`utils/selectionOffset.ts`; the highlighter's through `getInkAnchor`, the same over the
range widened to whole words, `utils/inkSelection.ts`), which reads
`Range.toString()`: `Selection.toString()` is rendered text and writes a newline
per line or comma boundary, which made every cross-comma highlight unmatched.
A space open in the text (`BlockSpace`, `data-reader-slot`) is skipped by every one of them.
In the readers (`ArticleBody`, `inPage`) the selection's actions open under the paragraph the selection ends in, in
that `BlockSpace` («Testo selezionato», the actions in words, LC142, L-73), when the paragraph ends within about one
view of the words (`utils/selectionSpace.ts`, the fixed bars counted from the scroller's `scroll-padding`), brought into
view only as far as the words stay in it. Further down, or in a text drawn flat, they grow from the words as an island
under them (`IslandSurface`, L-74's «strictly necessary», Luca's option A); the page does not move; Esc and «Chiudi» clear the selection and give
the focus to the paragraph. Study Mode keeps the dark bar over the selection until its own PR (F2). One space at a time
in a text: a block's annotations and the selection's actions close each other.
The renderer also accepts, at the same offset, a stored text that differs only
in whitespace, so those older highlights show again.

## Normattiva's update notes

**Normattiva's update notes** are interactive and out of the way:
`useArticleTextInteractions` delegates click and Enter/Space on the body — a
`(119)` chip opens `UpdateNotePopover`, the "Note di aggiornamento (N)" toggle
folds the tail through the `vlx-updates-open` class on the text container
(the HTML never changes when it opens). A reference whose note is not in the
text is plain text; only `((49))` is dimmed.

## A past text, and an article that will change

**A past text is a reading** (round "Testo alla data", spec
`docs/superpowers/specs/2026-10-01-testo-alla-data-design.md`). The server
states, next to `article_text`, the window the source's own page gives
(`ArticleData.validity`: `state`, `valid_from`, `valid_to`, …).
`utils/versionDisplay.ts` is the one table that turns it into what is shown —
the status chip (`VersionStatusChip`: "In vigore dal …", "Testo storico · dal …
al …"), the `VersionBanner`, and what is switched off — and it is tested without
a DOM. `versionInfo.isHistorical` is what was ASKED for (a date, or the original
text), never what came back. On a past text the practice's row, the dossier reader and
Study Mode take no notes, highlights, discussions or quick-norm (the selection
popup offers only "Copia"), and the update notes open;
an article that did not exist yet draws no text, only the way forward. The
"Testo alla data" space (`TextAtDateDialog`, in the page under the toolbar since LC139, L-73) replaces the old
"Cerca versione" modal; the result opens as a row of its own in the act, labelled with the day asked for (the text in
force stays another row: `practiceArticleKey` carries the version).
`utils/citation.ts` writes how a lawyer cites it, in the owner's style ("art. 1284
c.c., nel testo in vigore al 29 dicembre 2007"; "art. 2, l. 7 agosto 1990, n. 241,
nel testo in vigore al …"; the golden file is `utils/__fixtures__/citationGolden.ts`),
and a copy of a past text starts with it. A version that does not contain the day
asked for (`request_in_window` false) is shown with a warning and is not cited,
copied, exported or saved (`copyBlockedReason` says why); the update notes of a
past text are open by default and can be closed (the `updatesOpenByDefault` option
of `useArticleTextInteractions`).
**An article that will change says so** (V1, G-355): Normattiva, asked with no date, may answer with a later text
already published (art. 3 d.P.R. 131/1986, read on 21 October 2026, repealed from 1 January 2027); the server serves today's text instead, its
`valid_to` the day before, and adds `ArticleData.upcoming` (`change`: `abrogated` or `amended`, `valid_from`).
`describeVersion(validity, request, upcoming)` then gives the banner `upcoming` («Dal 1° gennaio 2027 questo articolo
è abrogato.» / «… cambia.», «Qui leggi il testo in vigore oggi, dal …» with today's window when the source gave it;
the date through `withPreposition` and
`formatDateForCitation`, `CalendarClock`, the sky tone of `current_in_window`, `role="status"`) and the chip says what the
banner says, the day in full as the banner writes it — «Abrogato dal 1° gennaio 2027», «Cambia dall'8 agosto 2027» —
in the same tone, today's window in its title — only on the text in force asked with no date, and
with nothing else switched off: today's text is cited, copied and annotated as before. `upcoming` without
`validity` (today's page unread, the article read at today) still says it, its chip with no window in the title. A
practice keeps its articles in the browser and never reads them again: past the day (`todayInRome`, the fourth
argument, which the tests give), the same answer says «… è abrogato.» / «… è cambiato.», «Qui leggi il testo in vigore
fino al 31 dicembre 2026: non è più il testo attuale.», the chip «Abrogato dal …» / «Cambiato dal …», and a copy cites
it with its window («nel testo in vigore dal … al 31 dicembre 2026», `VersionDisplay.citeAs`, which every caller of
`formatNormCitation` reads first), never as the text in force. Only `abrogated` and `amended` are read, with an ISO
day: any other `change` (G-357 adds more) or none says nothing, and neither does a text the source puts in force
after today — it is never «in vigore oggi». Every surface that draws the
banner passes `upcoming` (the reader, the dossier reader, Gymnasium's article, the comparison, where it stands above
its column and the article is still compared). It only informs: «Vedi il testo dal …» waits for the server to serve
the later text (G-357).
