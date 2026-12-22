# Sections, the section change, the sidebar and the phone's bar

## The sections and the switcher

**The sections** (D-076, spec
`docs/superpowers/specs/2026-10-18-sections-switcher-design.md`): Corpus is the common core and no section;
over it Opus, Gymnasium (the code's `studia`), Academia (development mode only) and Forum — on screen Work, Learn, Labs and Forum, with no «VisuaLex» before them (D-137, D-157; the ids
and the CSS keep the old names, the addresses take the new ones, D-235; Labs's icon `FlaskConical`, D-236) —, in
`features/sections/` (`sections.ts`: names, lines, icons, home addresses, `sectionForPath`; `useSection`: the
active section — from the address on `/work/*`, `/learn/*`, `/forum`, `/labs/*`, else the last one, kept in the
browser under `visualex-section`, Opus by default; over it the bar's head is the LexCraft logo (LC16,
`ui/LexCraftLogo`), a link home named «LexCraft» and the bar's first Tab stop, in a row of its own (48 px): the
wordmark 120 px wide in the wide bar and the drawer, its «L» flush with the switcher's mark; in the rail the column
alone (`BookMark`, 32 px), centred over the icons, still. It sweeps (the cursor selects CRAFT in ink and leaves it in
stone, 1.5 s) once a browser session, as the shell first draws (`Layout`, `visualex-logo-sweep` in
`sessionStorage`), and in the phone's drawer at its first opening in the session (`visualex-logo-sweep-drawer`,
LC18), never in the rail; the sign-in page's intro plays once a browser session too (`visualex-logo-intro`), held
still in its box after «Esci» (`LexCraftLogo`'s `played`); since LC21, where the bar has words (from `xl`, the phone's drawer) the sections are
a row of tabs under the logo (`features/sections/SectionTabs.tsx`: Work, Learn, Forum, Labs where it is on; the active one a stone tile,
`aria-current`), and only the rail keeps `SectionSwitcher`: under it, at the top of the sidebar,
`#tour-section-switcher`, a menu of `menuitemradio` entries with its own keyboard (arrows, Home/End, Enter/Space,
Esc back to the arrow, Tab, a click outside), a dot for the Forum's news from another section, Opus's count of today's tasks on its entry; where the bar writes
the section's name — from `xl` and in the phone's drawer — a split button (S6): the mark and the name go to the
section's home («Vai a Learn: Oggi», «Vai a Labs: Assistente», `goToLabel`, `homeName`), an arrow after a thin rule opens the menu; in
the rail one button, the mark, opens it. Its motions are `sectionMenuMotion.ts`, Web Animations: the menu unrolls
from the top in 260 ms (an `inset` clip with the same four lengths at both ends, a scale from 0.97), the arrow
turns, the entries come with it (LC129: no cascade); the page changes on the click and the menu rolls up at once, in
180 ms, with no wait (LC129: it waited 200 ms); the name on the button is the new one at once (LC129: `rollName` is
gone); one check slides to the entry chosen (180 ms) from the first frame drawn after the choice, since T1's hold
draws nothing until the new page is there, and measured there, never in the commit (a forced layout, or a change of weight or attribute on the menu
at the click, cost the change 20–35 ms on the slow machine); under reduced motion nothing moves and the menu goes at
once; in the drawer it is the drawer's width less 32 px, with entries of 56 px, and goes at once with the choice,
the drawer closing over it).

## The section change

