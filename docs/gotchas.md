# Gotchas, in full

9. **Article id formatting (`-bis` / `-ter`)** — the tree API and the scraper
   disagree (`"1-bis"` vs `"1 bis"`). Server-side both are now canonicalised
   through `normalize_article_key` (`services/akn_parser.py`), which reads the
   ordinal from `tools/article_suffixes.py` and falls back to "any alphabetic
   tail" for anything that table does not list — Normattiva goes well past
   `decies` ("2409 octiesdecies" c.c.). On the frontend the tolerant
   `findArticleByNormalizedId` is still required: a naive `===` silently misses
   and falls back to the first article. Always use it, then canonicalise with
   `getUniqueArticleId(match)` before storing in state. The accepted forms now
   include the dotted sub-number (`270-bis.1`, `171-octies.1`), the slash
   (`314/2`) and multi-token ordinals (`135-sex-decies`), on both the server
   normaliser and the archive (`tools/archivio-normativo/archivio_normativo/hierarchy.py`).
   The web's comparisons go through `normalizeArticleId` (`utils/treeUtils.ts`, never a
   key that is stored or sent), which joins a two-word ordinal the table holds joined, as
   the API's `comparable_article_key` does («135 sex decies», «135sexdecies» and
   «135-sexdecies» are one: the dossier's row of that article had no title, since
   `/fetch_rubriche` keys it `135-sex-decies`), and puts the dash in a suffix written
   against its number («2bis»). `TreeViewPanel`'s private copy is gone: do not make another.
10. **Popover positioning vs entry animation** — floating-ui positions with an
    inline `transform`; an `animate-in zoom-in-95` on the *same* element
    overwrites it and the popover flies from (0,0). Split across two elements.
11. **`set-state-in-effect`** — prefer deriving the value during render over
    silencing the rule. Silence only for effects synchronising with an external
    signal *and* mutating external state in the same transaction, and always
    leave the justification on the disable line.
12. **A practice and its windows have no pin** — the old tab pin only suppressed
    bring-to-front, which contradicted the word "pin", and the floating tabs it
    belonged to are gone: a practice is a table and its windows are placed by
    `besideLayout`, not dragged and raised. Don't reintroduce without a product
    reason. `Dossier.isPinned` is unrelated and stays.
13. **Popover first paint at (0,0)** — floating-ui computes position
    asynchronously. Registering the reference in a layout effect leaves the first
    paint uncoordinated. For DOM anchors pass
    `useFloating({ elements: { reference: anchorEl } })` at render time. For
    **virtual** elements that path throws, so use `refs.setPositionReference()`
    plus `visibility: isPositioned ? 'visible' : 'hidden'`.
14. **StrictMode double-invoke + multi-step store actions** — an effect issuing
    two separate mutations runs both twice against the same closure value.
    Collapse them into one atomic store action (`drainNextSearch` is the
    canonical example) so the second invocation finds the precondition already
    satisfied and no-ops.
15. **Dossier "apri tutte le norme"** — `triggerSearch` overwrites the trigger, so
    a loop keeps only the last. The flow queues params and drains them one at a
    time; each carries `tabLabel` (cosmetic) and `targetPracticeId` (load-bearing —
    names the practice every search lands in, and keeps a reveal off the queue).
    The destination practice is created synchronously before `navigate('/')`
    (`searchesIntoOnePractice`, which passes its id on every search). Without
    `targetPracticeId` the results land in whichever practice is active when each
    arrives. Neither travels with the search, nor does `besideId` or `filters`: the request's
    body is `searchRequestBody(params)` (`utils/searchRequest.ts`), the norm's fields by
    name. A label is a dossier's, a practice's or a dropped file's name, often a client's
    (G-621, G-678); `SearchPanel.practice.test.tsx` checks the body.
16. **Capture the selection rect eagerly** — before `hidePopup()` /
    `removeAllRanges()`, because the selection is gone immediately after. The rect
    travels through `onAddNote(text, startOffset, rect)`.
