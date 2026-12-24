# Shared UI primitives

## Primitives, a failed source, panels, tabs, dialogs, buttons

`components/ui/` — shared primitives: `Button`, `IconButton`, `Input`, `Card`,
`Modal`, `ConfirmDialog`, `WireConfirm` (below, «Destructive confirmations»), `Toast`, `EmptyState`, `Sheet` (a
phone's bottom sheet), plus feature-flavoured modals.
**A failed source request** (T172) is worded once: `utils/sourceProblem.ts` reads the answer (`problemFromResponse`,
`problemFromAnswer`, `problemFromError`; the Python API's `{error, code}`, the desktop app's `{detail, code}`, a
bare status) into what happened, why and what to do (`title`, `reason`, `retry`), and `features/problems/ProblemNotice`
draws it (`toast`, `inline`, `block`; a sign-in with a request to run again is `ConnectOnlinePanel`). Not red. An
article not in its act reads «art. 20433 c.c. non esiste»; the app's own reasons (`online_unavailable`,
`network_needed`, …) are shown as the app words them; a 5xx's or an unknown body's text never is. Used by the search's
toast, a citation's preview (no «Apri accanto» when nothing came), «Articoli da una norma» (`resolveAct` throws a
`SourceProblemError`, never «Impossibile generare URN»), the reader's article fetch and the Massimario (its empty
archive is `RASSEGNE_NOT_LOADED`, kind `empty`). A new source surface uses them rather than its own words.
`Collapsible` («la tendina», U1a) is the way to open a panel in place, pushing what follows down — no window, no
veil (two older panels still grow their height through Framer, `DocumentReviewPage` and `EnvironmentContentViewer`:
to move to it): `grid-template-rows` from `0fr` to `1fr` (no height in script), 200 ms on `--ease-out` to open and 150 ms to
close, its content fading in 150 ms just after; closed it is `inert`, `aria-hidden` and, once its height has gone,
`visibility: hidden` (visible at once as it opens, so a focus given in the next frame lands); open and still its
content may overflow (a menu, a ring), clipped only while the height moves; Esc inside closes it and gives the focus
back to `triggerRef` — not an Esc from a dialog portaled from inside it, which is the dialog's. Closed it is still a
box of no height and keeps its parent's `gap`: it goes in a plain wrapper with what it opens under. Under reduced motion it opens and closes at once —
the content is kept at full opacity, or the global rule's 150 ms (after the delay) would fade it in late. The
trigger is the caller's (`aria-expanded`, `aria-controls`). «Oggi»'s study settings (`StudySettingsPanel`) use it.
`SegmentedTabs` and `SegmentedTabPanel` («linguette che scorrono», U1; first on the Forum's three tabs and its
suggestions' «Ricevuti · Inviati», S7a; `size="sm"`, LC114: on a phone segments of 44 px with no track round them,
the row 44, from md 2 px of track round segments of 32, the row 36 — no caller sets a height of its own) are a
`tablist` over one `tabpanel`: the chosen tab's mark slides on `spring.snappy` (a `layoutId` in the row's own
`LayoutGroup`, still on the first drawing), the content comes in over 160 ms with a 12 px shift the way the mark
moved (to a tab further right, the content moves right too: U1's words), in CSS (`animate-in`, fill backwards —
Framer's fade ended by writing the opacity, one frame at 0 and, under reduced motion, a second fade from the global
150 ms opacity transition of `index.css`), the panel clipping the shift 8 px out at the sides; under reduced motion
the mark is drawn in place and the content changes at once (that sheet makes every animation instant); the arrows,
Home and End move the choice and the focus (not with Alt, Cmd or Ctrl). The older
`SegmentedControl` (a choice in a form: the card's kind, a relation's end) slides a pill too, without the keyboard,
reduced motion or a row's own `LayoutGroup`: U1 folds it in.
`FilterChip` (`ui/FilterChip.tsx`, rifinitura 2 §4.2) is the switch among filters: off an outline, on ink with a
check, `aria-pressed`, an optional `count` after its words, 44 px on a phone and 28 from md; a row of them is
`FILTER_CHIP_ROW` in a `role="group"` with a name. One at a time or several is the caller's rule. Not a choice in a
form (that is `SegmentedTabs` without a panel) and not a tab.
`PageTabs` (`ui/PageTabs.tsx`, rifinitura 2 §4.3) are the tabs of a page: words on a line and a rule that slides under
the chosen one (`--dur-panel`; drawn in place on the first drawing, on a resize and under reduced motion), a `count`
after a tab's words, in red with `alert` while it is not zero. A `tablist` over the caller's one `tabpanel`
(`pageTabId` names a tab as `SegmentedTabs` does), the arrows, Home and End as there. For the sections of one thing
that has many (a practice, the documents); a choice in a form or among the views of a list stays `SegmentedTabs`.
`Modal` is portaled to `document.body`, so a dialog opened inside a reading window
(transformed, stacked) is not confined to it; each open `Modal`, `WireConfirm` and `CompareView` is on a module-level
stack (`ui/dialogStack.ts`) and only the top-most handles Tab (its focus trap, on `document`) and Esc, so a dialog opened
from a dialog keeps the keyboard. `Modal` and `CompareView` share that focus (`ui/useDialogFocus.ts`): the stack, the
Tab trap, the focus given 50 ms after opening (to «Chiudi» unless told otherwise) and back to what had it on closing.
`CommandPalette` keeps its own focus (floating-ui's) but takes its place on the stack while open: ⌘K over a dialog
(the comparison) leaves Tab and Esc to the palette, whose box is portalled to the body, outside the dialog.
`Button` has four variants (spec `2026-10-18-redesign-inchiostro` §5.1): `primary` (toga-600, white),
`secondary` (paper with an ink-200 hairline), `quiet` (text only) and `danger` (red-600) — `ghost` and
`outline` are the earlier names of `quiet` and `secondary` —, no gradient, glow or hover lift, a minimum
height of 36 px on a desktop and 44 px on a phone; `loading` keeps the label and puts a spinner in the
icon's place (`aria-busy`), `status="error" | "success"` shows the outcome of the last press. Its look is
`ui/buttonStyles.ts`'s `buttonClassName(variant, size)`, for a link that must look like one (the 404's «Torna alla
ricerca», `primary` `lg`: 44 px at every width). `Modal`
enters in `dur.panel` on `ease.drawer`, growing from 0.97 (with `growFrom`, out of a control instead: below), and `Sheet` rises from its edge on the same
timing (its «Chiudi» in ink-500, dark ink-400: over 3:1, since it is often the one way out); both only fade under reduced motion (`useReducedMotion`).
`Sheet` gives the focus back to what had it as it opened, taken while it is first drawn: a field inside with
`autoFocus` (the palette's box) takes the focus before the focus manager records what had it, and the focus went to
the body as the sheet closed.
A source that refuses the API (`source_refused` with `retry_at`, `riprova_alle` for a decision) is named, with the time to
try again and a link to its own search: `utils/officialSource.ts` holds the names, the links and the sentence,
`SourceFailureActions` draws «Riprova» and the link under a decision, a measure or a search.

## Tooltip

`Tooltip` waits 500 ms under a pointer, opens at once and
without motion within 300 ms of another closing, and at once on keyboard focus; otherwise a 120 ms fade, no shape.

## What opens over the content

  **What opens over the content grows out of what opened it** (LC85, L-76: the «⋯» menus of `MenuButton`, the
notifications, `ConfirmDialog` through `Modal`'s `growFrom`, `WireConfirm`): `ui/IslandSurface`, the search
island's technique (`CommandPalette` uses it too, with `hideSource`, `within`). Two layers, the shape
(ground, edge, corners, shadow: `surfaceClassName`) and the content clipped to it, grow by Web Animations from the
source's rectangle, which may lie outside the box (negative insets), to the box in `ISLAND_OPEN` (280 ms), the content
seen from a quarter of the way, and go back in `ISLAND_CLOSE` (220 ms) — or in the `timing` its owner gives, at once
with no wait (LC132: ⌘K and its band `SEARCH_OPEN`/`SEARCH_CLOSE`, 180/120 ms; the notifications `REPEAT_OPEN`/
`REPEAT_CLOSE`, 200/150 ms; ⌘K no longer waits up to 150 ms, `settle`, before growing); interrupted, each way starts from the values
on screen; closing, the surface is `inert`. Kept mounted by `AnimatePresence` or by its owner (`open`, `onClosed`).
The source is an element or a rectangle against the box (the notifications' pill); a confirmation's is its `origin`, required
on `ConfirmDialog` and `WireConfirm` (`event.currentTarget`; for a menu's entry the trigger, which `MenuButton` hands
to `onSelect` as its second argument), never guessed from the focus (a screen reader's click, Safari and a tap focus
no button); once it is gone, the rectangle it had as the confirmation opened (`islandMotion.ts`'s `originOf`).
`ConfirmDialog` gives the focus back to it, or to `focusBack` (the row, its title) where it is gone or busy.
Nothing to grow from (gone, off screen) or «riduci movimento», read live (`useReducedMotionLive`, `matchMedia`'s
`change`): a fade by the same times.

## Interaction tokens and motion

  Interaction tokens live in `constants/interactions.ts`, stacking bands in
`constants/zIndex.ts`. Compose these rather than hand-rolling Tailwind: `TRANSITION` names the
properties it moves (never `all`; `scale` and `translate` included, `box-shadow` left out so the focus
ring — `FOCUS_RING`, toga-500 on a paper offset — appears at once), `ACTIVE` presses to 0.97 on buttons
only, `HOVER_LIFT` lifts 1 px for a fine pointer and goes on nothing that is a row or a list item.
**Motion** comes from `lib/motion.ts` (`ease`, `dur`, `spring.snappy` for panels and rows,
`spring.gentle` for rare moments): no component types a spring or a curve, and a transition names what
changes. **The frequency rule** (LC132, the comment in `lib/motion.ts`, `README-UX.md` §7): a keystroke moves
nothing; a repeated action takes at most 150–200 ms, with no spring and no cascade; a change of place 180 ms. `Button`
turns busy or disabled at once (its transition leaves out the opacity, `disabled:transition-none`). `Expand` opens in
200 ms and closes in 150 (`REPEAT_*`; under reduced motion its fades as before), and brings itself into view only if it
would leave it, at once (`block: 'nearest'`, `behavior: 'auto'`); so does a practice's revealed row (the act's
arrows, a find match: `PracticeColumn`). `lib/motion.guard.test.ts` fails on a `transition-all` or a hand-typed spring, with no exception
since the Gymnasium celebration's stamp is gone (G9). A row or a list item takes a colour change on hover, never a
scale or a lift.