**The section change** (T1, which replaced S2's halftone on the owner's word, 21 October 2026: light, and never
over the page): `chooseSection(id)` plays `sectionTransition.ts`, a View Transition on `vlx-page` only (`index.css`) —
the layout's content area, not `<main>`, so the bars at the top and the floating buttons hold still. It is named only
while a transition runs (`lib/pageTransition.ts`, the class `vlx-page-changing` on the root; the sign-in page's
entrance goes through it too): a `view-transition-name` makes a stacking context (gotcha 22), and `<main>` keeps
its own with `isolate`. The old content goes at once and the new one fades in rising by 5 px in `--dur-pop`,
`--ease-out`: 180 ms, `PageFade`'s time (LC132; it was 120 ms out, then 120 in; LC98: the `--dur-*` of `:root` mirror `lib/motion.ts`), no overlap, nothing drawn over the screen; the root and the groups do not animate (a group's
default 250 ms would outlast the change, `theme.test.ts` checks the budget), the root's pictures do not blend
(`mix-blend-mode: normal`: the default `plus-lighter` adds old and new, the old sidebar's entries showing through
the new, a light page washed out), and `::view-transition` takes no pointer, so a tap reaches the page. The
180 ms start once the new page is there: the router renders a navigation in a transition (`flushSync` would not make
it synchronous), so the old page's picture holds for the new title, at most `HOLD_MAX` (150 ms), watched by a
`MutationObserver` — the browser draws no frame, so no `requestAnimationFrame`, while the update is pending. A heading
that already named the section before the swap (the dossier list's says the kind it last listed) is not taken until
that hold is over. The pages loaded on demand (Opus's, Gymnasium's, Academia's, the Forum's) are fetched when the
switcher opens (`SECTION_HOME_CODE`), or the first change would play over the page it leaves (Opus, the Forum) or
fade into «Caricamento…» (Gymnasium, Academia), the new page coming after the hold. The
switcher's mark passes to the new hue in 200 ms (`transition-colors duration-200`), the change's one touch of colour;
the sidebar's new entries are there at once (LC129: their cascade, `useEntriesEntrance`, is gone). The section's entries are a `LayoutGroup` of their
own, so the active dot does not slide from the old section's entries — nor, since, between «Ricerca» or «Analizza
documento» and a section's entry: it appears there. A tap or a key during it brings it to its end (`skipTransition`;
Enter, Space and Esc are taken, so they do not press the switcher again, and let go as soon as it is skipped); a
second choice ends the first; the browser's Back drops it — no swap if the update had not run, and the wait for
the title stops, so the section just left's title takes no focus. Chosen in the phone's drawer (`SectionSwitcher
inDrawer`) the page changes at once, with no transition: the drawer closing over it is the change, and the content's
picture would be drawn over the drawer and its veil. The focus goes to the
new page's title unless the user moved it meanwhile: each section's home marks its heading
`data-section-title="<section id>"` with `tabIndex={-1}` (`PageFrame`'s `section`); like every landing target it
shows no ring, from a pointer or the keyboard (`index.css`'s tabindex -1 rule, LC143; LC145 removed the
`data-pointer-focus` mark it made redundant) (Gymnasium's `h1`, Opus's — the planner's, `OpusPage`, on «Scadenziario» —, the dossier list's
`h1` — `opus` or `gymnasium` by the kind it lists, since the same element stays from one to the other —, «Dossier
pubblici», the MERL-T hub); a new home marks its own. Under reduced motion the page changes at once and nothing moves; without View
Transitions the page changes at once, and only the mark and the sidebar's entries move. Choosing the section one is
in goes to its home
with no change shown.

## The sidebar's entries

The sidebar (on the web since T200 no «Ricerca» at all: the search is the top bar's field and ⌘K;
what follows describes the app's Work and the history before; on the web, with words, the bar also shows the section's
contents, `components/layout/SidebarContents.tsx`: in the Forum «Discussioni che segui» — the reader's own and those
replied to, from the Community's feed with `mine` and `participated` — over «Aree»; in Learn the cards due under «Oggi»,
«Percorsi in corso» and «Simulazioni d'esame», the courses' final exams and the essays kept in this browser; their reads
are shared by the two copies of the bar, `sidebarReads.ts`; at the top, over the sections, «Letture aperte»: the reading
tables open in this browser, a press opens one again on the search page, its × closes it with «Annulla»): the Corpus entries over every section but Work — «Ricerca»
  (a link to `/` that puts the cursor on the search page's field, `focusSearchField({ focus: true })`, with no
  window over it — the owner, 13 Oct 2026; the first key typed opens the search menu with it; its hover label
  carries ⌘K, the palette; the quick norms' dot sits under it;
  `#tour-nav-search` is what the welcome and search tours point at), «Analizza documento» and «Rassegne» —, then the active
  section's, in a group named after it: Work's entries (D-315, LC8, LC48), exactly, in this order, «Agenda» (4 Dec 2026, it was «Attività»; the home, `/work/scadenziario`,
  with the count of overdue and today's tasks, named in words: «Agenda, 3 compiti per oggi o scaduti»), «Ricerca» (the
  search, named «Ricerca» as in the other sections, with its id `#tour-nav-search` and its ⌘K), Dossier (no «Atti» since LC53: the acts are the dossier's «Atti» tab; `/work/atti` leads to `/dossier`, `/work/atti/:id` to the act's dossier with `?vista=atti`, `OldAttoRedirect`), then, after a hairline, in a group named «Strumenti sul documento» for a screen reader (LC47), «Analizza
  documento» (`/documents`, `soon="dev"`: «in sviluppo», still a working link; «Ricerca» is no longer lit there),
  «Pseudonimizzatore» `soon` (`NavItem`: «in arrivo» or «in sviluppo» under the word, 11 px, in the rail's hover label and in
  the name, «Pseudonimizzatore, in arrivo»; the bar writes `shortLabel` «Pseudonimizza», as the whole word is cut at the
  larger text sizes; `/work/pseudonimizzatore` is a plain page in Work's frame, `ComingSoon` in
  `App.tsx`, saying it comes with the desktop app and works on the computer only, D-324), and «Grafo delle pratiche» `soon`
  (`/work/grafo-pratiche`, «Grafo pratiche» in the bar, the same kind of page: the knowledge graph of the user's practices,
  coming with the desktop app, LC48). In the other sections «Analizza
  documento» stays a Corpus tool with no label. «Prossimi giorni» and «Lista d'ingresso»
  are tabs of Work's page (`OpusPage`: «Scadenziario», «Prossimi giorni», «Lista d'ingresso», links with `aria-current`, the
  short word on a phone, under «Attività» from `md`, LC83, LC130; on those three views and on the trash, its way back; the trash's link only on the three), «Analizza un documento» and «Rassegne» links
  of the search page's Scrivania, under the examples and drawn as them, underlined;
  Gymnasium in two groups (Gymnasium spec §4), «Learn»
  (Oggi, the home `/learn/ripasso`, Progressi, `/learn/progressi`, and Dossier) and «Contribuisci» (Schede della comunità, Le mie schede, Da validare for validators),
  the first only a heading, its entries straight in the section's group, so a screen reader hears «Learn» once (LC4);
  Academia, Assistente and Grafo (`VITE_FEATURE_MERLT*`); Forum, «Dossier pubblici» (`/forum`, with the Forum's count;
  `end`, so it is not active under `/forum/community`) and «Community» — the section keeps its name and its areas are
  named apart, so «Forum» is never written twice. The section's line is «Dossier pubblici e community». The sections'
  phrases (the owner's, 19 Oct 2026: «la tua palestra giuridica», «la tua officina giuridica», «il luogo del dibattito
  giuridico»; Academia's, «il laboratorio del diritto», 22 Oct 2026) live in `SECTION_PHRASES` (`sections.ts`) only, and since L-37 (22 Oct 2026) go over a page's title as
  `sectionKicker`'s «Work» (the name alone since 15 Nov 2026: the owner dropped the phrase over the titles), `PageFrame`'s `kicker`; the title is the page's name — Gymnasium's
  views («Oggi», «Progressi», «Schede della comunità», «Le mie schede», «Da validare», `StudiaPage`), Opus's («Oggi», «Prossimi giorni», «Lista
  d'ingresso», «Cestino dei compiti», «Pseudonimizzatore», «Grafo delle pratiche», `OpusPage`; a view's own `h2` stays for screen readers and the focus's
  fallback), the Forum's «Dossier pubblici» and «Community». Academia's «Assistente» and «Grafo» too, under «Labs · il
  laboratorio del diritto» (Bill and the owner, 22 Oct 2026); `kickerOf` draws no line for a section with no phrase. The switcher's Opus entry carries the same count as «Scadenziario» (`MenuItem.badgeLabel` names
  what a count counts; without it «N notifiche»), and no dot: it is a to-do, not news. A count is 11 px on red 600.
  The active entry is marked by the logo's column (D-237, `BookMark` at 16 px, toga ink) in the 21 px between the bar's
  edge and the icon: 7.5 px left of the row (`-left-[7.5px]`), the column from 7.2 to 13.8 px of the bar, 7.2 px clear of
  the icon's box; the row has no `overflow-hidden`, which clipped it. One per section; it jumps from entry to entry, as the
  dash did (`layoutId` does not carry it, seen in the browser, #448). An entry is lit (background, column, `aria-current`)
  on its address and on its `activeOn` ones: «Agenda» on `/work/prossimi`, `/work/mese`, `/work/ingresso`, `/work/cestino`, «Ricerca» on
  `/documents` and `/rassegne` in Work, «Assistente» on `/labs/contribuisci` and `/labs/valida` (not on the graph's).

## The sidebar's width

  **Words, not only icons** (`layout`, `sidebarWidth.ts`): from `xl` the desktop column is a bar, 224 px by default, with
icon and word and the groups' headings (the section's name, or «Learn» and «Contribuisci»), the palette's
shortcut beside «Ricerca» (⌘K on a Mac, Ctrl K elsewhere); between `lg` and `xl` the 64 px rail of icons, each labelled on hover and keyboard focus; below
`lg` the drawer, icon and word in rows of 44 px, its foot clear of the home indicator. From `xl` a control
at the foot («Riduci») narrows the bar to the rail, at whatever width it was drawn, and widens it again, remembered in the browser under
`visualex-sidebar` (`guardedStorage`: `collapsed` and `width`); wide by default, 224 px. **The edge is a handle to drag** (the owners, 12 Dec 2026:
«dopo tre giorni lo imparo»; `SidebarResizeHandle`, drawn by `Layout` over the bar's right border from `xl`, never between `lg` and `xl`
nor with the bar hidden): the bar follows the pointer between 200 and 360 px (`SIDEBAR_MIN_WIDTH`, `SIDEBAR_MAX_WIDTH`),
dragged under 132 px (`SIDEBAR_SNAP_WIDTH`) it becomes the rail and dragged out of the rail it opens at the width reached; a double
click gives back 224. A `role="separator"` `aria-orientation="vertical"`, labelled «Larghezza della barra laterale», `aria-valuenow` the
width drawn (64 in the rail, with `aria-valuetext` «Solo icone»), `aria-valuemin` 64, `aria-valuemax` 360; focused, ← and → move it
by 16 px (← past 200 narrows to the rail, → out of the rail opens it at the width it had), Home narrows, End opens at 360. While it is
dragged the column follows at once (`dragging` in the store, never kept) instead of springing. Every column keeps 10 px of side padding and every
icon a 44 px box, so widening moves no icon: `Layout` animates the column's width (instantly under reduced
motion) and the words are clipped as it moves. With words the user menu opens over its button, not beside,
and the button's name carries the username it shows («Menu utente di …», label in name).
`Layout` sets the column's drawn width on its root as `--sidebar-width` (the drawn width, 200 to 360, 64, or 0 hidden or in full
screen), for what is placed against the window from `lg`: the room a top row keeps for the full-screen button
(`FOCUS_BUTTON_CLEARANCE`) and the practices' bar (`PracticeBar`).
The bar's 11 px texts (headings, shortcut) are `SIDEBAR_SMALL_TEXT`, slate 600 / dark slate 400: AA for small
text on the glass over the page and over the phone's backdrop; `theme.test.ts` composites and checks it.
The narrow/widen control is `SIDEBAR_TOGGLE_TEXT`, the entries' words' colour (slate 700 / dark slate 300).

