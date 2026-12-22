# UI conventions

Non-obvious rules baked into the codebase. Follow them so new surfaces stay
coherent.

**The house select** (`ui/Listbox`) — a select whose list is the app's own, not the system's: a select-only combobox (the
field is a `button` with `role="combobox"`, the list a `MenuSurface` of `role="option"`s, `aria-activedescendant`; the focus
never leaves the field). `<Listbox aria-label="Stato" value={v} onChange={set} options={[{ value: '', label: 'Ogni stato' }, …]} />`:
controlled like `Select`, the option with `value: ''` being the «Ogni …» one; `label` draws a visible label, `placement="auto"`
opens over the field where there is no room under it. Arrows, Home, End, Enter, Space, Escape, Tab and typing to jump are all
handled; the list fades by `MenuSurface` (only a fade under reduced motion). Prefer it to `Select` for a filter; the register's
three filters use it (`WorkRegisterView`).

**Destructive confirmations** — only for what cannot be undone or reaches other
people (K1a, the owner's L-35): an action whose «Annulla» puts everything back on the
server (the 30-day trash, or a write held until the notification is gone, as an import
of more than 100 articles from an act's index) asks nothing and offers «Annulla»
(`showUndoToast`); browser-only state (the practices) likewise. Removing a note of the reader's (`removeAnnotation`) is
held behind «Annulla» too, with its own rules (`store/deferredRemovals.ts`, the D7b bin's pattern, no `beforeunload`):
off the screen at once, «Nota rimossa», the `DELETE` sent as the notification closes, or at once as the page goes or is
hidden (`pagehide`, `visibilitychange`: a phone may discard a tab in the background unannounced; a `keepalive` fetch, the
token refreshed as it was removed), so «Annulla» is gone once the tab is hidden. «Annulla» puts it back where it was; a
refused `DELETE` puts it back with the sync error, a 404 is a removal done. A gesture on the reader's highlights
(`removeHighlight`, `editHighlights`, `addHighlight`; A4, the owner, 5 November 2026) shows no notification
(`holdGesture`, over the same hold): its removals wait until the next gesture takes its place, the page goes or is
hidden, or the logout (`settleShortcutUndo`, before the token goes), and meanwhile Ctrl+Z (⌘Z) takes it back — a
highlight from the Forum put back is the same row with its first author, never one made again without it; a
`keepalive` answered 401 on a page that lived on goes again through the client. One gesture that removes several (a
cut, «Nessun colore» over many) is taken back whole, which also deletes the parts the cut created (`removeAtOnce`, after
their creation answers) and puts a colour changed back (`PUT`, after a creation still out, `afterSaving`; one
highlight's colours sent one after the other). One made and removed before the server answered is removed under the id the server
gives it, or not at all if its creation failed; sent by the tab being hidden it still waits for that id (the page lives
on: a desktop's change of tab). A reading meanwhile — the reader's, the PDF's, a Forum publication's
(`loadPdfMarks`) — leaves out what waits or is out (`isRemovalPending`); a logout drops it unsent, and an answer still out for one sent
before puts nothing back in the emptied store (`forgetRemovals` in `clearUserData`). The D7b bin
(`assistantProposals`) sends at `visibilitychange` too, and takes no answer after a logout either (`generation`). A held write checks, when it runs, that
its target is still there (the import does not write into a dossier deleted meanwhile), and while it waits the
browser asks before the page is left (`beforeunload`). Otherwise never
`window.confirm`: use `components/ui/ConfirmDialog` with `variant="danger"`, and word
the message so it names the scope *and* what is not touched ("Segnalibri e dossier non
saranno toccati"). Where the action **leaves you** or **cannot be undone** and comes rarely (K1b, L-35: erasing
the MERL-T data, revoking a connected app, deleting a published copy from the dossier's «Forum» menu or from the
Forum's card), the confirmation grows from its button: `components/ui/wireConfirm/WireConfirm` (the same props,
plus `origin`, the button, required: `event.currentTarget`, since Safari, a tap and a screen reader do not focus a
button they press; for a menu's entry its trigger — `MenuButton` hands it to `onSelect` and gives it the focus back by
code before an entry runs, the Forum's card does the same by hand and passes it to `onDelete`). A button its action disabled (busy) gets the
focus back once enabled again. The card grows out of the button and goes back into it (`ui/IslandSurface`, LC85). `emphasis="cancel"` makes the cancel the
filled button, on the right, where going back is what one wants most (the lesson's «Interrompere il ripasso?», which
leaves you and comes often); `focusBack` sends the focus elsewhere than the button after a cancel. «Annulla», Esc or a click outside send it
back into the button and give it the focus; leaving, the card is `inert`, so an Enter while it goes back
confirms nothing, and the layer still takes the clicks, which do not fall to the page. Its buttons answer only once
the card has grown (`READY_MS`, `ISLAND_OPEN`'s 280 ms; `data-ready` on the card): a double tap on a button the card then
covers runs nothing unseen. Confirming sends the card back into the button too, and `onConfirm` may resolve to the outcome the button then
says, a tick drawing itself over it (`OutcomeTick`, «Eliminata ✓», 1.6 s, seen only: each caller says the outcome in
words where a screen reader hears it); a caller that removes the button (a row, a card) does it in `onOutcomeDone`,
once the tick is gone, and hands the focus to a neighbour; an outcome that gives way to a newer one (two revocations in
a row) is told over at once, so the callers keep a queue of ids, oldest first, and the words a confirmation names until
it is gone. The focus opens on «Annulla» and Tab goes between the two buttons. Under reduced
motion the card fades in and out, and the outcome comes once it is gone. On a phone the card is the page's
width less 16 px each side.

**Keyboard-accessible collapsibles** — a `div` that toggles on click needs
`role="button"`, `tabIndex={0}`, `aria-expanded`, a dynamic `aria-label`
(espandi/comprimi), and `onKeyDown` for Enter/Space with `preventDefault()`. The
handler must start with `if (e.target !== e.currentTarget) return;` or interactive
children re-trigger the toggle. Always add
`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500`.
Never nest interactive content inside the element carrying `role="button"` —
scope the role to the header. A collapsible whose header
is a section heading follows the accordion pattern instead:
the toggle sits inside the `<h2>`, its name is the heading's own text and its
state is `aria-expanded` alone, with no `aria-label` replacing what it says.

**Popovers with `@floating-ui/react`** — split positioning and animation across
**two** elements: outer div takes `refs.setFloating` + `floatingStyles`, inner div
owns the entry animation. On the same element the scale transform overwrites the
positioning transform. Compute `transformOrigin` from `placement` (`getTransformOrigin`,
`utils/floatingOrigin.ts`). Anchor via a `useState` element,
not a ref object, and pass it at render time (gotcha 13).

**Toggle buttons** — drive the visual from an `isPressed` selector, not a fixed
colour: idle `text-slate-400` + hover accent, active `bg-{accent}-50
text-{accent}` (plus `fill-` when the icon has a body). Toast wording must match
the action actually taken. Always set `aria-pressed` — except on a button that opens a window or a panel, which says
`aria-expanded` instead (the act's «Struttura della norma», R3b).

**Two flavours of pop-up** — *Peek* (header, scrollable body, composer; ~360px,
page-themed) when the surface lists or edits content; *action bar* (thin dark
slate, 2-4 icon buttons with 1px dividers, no chrome) when it only performs
actions. Both use the outer/inner split above.

**Sticky filter rows** — `sticky top-0` alone lets content scroll through. Give
the row an opaque background matching the panel, bleed it edge-to-edge with
negative margins matching the parent padding, add `border-b border-current/10`,
and raise it to `z-20`. A row that pins to the page's top uses
`top-[var(--phone-bar-offset,0px)]` (with `transition-[top]`, still under reduced
motion), or on a phone it pins under the bar at the top (see «The phone's bar»).

**Stacking** — use the bands in `constants/zIndex.ts` (`pinnedBar` 35, `sidebar` 50, `lesson` 70 — Gymnasium's lesson over the shell —, `dock` 80 — the bar of practices —,
overlay band 1000+), never a bare literal. See gotcha 22 before assuming a
z-index will be honoured. An overlay above `findWindow` (110) that covers the
workspace carries `aria-modal="true"` (a real modal dialog) or `data-find-overlay`,
or Cmd/Ctrl+F opens the find window hidden under it.

**Beating inline `style="..."` without `!important`** — when markup you don't
control ships inline styles (e.g. `useArticleMarkers` emits
`<mark style="background-color:hsl(var(--hl-yellow-bg))">`), first try
**redefining the CSS variable in a narrower scope** so the inline `hsl(var(--…))`
resolves differently. Only if the inline style references no variable, fall back
to a single narrowly-scoped `!important` with a comment justifying why every
other route fails.

## Markers and touch

**Colour markers** — for a list mirroring something already coloured in the
article body, use a 4px stripe down the card's leading edge rather than
re-applying a saturated background behind the text.

**Mobile-first** — interactive controls keep a 44px touch target on mobile.
`TOUCH_TARGET_RESPONSIVE` in `constants/interactions.ts` covers the height only
(`min-h-[44px] md:min-h-0`); icon-only buttons need the width too, so they carry
`min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0` explicitly. The pages in the
planner's shape keep 44 px at every width instead: the planner, and the dossier's
page since S7c (`dossierStyles.ts`: `ROW_REMOVE` on an `IconButton size="lg"` for a row's removal). A text field or a select is at least 16 px below
`md` (`FIELD_TEXT`, `text-[length:max(1rem,16px)] md:text-sm`, in `constants/interactions.ts`):
Safari on an iPhone zooms the page into a field under 16 px as it takes the focus, and
`text-base` is not enough — the text size «piccolo» makes 1 rem 14 px. `ui/Input` and
`ui/FormSelect` carry it, and so do the searches of «Le mie schede» and of the Cronologia, the
planner's `FIELD` (its tasks' fields, the dossier's search since S7c)
(`ui/__tests__/fieldText.test.tsx`), the search page's field and the palette's fields (its box
is `max(1.125rem,16px)`); about sixty fields written by hand do not yet (the find
window, the index filter, the case-law filters, the dossier pickers,
the notes): a field written by hand takes it, and a `text-*` class after it in `cn` undoes it.
