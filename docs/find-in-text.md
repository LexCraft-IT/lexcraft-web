# Find in the text

**Find in the text** («Cerca nel testo», spec §13): one floating `FindWindow` (`features/search/`,
mounted once in `Layout`, portalled, z-index `findWindow`) toggled by Cmd/Ctrl+F (`Layout.tsx`, `toggleFindWindow`: opens it with the
field focused, and closes it when it is open, as Cmd/Ctrl+K does the palette — the owners, 12 Dec 2026; the window knows whether it is open, and
focus goes back to where it was opened from; `openFindWindow`, the magnifiers' call, still focuses and selects the query of an open one), by «Cerca nel testo» in the «⋯» of `ReadingToolbar`
(desktop and phone rows; R3: the window gives the focus back to that «⋯») and by the magnifier
(`FindInTextButton`) of `DecisionReadingToolbar`. Cmd/Ctrl+F is intercepted on `/`
only, where the workspace is drawn; on every other route it is the browser's, and leaving `/` closes the
window. It is also the browser's while an overlay covers the workspace (`isWorkspaceCovered`): an element
with `aria-modal="true"`, or one marked `data-find-overlay` — Study Mode, `CommandPalette`, `CompareView`
(`PDFViewer` opens in the page since LC124, so it no longer covers it). A new full-screen overlay that is not a modal dialog in ARIA terms takes the mark on its
root, rendered only while open; do not add `aria-modal` for this alone (Study Mode lost it: its note
popovers are portalled outside it, and VoiceOver hides what lies outside a modal dialog). The hand-rolled
`z-50`/`z-[100]` modals sit under the window, which stays over them, visible and usable.
`utils/findWindowControl.ts` (`openFindWindow`, `closeFindWindow`, `subscribeFindWindow`,
`isWorkspaceCovered`) is its control; `useFindWindowScopedTo` gives the magnifier its pressed state
(pressed: open on this practice and this text; the state is read at `pointerdown`, before a practice
switch changes the active one). The scopes are «Questa pratica» (the active
practice, on both breakpoints: every article of every act, its row open or closed, then its decisions
newest first) and «Tutte le pratiche» (the bar's order, each place named with its practice); a row's
root registers under its practice's id with the same keys, and so does a light window's (the
surface's `findHostId` prop, which also names the practice for the magnifier's pressed state and
request; the window's own id stays the way back's and the focus's); `setFindWindowDefaultPlace` lets a
layout give the window its opening place (`ReadingRow`, in every case: right-aligned in the table's
column in the overview, or the first window's body in the reading view — beside the index, narrower than the find
window, or the rail —, under the stack pinned at its top — the practice header,
the first act's heading, an open row's toolbar, each marked `data-pinned-head` — and every window's
header, so never over a control; a dragged place wins; a tool held over the table carries
`data-floating-tool`, which the rail's overlay does not read as a click away); a decision never read counts nothing (it
is not in the session's cache); reaching an undrawn match opens its row with its practice made active
(`revealPracticeRow`, `revealPracticeDecision`; on a phone the reveal's own update takes the full-screen reader off, so the row is on screen — a match in the reader's own subject is drawn and needs nothing), and the window recomputes on a practice switched, a
row opened or closed, a subject added or removed. `CompareView` then lists the practices' articles. Under «Tutte le pratiche» the place of the match is one label: the target's own (a decision entry's, which carries the section, or an article's `shortNorm`), with its practice. The window is dragged by its handle (pointer or arrow keys), its
place kept in sessionStorage and clamped; on a phone it is a full-width top bar, not draggable (gotcha
26: use `useIsDesktop`). Esc closes it and returns focus. Text roots register through
`useRegisterFindRoot`; `useFindWindow` finds across `utils/findTargets.ts` targets (a displayed root is
searched in its DOM, any other in its stored projection and only counted), moves the reader only on
next or previous, and shows an undrawn match through `revealPracticeRow` / `revealPracticeDecision` (the practice made
active, the row opened). A target whose root does not
appear within 3 s is given up for that query and leaves the counter. The article searches `ArticleBody`'s text root only (`textRootRef`), not «Giurisprudenza»; the root holds only the text (the empty-text placeholder is drawn beside it), which the find and `SelectionPopup` both rely on;
a decision only when it has text (`hasDecisionText`). The search reads the text nodes, joined by one virtual space at every block boundary, `<br>` and skipped hidden subtree, and paints with
the CSS Custom Highlight API (`::highlight(vlx-find)`, `::highlight(vlx-find-current)`); it adds,
moves and changes nothing in the DOM (gotcha 23), and where the API is missing it only fails to
draw. The article renderer emits nothing for a search (no `search` mark kind, no amber `<mark>`).
Matching ignores case, accents and marks, folded 1:1 per UTF-16 unit so offsets are the
original's; a query needs two letters or digits (punctuation does not count: «n.» is not searched); past 1000 matches the rest are not drawn.
A dot or comma of an abbreviation is optional («cpa» finds «c.p.a.», «art 13» finds «art. 13»; «art.» never finds «articolo»), and a
number is never cut out of a longer one («8980/2018» is not in «18980/2018»). A query that reads as a
citation (`readQueryCitation`, spec §13.2) also finds the other forms of it: per target, the literal
matches and `findCitationSpans` are one list (`matchesWithCitation`), ordered by start, overlapping matches joined into their union, on a drawn text
over the same separator map and on a stored text over its projection (`utils/citationSearch.ts`).
The literal matches of a citation query obey the spans' bounds: never right after a letter, digit
or dot, never before a letter when the query ends with a dot («art. 1 c.p.» is not in «c.p.c.»).
`useFindWindow` keeps one `CitationText` per target in scope (folded and parsed for citations once
per text, replaced when the text changes, dropped when the target leaves the scope). Act types come from `sources/actTypes.ts` plus the
palette's spellings (`NUMBERED_ACT_SPELLINGS`); a type is never found inside another's name («legge»
in «decreto-legge» or «decreto- legge»), a decision's number never inside an act's citation (any
type of the table, or «decreto», «direttiva», «regolamento», or an administrative act, in every form of the number and
year: «circolare», «nota», «provvedimento», «delibera», «determina», «risoluzione», «parere»…; regional laws and
Union acts too, never «ordinanza» or «sentenza», which are decisions; an administrative court (`ADMIN_COURT_HEAD_SOURCE`)
named in the act's words is a decision's head, except right after «del»/«della»/«dello»/«dell'», where it is the act's issuer: «il parere del C.d.S. n. 5/2018» is an act; any other court there stays a head: «il decreto del Tribunale di Milano n. 5/2018» is a decision), and
an article links to its act only across the gap §13.2 whitelists (commas, «comma N», «commi 2 e 3», «primo comma» and the
other ordinals, «e ss.», «lett.», «n.», «del»…). A decision cited date first («Cass., sez. III, 12 aprile 2018, n. 8980») is found by
its date and number when the date's year is the query's and a court or a decision's marker stands within 60
characters before the date (`followsDecisionMarker`: no act's name, semicolon or end of a sentence between; a full stop ends a sentence
after a word of five letters or more, a digit, a bracket or a quote, a short abbreviation never does), never
as an act's («legge 12 aprile 2018, n. 8980»); without a marker nothing is found, because date first is also how
ministerial decrees, regional laws and administrative acts are cited. A code's article
is found across the same words (`blankCodeLinks`: «art. 2043 del c.c.», «art. 2043, primo comma, c.c.», «art. 2043 e ss. c.c.»
are blanked to spaces at the same offsets and `extractCitations` reads the text again; it is the one reader of codes, and it
still does not make «del c.c.» a link). Its tests use synthetic texts (no run of 30
characters shared with the real ones); the real ones live in
the git-ignored `utils/__fixtures__/private/` (personal data: never copy them into a committed
file) and `citationSearch.local.test.ts` is skipped where the folder is absent.
Browser floor: the Highlight API (Chrome/Edge 105, Safari 17.2, Firefox 140). `articleRender.test.ts` and
`decisionRender.test.ts` check the projection with a search open (`utils/__fixtures__/openFind.ts`).
The «?» dialog lists Cmd/Ctrl+F as «Cerca nel testo».