## The user menu and the services' status

At the bottom only the user menu, whose dropdown holds Impostazioni,
«Norme salvate aggiornate» while some changed (counted on the avatar and on the entry, which leads to the Scrivania
where they are listed, L-88; both names say it in words: «Menu utente, 2 norme salvate cambiate»), Cronologia
(moved there by the owner, 13 Oct 2026),
«Collega la tua IA», «Crediti» (`/crediti`), on a phone «Commenti» (the feedback form, which `Layout` holds and
the button at the top right opens from `md`, M1, D-253), the services' status, the theme, «Scorciatoie» (no «(?)» since S1: the `?` key still opens it),
«Pannello Admin» (admins) and «Esci». **The services' status** (S1, 19 Oct 2026; it was a pill fixed at the bottom left,
over the foot of the page on a phone) is `ui/ServiceHealthMenuEntry`: the status icon and phrase («Servizi operativi»,
«Alcune fonti non disponibili», «Servizio non raggiungibile», «Controllo servizi…», `utils/serviceHealth`; a screen
reader hears «Stato dei servizi:» first); a tap opens, inside the menu, each service with its state and latency
(`menuitem`s that do nothing, so the arrows read them, named «Backend dati utente: OK, 12 ms»; not `aria-disabled`,
read as "unavailable") and «Ricontrolla», which keeps the menu open; it opens folded each time. `Layout` runs the one `useServiceHealth` and
hands the reading to both copies of the sidebar; when it is degraded or offline (not while checking) an amber dot
(`ServiceHealthDot`) sits at the foot of the avatar — clear of the count of changed norms — and, below `lg`, on the
menu button of the phone's bar, and both names end with the phrase («Menu utente di …, alcune fonti non disponibili»). The menu
grows upwards and scrolls rather than leave a low window. The dropdown is a portalled WAI-ARIA
menu (`role="menu"`/`menuitem`): focus goes to the first entry on open (ArrowUp opens on the last), the arrows,
Home and End move, Esc closes and returns focus to the avatar, Tab closes and goes on from the avatar, the
backdrop closes; entries are 44 px high on a phone.

