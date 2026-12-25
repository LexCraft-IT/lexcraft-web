# The search field and the palette

## The search page's field

  **The search page's field** (`features/search/SearchField`, spec
`docs/superpowers/specs/2026-10-13-fixed-search-design.md`): `Layout` draws it on `/` (not in full screen) in a
bar above the content scroller (56 px and the iPhone's top edge below `lg`, 72 from it; the phone's bar there), so it
is always on screen, and sets `--search-bar-height` on `<main>`, which `h-app-row` subtracts and the bar takes as its
height. It is the door to the search menu (R2, brief of 21 Oct 2026: one field, no «Opzioni»): a button
(`#tour-search-field`, `aria-haspopup="dialog"`) that shows the words and opens the palette with them
(`openCommandPaletteWith`, or `openCommandPalette` when empty) on a click, Enter or Space, the arrows, a character
typed on it (AltGr's too; the character goes on after its words), words pasted on it (`onPaste`, after its words),
and ⌘K (`openSearchMenu`, `Layout`; nothing while the palette is open). Tab only brings the focus (a focus changes no
context, WCAG 3.2.1: Bill's choice). It stands for a field (`data-text-field`): «?», ⌘Z and the page's other
shortcuts leave it alone (`isEditableTarget`, `Layout`'s `isTyping`). Esc on it empties its words. The focus goes back to what opened
the palette as it closes, on a phone too; the field focuses itself on a click (Safari and a tap do not focus a
button). The palette's own tour starts only on an empty opening: opened with words,
it would take the letters that follow.
**The loading of many articles** (12 Dec 2026, the owners' walkthrough): the progress of a streaming search is
drawn in the field's pill, never over the page — `SearchLoadingChip`, a turning sign, «3 di 40», «Annulla» (in the
shortcut's place, `utils/searchLoading.ts` carries it from `SearchPanel`, which owns the stream, to the field, which
sits in the bar) and a thin line along the pill's foot. «Annulla» aborts the request; what already arrived stays on the
table, a notice says «Caricamento interrotto: caricati N di M articoli.», and the dossier's queue behind it is
dropped. The words for a screen reader stay in `SearchPanel` (`role="status"`, `sr-only`).
Everything else is the palette's: what the box reads, the first row, Enter, the steps. The palette closing with no
choice (Esc, a click outside, ✕) at its first step gives its words back to the field
(`returnWordsToSearchField`); a choice empties it. No practice is closed.

## The palette after rifinitura 2

  **Rifinitura 2** (T184, G-808…G-818; where it differs, it wins over the paragraph below): from `md` the lists are a
sheet over the page, 46 rem wide, radius 18 px, `shadow-lg`, under the bars on a veil (`data-palette-veil`, the page's
ground at 55 % with a 2 px blur) that closes it at a press — it no longer pushes the page down (L-75 reversed); on a
phone the band stays in the flow. What the box reads is a line of an index (`PaletteEntry`, `paletteEntryParts`): what
it is in small capitals, the name in EB Garamond with the rubrica in italics, a line of particulars (testo vigente, or
«dichiarato illegittimo»), the article's first lines under a rule (`useArticlePeek`, on a phone too; Normattiva's note
calls dropped in the preview only, C7b), then the action and ↵; under a norm, «Le decisioni che citano …» opens the
decisions by norm. A topic's row names where it searches. «Cerca come» is a segmented choice on the stone with
«Automatico: letta come …» at its right; «Filtri avanzati», its state and the keys share one line at the foot.

## The palette's look and keyboard

  **The palette's look** (`CommandPalette`, the search menu's brief O1, 20 Oct 2026): on a computer a panel that
drops from the field's form (`SEARCH_FIELD_FORM_ID` in `utils/searchFieldControl.ts`; floating-ui puts its top on
the field's, as wide as the field, so it covers it, as tall as what it holds up to 640 px — Bill: one row is not a
640 px panel —, the lists scrolling inside it past that: a flex column all the way down to the columns, since a
percentage height finds nothing definite in a panel sized by its content), hung at the top, centred, where no field is on screen (another page, the full screen); on a
phone the same panel, the page's width less 16 px each side, dropping from the bar at the top (R2: no bottom sheet
any more; its «Chiudi» is the field row's ✕, drawn at every width). From the top: the box, the one strong thing, with the help
line (12 px), or «Cerco l’atto…» while the server names it: a decision, a norm or a topic read in the box is its
row, the chosen one, with «↵», never a second line saying the same (Bill). Enter in the box
follows the field's order: a decision, then a wait while the server is still naming the act (the line says «la
ricerca parte appena lo trovo», and the search runs once it answers, never after a close; any change of the words
drops the wait, so a new Enter is needed), then a norm (a ready one searched, another taken to its next step; an alias counted once,
there), then a topic — unless the arrows chose another row since the words changed: Enter is then that row's.
Opened again within the 200 ms of the reset after a close, it starts at its first step all the same. The steps after the act («Dettagli», «Articolo») are subpages: the act chosen is a crumb
in the field (`Torna indietro: <what it shows>`, the act, and its number and year on the article's step; 44 px on a
phone) that goes back a step, and so does Backspace in an empty field (not a held one; on an empty date it goes to
the number first); the article's field opens empty, its placeholder saying what it takes, so Backspace there goes
back at once (a «1» standing in it took the first press, Bill); there is no trail of steps under the box. Then two columns on a computer and one on a phone, in this
order: «Scegli l'atto» (`paletteActs.ts`: every act of `ACT_TYPES` named in full with the source convention's
abbreviation, «Codice civile · c.c.», in 44 px rows under group headings in Inter 12 px) and «A portata di mano»
(Preferiti, I tuoi alias with the presets' line, «In dotazione» while typing; six of each at rest, then «Tutti i
preferiti (N)» and «Gestisci alias (N)»; empty, one quiet line each, «Crea un alias» a row like a link);
«Filtri avanzati» closed at the foot, its state in words (`activeFiltersLabel`, `utils/searchFilters.ts`); the
keys on a computer only. The box filters every list while it is typed (`filterPaletteActs`, `queryMatches`: each
typed word begins a word of the row, case and accents folded, an abbreviation with or without its dots; «Nessun
atto con questo nome»); cmdk's own filter is off (`shouldFilter={false}`): it would reorder the rows by score,
across the columns. The order drawn is the keyboard's: on a computer the acts come first, so the row chosen as
the menu opens is the first act (Costituzione); on a phone «A portata di mano» comes first when it holds
something. A decision or a norm read in the box is one strong row in the columns' place, the chosen one
(«art. 2043 c.c. · Apri l'articolo ↵», «… · Completa ↵» while it lacks number or date, «… · Apri la
sentenza ↵»), with under it only what still matches (a favourite, an alias, an act). The box sits in a
bordered field that carries the focus ring (`focus-within`; the box itself cancels the global
`input:focus-visible` ring), and the line under it starts 10 px below, on the line of the field's text. cmdk takes Enter, the
arrows, Home and End anywhere inside it (Enter picks the chosen row): every control that is not the box keeps
them (`keepKeys`), or Enter on «Filtri avanzati» would open the first act.
On a computer the panel is a dialog («Menu di ricerca», `useRole` and `FloatingFocusManager`, modal): the focus
stays inside, and goes back to what had it as the palette opened (the field), as it closes rather than
once the fade is over (the manager sits outside the `AnimatePresence`); nothing had it, the field. cmdk replaces an
id given to `Command.List` with its own, so `#command-palette-results`, kept from the tours, is on the acts' column (the courts' column for a decision). Motion (R2, the second pull request; inspired by Animorio's «menu dei comandi», written from scratch with
Framer Motion and Web Animations): the field grows into the panel (`ui/IslandSurface`): the same place and width, the panel
uncovered from the field's height down to its own (`clip-path`, `calc(100% - <the field's height>)` to
`calc(0% - 0px)`, one template so the two ends interpolate; the corners from the field's 12 px to a card's 16), in
about 280 ms on `ease.out` (no bounce; a curve, not a spring; since LC132 the island and its band take 180 ms to open
and 120 to close, `SEARCH_OPEN`/`SEARCH_CLOSE`, starting in the commit that opens them, with no wait); the clip is set
before the first paint, so the panel never flashes open; Web Animations with no fill, so once grown nothing holds the clip and
the card's `shadow-lg` shows. The content fades in as it grows; the first four groups come 30 ms apart, rising 4 px.
Closing (Esc, a click outside, a choice), the same way back (120 ms since LC132) from wherever it is (a growth cut short
included), the panel taking no pointer meanwhile; opened again before it went, it grows back from there. Without Web
Animations the panel is drawn at once. While the box filters, the list changes at once: no row slides, fades or pops
out, and the band does not follow its height (`Expand`'s `followContent={false}`) — LC129: nothing moves at a key; the letters the box matched are drawn in toga, semibold (`Matched`, over `matchRanges` in
`paletteActs.ts`, one entry per UTF-16 unit; an abbreviation typed with its dots is one word). A new step slides in
from the side it moved to; the chosen row's tint is on the row in the same frame, with no slide (LC129). On a phone the
page under the panel holds still (the body's overflow, a backdrop that takes no touch scroll) and the panel is as tall
as the visual viewport leaves (the keyboard; `100dvh` does not shrink on iOS), watched only while the menu is open on a phone. Under reduced motion everything only
fades and nothing moves. This reverses spec `2026-10-18-redesign-inchiostro` §6.1 («no open or close
animation») for the palette, as the brief asked. There is no «ultimi atti aperti»: the web keeps no list of the
acts opened (the search history is the server's, read by its page alone). `utils/searchFieldControl.ts` reaches it: `focusSearchField({ text?, open?, focus? }, { wait? })` opens the
menu from the field (with `focus`, only puts the cursor on it; with `open: false`, only sets its words, as
`returnWordsToSearchField` does) and says whether the field took
the request, and the sidebar's «Ricerca», which navigates first, asks it to wait (2 s) for the field to mount;
the empty page's button and examples and the empty practice use `focusSearchFieldOrPalette`, which opens the
palette with the same words when no field is on screen (the full screen).

## The reader's own notes in ⌘K

  **«Le tue note»** (G-877): under what the box reads, at most three of the reader's own notes and highlights that hold
the words typed (`features/ownNotes/`: `useOwnNotesFor`, 300 ms after the last key, from three letters), then «Tutte le
tue note ed evidenziazioni», which opens the Cronologia on them; with the box empty the same row stands under «Le norme
e le sentenze che hai aperto». The words go to LexCraft's server alone, in a POST's body (`services/ownNotesService.ts`):
never to a public source, an address or the console. Enter does what it did without them: a note is chosen by the arrows
or the pointer, never by itself (`NOTE_ROW` in `CommandPalette`), and the group waits while the server names the act. No
note, no group; a reading that fails says «Le tue note non si leggono in questo momento.» with «Riprova». A row is what
it is, what it is on, its words with those found marked, the passage, the day (`OwnNoteEntry`). What it is on is read
back from the stored key (`utils/ownNoteTarget.ts`), and only when the key read back is written again the same: a key
that names no act the app knows is shown and does not open.

  **Back to the passage**: `useOpenOwnNote` opens the article (its search) or the decision and leaves the note in
`utils/askedNote.ts` (memory only, a minute at most); the reader that holds it takes it once (`hooks/useAskedNote.ts`)
and brings its passage into view as «Vai al passo» does, the hidden highlights shown and the folded update notes opened.
A note on no passage opens «Le tue note»; one whose words are no longer in the text says «Il passo non è più nel testo:
ecco la tua nota» and opens it, a highlight says the words it was on. An article already on the table is revealed there, with no new
search. A note this reader does not hold — kept under a key written another way («codice civile, 2043» alone, when the
source answers with the act whole), or asked on a past text or a decision without its text — is read by its own key and
told in the notification, its passage lit where the words are: an article never opens in silence. A key that names the act
whole and no annex is the act's own text: it asks with `annex: ''`, or the source would take the code's usual annex, and
its label is the decree's («art. 1 r.d. 262/1942»). The pointer over a note does not choose it (`unmarked`).

## The palette is global

  **The palette is global**: `GlobalSearch` (the palette) is mounted by
`Layout`, so ⌘K opens it on every page at once; what it opens lands in the practices through
`hooks/useSearchActions` (`search`, `browse`, `openDecision`, `openTopic`), which bring the reader to `/` from
any other page. A typed search (palette, field) is marked (`isTypedSearch`, on a copy of its params, never on a
quick norm's own) and `SearchPanel` does not run the annex auto-switch on it, as when the palette called the panel
directly; a quick norm used from Impostazioni › «Norme rapide» is a plain trigger (`trigger`), checked as before.