17. **Every user-owned slice is server-backed** — every create/update/delete must
    round-trip the backend. The canonical regressions were `importDossier` and
    `applyEnvironment` (since removed), which pushed a local `uuidv4()` into the store; the UI
    looked fine until the first `addItem` 404'd on a ghost entity. Creation goes
    through `service.create()` first so the store holds server ids; mutations are
    optimistic + sync + revert. The one deliberate
    exception is the practices (spec D6): UI state, browser-only, saved in
    localStorage and never sent to the server.
18. **Never silently swallow errors in load paths** — `.catch(() => [])` in
    `fetchUserData` once hid a backend restart behind an empty UI for a whole
    session. Log with context before any fallback.
19. **Atomic usage counters** — `usageCount` bumps go through `POST /:id/use`
    (`increment: 1`), never a read-modify-write PUT. Client pattern: bump locally
    for instant feedback, then fire-and-forget `service.use(id)`; the next
    `fetchUserData` is the source of truth.
20. **SuggestionItem payloads are server-trusted, except a dossier's entries** —
    the `take` handler trusts the stored shape, so any rename must happen before
    storage. That is why the alias Rename path is deferred; Replace and Skip cover
    the flows. A dossier proposal is the exception: the server rebuilds each entry from
    closed values when it is stored and when it is taken
    (`apps/server/src/utils/suggestionEntries.ts`: a norm of a known act type, a decision
    through the item schema) and, if any is not accepted, refuses the whole proposal with an
    Italian 400 naming the entry and the field, and applies nothing.
21. **`sourceSuggestionId` + `originalAuthorId` are the attribution contract** —
    never mutate or filter them out. If a row has an author, the UI shows the
    `AttributionChip`; a deleted author renders "@utente-rimosso" by design.