## The phone's bar

**The phone's bar** (M1, 21 Oct 2026): below `lg` every page
has one bar at the top. On the search page it is the field's bar (56 px below `lg`, 72 from it), with `MenuToggle`
beside the field; on every other page `PhoneTopBar` (`layout/PhoneTopBar.tsx`): `MenuToggle` at the left (44 px, the
services' dot), in the middle — as iOS's large titles (G8) — nothing while the page's `h1` is in sight under the bar
(it says the name already: no second «Learn» over it), the page's name in EB Garamond
once it has scrolled out, faded in over 150 ms (`motion-safe:` only), on every page (`usePageTitleInView`: an
`IntersectionObserver` on the first `h1` of the content scroller, the bar's height off its top, a `MutationObserver`
finding a title drawn later; a page with no `h1`, or a browser with no observer, has the name at once; `phoneBarTitle.ts` over `features/sections/pageNames.ts`, the one list of the pages'
names, which the titles read too, else the section's name) —, the magnifier on the right, which opens the search menu (the palette) and takes the focus on a
click (Safari's does not give it), so the menu gives it back as it closes; on the page's paper with a
hairline, absolutely placed over the content area (`Z_INDEX.floating`), which starts under it (`pt-[calc(4.5rem+env(safe-area-inset-top))]`,
repeated at `md`), and whose `scroll-padding-top` stops what the focus or an anchor scrolls to under it (WCAG 2.4.11).
Below `md` it slides away scrolling down and comes back scrolling up or near the top (`useHideOnScroll`, which listens
to the content scroller below `md` only, holds the scroll top to the last real one so iOS's bounce at the end is no
move up, and never hides while the focus is inside the bar; a new address and a focus landing in it bring it back;
under reduced motion at once); from `md` it stays, and the full-screen button sits inside its right end. A sticky row of a page pins under it
with `top-[var(--phone-bar-offset,0px)]`: `<main>` sets the bar's height below `lg` and 0 once it has slid away
(«Le mie schede»'s filters and its card's column, the Cronologia's dates, «Da validare»'s article; a new sticky row
does the same, or it slides under the bar). No ancestor of such a row may be `overflow: hidden` (say `overflow-clip`
for rounded corners): it would become the row's scroll container, and the row would pin the bar's height below that
box's top instead (the Cronologia's card did, M1, 25 October 2026). The full screen (`focusMode`) and Gymnasium's lesson draw no bar. During a section change
the bar is named (`vlx-phone-bar`, `index.css`), so the page's picture passes under it. The drawer's section switcher
sits where the bar is; the closed drawer is `inert`, and whatever closes it from inside (an entry, a link, the
backdrop) gives the focus to the bar's menu button, where a dialog an entry opens gives it back; Esc closes it
wherever the focus is (opening it leaves the focus on the button) and gives the focus to that button, unless a control
inside took the key (the user menu, the section switcher) or an overlay is over it (`aria-modal`, `data-find-overlay`:
a sheet, the palette); only below `lg`, so a window widened with the drawer open leaves Esc to the page. That button is
`data-focus-parked`: a section chosen in the drawer still focuses its new title (`sectionTransition.ts` does not
take the parked focus for a move by the user).
There is no «Ricerca Veloce», no
«Sentenze» and no row of system buttons. `Layout` mounts the same component twice (the desktop column and
the phone's off-canvas copy), so both show the same list and the same menu.
