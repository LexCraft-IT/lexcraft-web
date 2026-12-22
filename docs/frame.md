# The page frame, the measures and the bars over the page

## The frame

`components/layout/` — `Layout`, `Sidebar`, `PageFrame`, `frame.ts`. **The frame** (U1, L-46 and L-47, 5 Nov 2026:
one frame, one reading measure, the room left over to columns): `Layout`'s content area is the window less its
margins (`PAGE_FRAME`: 16 px, 32 from `md`, 48 from 1536 px, padding outside the frame, `box-content`), at most
1056 px since LC21 (`max-w-frame`) and 2400 px in full screen (`max-w-frame-full`), the theme's `--container-frame*` tokens; the
padding above and below stays 16/32 px on the search page (`h-app-row` is measured against it), 40 over and 96 under from `lg` elsewhere (LC21).

## The full screen

**The full screen** (`settings.focusMode`,
the button at the top right and ⌘⇧F, Ctrl+Shift+F outside a Mac — not ⌘Space, which opens Spotlight; without Shift,
F is the find window's) widens, never narrows: it takes the sidebar and the search page's field away
(⌘K stays) and gives their room to the frame; the narrow column for reading lives in Study Mode alone. The button is
a toggle named «Tutto schermo» in both states, `aria-pressed`, `aria-keyshortcuts`, its `title` «Tutto schermo
(⌘⇧F)» / «Esci dal tutto schermo (⌘⇧F)» («Ctrl+⇧F» outside a Mac); its hover scale is still under
reduced motion.

## Widths and the reading measure

**«Larghezza del testo»** (Guglielmo, 22 December 2026: «continua a non sfruttare tutta la lunghezza»;
`settings.textWidth`, Impostazioni `#lettura`, where the reading bar's gear arrives; kept on this device). **«Piena»,
the default**: from `md` a source's text has no measure and takes the whole box it is in, less that box's padding —
an article, a decision, an EU act, a measure, the recitals, the Massimario —; with «A margine» open the margin keeps
its least width (17rem, a decision's 17.5) and the text takes all the rest. **«Contenuta»** is the measures described
below, to the pixel. It is one switch: `startTextWidth` (`utils/textWidth.ts`, from `main.tsx`: every route, `/norme` too) writes `data-text-width` on the root and `index.css` sets the two
tokens, `--container-reading` and `--container-reading-wide`, to 300rem («no cap», wider than any frame) unless it
says `contained`; every rule of a reader reads the tokens and none knows which is on. What follows from a text as
wide as its box: a `source` or `review` page (the Massimario's) gets the full frame (`SOURCE_PAGE_FRAME`); a block's
sign stays at the block's end, never outside the text (it would leave the box); `AnnotationMargin` draws no column of
cards where the reader has «A margine», open or closed (`column={false}`), or closing the margin would bring one back;
the row's shared panel keeps its third (`bancoPanelWidth`, `fullText`). Study Mode keeps its own narrow column
(`data-study-text`), and a phone has one width. The text's characters and offsets do not change (rule 23).

**A page declares its width once** (`PageWidth`): `reading` (`PageFrame`'s `width="reading"`: the
body at the reading measure, the title at the frame's edge — «Collega la tua IA»), `review` (the same for «Rassegne», the whole frame with «Piena»), `work` (the frame,
the default) or `full` (the full screen's frame in the normal view too: the search page, and after U4 the agenda).
The page writes it as `data-page-width` on its root (`PageFrame` from `width`, `SearchPage` by hand) and `Layout`'s
frame widens through `:has()` (`FULL_PAGE_FRAME`): no route list. No page writes a cap of its own inside the frame
(`PageFrame.test.tsx` refuses `max-w-3xl` and up on the section pages; `frame.test.ts` the search page's
`ReaderLayout`, deleted, and the practice's `max-w-4xl`). **The reading measure** is one value, `--container-measure`
(70ch: `max-w-measure`), on every long text — a review's
passage, a card, a lesson, a course's paragraphs, the document analysed; **a source's text** (an article, a decision:
`.vlx-art`) has its own, `--container-reading` (35rem, `max-w-reading`; R1, G-808: 560 px of text, about 64
characters of EB Garamond at 20 px to a line where 70ch gave 75), of the content box, so the text keeps it whatever
padding its root carries. With «Contenuta», and nothing beside it, the text widens to `--container-reading-wide` (46rem,
`max-w-reading-wide`; T213: 736 px, 93 to 100 characters a line, measured; under the 51rem of the signs' `vlx-frame`
query): an article or a decision with «A margine» closed (`[data-reading-page][data-margin-closed]`, `scrivania.css`),
and the pages that say `width="source"` to `PageFrame` — a measure of an authority, the recitals —, whose commands,
header and text share that one column. With «A margine» open beside it the text takes the room up to the margin,
from 35rem to the wide measure (`[data-reading-page][data-margin-beside]`, the decision's `[data-spike-decreader]`),
and past it the margin takes the room left (G-841); a window beside («Apri accanto») has the wide measure and the row's
shared panel the room the windows leave (`[data-margin-panel]`, `bancoPanelWidth`):
`--container-reading` is registered as a `<length>` (`@property`, its initial value in px: a rem drops the rule), so
a formula in `cqi` is resolved on the column and inherited as a number, not again inside `.vlx-frame`'s container.
A phone sees no change. `max-w-prose` stays only on a short line
(the sentence under a title, a notice, an empty state); `frame.test.ts` refuses a measure in characters written by
hand (the sign-in page's display line aside). The columns that fill the room past two measures (about 1500 px) come
page by page (spec `2026-11-05-u1-frame-and-full-screen-design.md` §7): a list of cards on a wide frame becomes a grid
of cards of at least 20rem, `CARD_GRID_COLUMNS` (`frame.ts`, written once), never a carousel or a row 2000 px long (a
phone may keep a row that scrolls). The dossier list, «Le mie schede» and «Progressi»'
«Per materia» do, and the practice's overview (U2: a grid of act panels of at least 38.75rem, `OVERVIEW_GRID` in
`practice/besideLayout.ts`, see «The two views»); the community's cards (`CARD_GRID`) still set their columns by
breakpoint.

## `PageFrame`

**The page frame** (W2, 21 Oct 2026):
`PageFrame` is the frame of every section page — the layout's own frame with nothing narrower inside, the `h1` at the
column's left edge in one size
(`PAGE_TITLE`: EB Garamond, 28 px on a phone, 30 px from `md`) — the page's name, with its section's phrase over it,
small (`kicker`: «Learn», the name alone since 15 Nov 2026, `PAGE_KICKER`, Inter `text-sm` slate 600; L-37, the owner,
22 October 2026) —, the sentence under it (`line`, a short line:
`max-w-prose`), the main action on its right from `md` and under it on a phone (`action`), and no icon beside the title;
a header with an action pads its right side just enough to stay clear of `Layout`'s fixed full-screen button and
«Commenti» beside it (`FOCUS_BUTTON_CLEARANCE`, from `100vw`, `--sidebar-width` and the frame's own width, `100%` of the header's
containing block, so it holds at any frame width: the room less the frame's distance from the window's edge, the
room 11 rem since D-253 — the toggle's 60 px, 8 of gap, about 96 for «Commenti», 8 of air; it was 4.25 —, wherever `Layout` says the buttons float over
the page, `--focus-button-room`: from `lg`, from `md` in full screen, never over the search page's field; between
1024 and 1550 px the button covered «Svuota cronologia» and «Gestisci»; the practice's table, alone in its row, keeps
the same room, its header and the act's pinned heading under the button in full screen otherwise);
`section` marks a section's home for the switcher's focus (`data-section-title`, `tabIndex={-1}`, `FOCUS_RING`).
It draws the dossier list, «Dossier pubblici», Community, Gymnasium (every view but the lesson, through
`StudiaPage`), Opus's planner (`OpusPage`, its views the frame's width), «Analizza documento», «Collega la tua IA» (`reading`: its body at the reading measure, the
title does not move), «Rassegne» (`review`), the Cronologia, the MERL-T hub and, since S7b, the graph («Grafo», the window's height: its
canvas under the frame's header); «Cestino» and the MERL-T pages under a way back
(«Torna ai Dossier», «MERL-T») write their `h1` with `PAGE_TITLE`. A dossier's own page is in the frame since S7c
(`DossierDetailView`: its name the title, under «Torna ai Dossier»; see «Dossier»). Impostazioni (a dialog, not a page), the Scrivania, the lesson, the reader and the practice, the
login stay out; «Crediti», public and outside the layout, is in the frame since M1 (the column's width and padding;
since U1d its whole width, an index beside the sources; since U1 `PAGE_FRAME` at 1600 px). On a phone `actionBeside` keeps icon-only actions on the title's row (the dossier list's
«⋯» and «+»). `PageFrame.test.tsx` reads the section pages' files
and fails on a title of their own, an icon in an `h1` or a cap of their own (`max-w-3xl` and up). `Layout`'s content
area keeps the scrollbar's room (`scrollbar-gutter: stable`) on every page but the search page: a page that grew past
the window as it loaded drew its 8 px bar and moved the centred column 4 px sideways. Nothing floats at the page's foot
since D-253.

## The top bar and what floats

**From `lg` (LC21) nothing floats**: `TopBar` (`components/layout/TopBar.tsx`, 52 px, every page but the search page,
the lesson and the full screen) draws the path («Work › Dossier › Pratica …», the page's `h1` as its last step on a page deeper
than its list), the compact search (it opens the palette), «Novità in vX» (`ChangelogNotification inBar`) and
«Tutto schermo», in line; on the search page too, with «Work › Ricerca» in the app (LC48) and «Ricerca» alone on the web (T200), and the
search field itself, compact (`SearchField compact`), in the search button's place; the practice's columns then take
the 52 px bar off their height (`--search-bar-height: 3.25rem`). Below `lg` the search page keeps its own bar, the field. What follows holds below `lg` and in full screen. «Commenti» no longer floats there (LC92: the feedback form is «Dicci cosa ti serve», `ReportProblemSection`, `/impostazioni#segnala`, reached from the bug beside «Impostazioni» and the user menu), but the room it had is still kept, until it is measured again in a browser (`Layout.tsx`): left of «Tutto schermo», 8 px between, `right-[4.25rem]` at `top-4` from `lg` and in full
screen, `right-14` in the bar's right end between `md` and `lg`, whose `PhoneTopBar` and search field keep
`md:pr-[10.5rem]`, 8 px of air at 768 (LC4), the search field's own bar. A page sized to
the window takes the plain 2 rem foot off its height (`GraphExplorerPage`, `DocumentReviewPage`'s columns).