22. **A z-index is inert on a `static` element, and `backdrop-filter` traps its
    descendants.** The sidebar was `lg:static` with `z-50` (never applied) *and*
    `backdrop-blur-xl`, which creates a stacking context — so its hover tooltips
    could not escape it no matter how high their own z-index went, and page
    content painted over them. Before reaching for a bigger number, check that the
    element is positioned and that no ancestor sets `backdrop-filter`, `filter`,
    `transform`, `opacity < 1` or `isolation`. Fix the ancestor or portal out;
    raising the child's value does nothing.
    The sidebar's navigation scrolls on its own in a low window (`overflow-y-auto`, which clips what hangs
    out of it) and the document never scrolls (`Layout`'s root is `h-app overflow-hidden`: `index.css`'s utility, `100dvh` with a `100vh` fallback; the practice row's columns are `h-app-row`, that less the content area's 4 rem of padding and the search page's field, `--search-bar-height`), so its
    labels are portalled to the body (`SidebarTooltip`), placed from the control's rectangle; they show
    for a mouse pointer and on keyboard focus-visible (never after a tap or a click), and go with Esc, a scroll
    or a resize.


26. **A portal escapes `hidden md:block`, so a CSS breakpoint cannot gate it.**
    `display: none` hides descendants, but a portal re-parents to `document.body`
    and leaves the hidden subtree behind — the desktop renderer would surface its
    window on a phone, next to the mobile one. Anything portalled that exists in
    only one breakpoint needs a real viewport check (`useIsDesktop`), not a
    wrapper class. Conversely, a non-portalled `fixed` element inside a
    transformed ancestor is positioned against *that ancestor*, not the viewport
    (see gotcha 22) — which is why the structure window portals at all. The practice
    is the standing example: `SearchPanel` mounts `ReadingRow` (the table and the
    windows beside it) on the desktop and `PracticePhoneView` below `md`, one of the
    two by `useIsDesktop`, never both under a CSS class; the phone's reader is
    `phoneReader` state, not a hidden copy of a window.

27. **A store flag only opens a modal that is actually mounted.** `AliasManager`
    and the palette used to render inside `SearchPanel`, so `aliasManagerOpen` and
    ⌘K were inert on `/dossier`, `/history` or any route that is not the search page —
    the flag flipped and nothing appeared until the reader came back to `/`. The palette,
    `QuickNormsManager` and `AliasManager` then lived in `Layout` (`GlobalSearch`); since
    LC84 they are parts of the Impostazioni page, a route, and need no flag at all. What the palette opens
    lands in the practices, which only `/` draws: `useSearchActions` navigates there.
    Before adding a global-looking "open X" button, check where X is mounted.

29. **A Tailwind class whose token is undeclared fails in total silence.**
    `apps/web/tailwind.config.js` is a v3-style config and Tailwind v4 never
    loads it — there is no `@config` in `src/index.css`. Every
    `primary-<number>` class the app wrote therefore generated no CSS at all:
    568 of them across 60 files, including 38 buttons carrying `text-white` on
    a `bg-primary-600` that painted nothing, and the
    `focus-visible:ring-primary-500` this file prescribes for accessibility.
    No build error, no lint warning, no visual difference from a typo. The
    scale now lives in the `@theme` block of `index.css`, which is the only
    place v4 reads; `src/theme.test.ts` compiles the real stylesheet and fails
    if a step stops resolving. **`--color-primary` and `--color-primary-500`
    are different tokens** — `bg-primary` (213 uses) comes from the first and
    must keep working. Everything else the config declares — `font-sans`,
    `shadow-glow`, `animate-shimmer` — is still inert.
    The entrance classes of `tailwindcss-animate` (`animate-in`, `fade-in`,
    `zoom-in-95`, `slide-in-from-*`; 33 uses in 25 files) were inert the same
    way — no plugin was ever installed — until 18 October 2026: they are now
    `@utility` rules at the end of `index.css` that move with the individual
    `translate` and `scale` properties, so they compose with floating-ui's
    positioning `transform` instead of replacing it (gotcha 10), last at
    most 200 ms and fill `backwards` only (each `slide-in-from-*` writes both axes: the offsets are
    inherited custom properties, and an error box sliding from the top inside a panel that slid from
    the side came in on the diagonal): a `both` fill keeps the element a
    containing block and a stacking context after the entrance (gotcha 22). `theme.test.ts` checks they generate CSS. The palette is
    «Pietra» (D-156, LexCraft's design system): `slate`, `gray`,
    `zinc`, `neutral` are aliases of `ink` (warm grey), `blue`, `indigo`, `primary-<n>` of
    `toga` (warm ink; `.dark` redefines its action, focus and tint steps); motion curves for Framer Motion live in `lib/motion.ts`.
    A `dark:` variant `@apply`'d inside a pseudo-element's rule is just as silent:
    it compiles to `::-webkit-scrollbar-thumb:where(.dark, .dark *)`, which the
    browser drops (until 19 October 2026 every dark scrollbar kept its light
    thumb). Write the dark scope before the pseudo-element,
    `:where(.dark, .dark *)::…`, as `index.css` does; `theme.test.ts` checks it.
    A short sideways row of controls on a phone draws no bar at all (`HIDDEN_SCROLLBAR` in
    `constants/interactions.ts`, both engines; a swipe, the trackpad and focus still scroll it): the
    subject chips' row still showed a light one in dark mode on the owner's pass, 19 October 2026. Such a row is
  `relative`: an absolute piece inside it (a card's `sr-only` words) takes the nearest positioned box as its own, and
  beyond the row the row clips nothing — «Oggi»'s strip of subjects made the whole page scroll sideways to its last
  card's `sr-only` (1316 px at 390, G8b); and a grid that holds one declares its column (`grid-cols-1`, a
  `minmax(0,1fr)`), or its implicit track grows to the row's full width. `studia/phoneWidth.test.ts` reads Gymnasium
  for both.

30. **A bare `fetch` to a scraping route works in development and answers 401 in
    production.** Vite proxies those routes to the Python API with no login; the ingress
    does not. Call them through `legalFetch`. `services/__tests__/legalFetch.guard.test.ts`
    reads the route list from `vite.config.ts` and fails on a bare `fetch('/fetch_…'`.
    The list itself is the contract's (`conventions/contract/legal-paths.json`):
    `services/__tests__/legalPaths.contract.test.ts` holds Vite to it and the core's
    `infra/ingress/paths.test.mjs` holds the ingress to it. A new Python route is added
    there first, with the route, then here.

28. **Two vocabularies name the same act, and they disagree on case.**
    `constants/actTypes.ts` spells it `Regolamento UE`; the backend resolver
    answers `regolamento ue`. A `===` between the two silently produced an act
    with no name in the palette ("· n. 1689 del 2024") and skipped the step
    that collects an act's number and date. Compare case-insensitively and fall
    back to the raw value: the resolver knows 389 names against `ACT_TYPES`'
    40, so a miss is the normal case, not the exception. Same trap as
    `codice_urn` on the backend.

32. **"Vigente" is never a default, and a past text is read-only.** The status of
    a text comes from `ArticleData.validity` (what the source's page says) and
    from nothing else: `versionInfo` and `norma_data.data_versione` are what was
    ASKED for, an echo, and must never be shown as a fact ("Aggiornato al" once
    printed the typed date as if Normattiva had said it); a label built from
    them (a row's "testo al 29/12/2007", a dossier row's "Testo al …") says what
    was asked for, and only that. With no `validity` the toolbar shows no status.
    A text the source says is past, one whose window does not contain the day
    asked for, and one asked for by date or as the original that is repealed or
    whose page could not be read, takes no notes, highlights or discussions:
    `buildItemKey` has no version segment, so anything made on it would appear
    on the text in force, on the wrong words. A new surface that renders
    article text passes it through `describeVersion` and honours `readOnly`
    and `textVisible`, and asks `canCopyOrSave` (showing
    `copyBlockedReason`) and `canCite` before it copies, exports, saves or
    cites, the way `ArticleTabContent` and `DossierItemReader` do; and anything
    that caches, groups or compares texts by article adds `versionKey` to the
    item key, which has no version, and one that labels a text for another
    surface (a practice's row, a dossier row, the comparison) names its version
    (`versionTabSuffix`, `historicalItemLabel`); the banner and the chip sit
    beside the text, never in it (root rule 23).

33. **Tailwind v4's `scale-*` and `translate-*` are not `transform`.** They write the
    individual `scale` and `translate` properties, so a `transition-[…,transform,…]` list
    leaves `active:scale-[0.97]` or a `-translate-y-px` lift snapping, with no warning;
    name `scale` and `translate` (as `TRANSITION` does) or use `transition-transform`, which
    lists all four. The same split is what lets the entrance utilities (gotcha 29) compose with
    floating-ui's positioning `transform`, and what breaks them on an element that also writes
    a translate or scale class of its own (the keyframe replaces it while it runs): none does
    today. `theme.test.ts` compiles `TRANSITION` and checks its rule.

34. **`scrollIntoView` scrolls every ancestor that can scroll, `overflow: hidden` ones included.** The page's
    content scroller sits inside `Layout`'s `main` and root, both `overflow: hidden`: when the scroller is already at
    its end, `scrollIntoView({ block: 'start' })` goes on to scroll them, and the whole page — the sticky week strip of
    «Prossimi giorni» with it — slides up with no scrollbar to bring it back (seen in a headless pass at 390 and 1366
    px, 21 October 2026). To bring a block under a sticky row, scroll the scroller alone (`scrollParentOf`, then
    `scrollTo` with the row's `top` and height subtracted), as `UpcomingView` does.
35. **`Expand` opens on a change from closed to open, never on a second run of its effect.** StrictMode runs the
    effect twice at mount; a space drawn open (the case law's rows, `<Expand open>`) took the second run for an
    opening, took the focus and called `scrollIntoView`, which scrolled the panel and the page by ~95 px each time an
    article opened (F10, collaudo T166). The effect compares `open` with the value its last run saw.
