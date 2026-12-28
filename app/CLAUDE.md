# Web app — `app/`

React 19, Vite, TypeScript, Tailwind v4, Zustand. This file holds what every session in this folder
needs; the root `CLAUDE.md` holds the repository's rules. How each surface works, and why, is in
[`../docs/`](../docs/): **before you change a surface, read its file in the table below.** Paths written
`apps/server/…`, `services/…` or `docs/superpowers/…` are lexcraft-core's.

**Where detail goes.** When a file in `docs/` and the code disagree, fix the file in the same change. New
detail goes in the topic's file, or in a comment beside the code. This file takes only what every session
needs and stays under 20 KB (`scripts/ci/check_instruction_size.sh` warns).

## Commands

From this folder: `npm ci` · `npm run test -- --run [file…]` · `npm run build` (`tsc -b`, the real
type-check: a bare `tsc --noEmit` reports a false green) · `npm run lint`. UI work also needs a browser pass
on the core's stack (root `CLAUDE.md`), at 390 px and in the dark theme too. Many rules below are held by
`*.guard.test.ts` files that read the sources: run the whole suite before the first push.

## Read before you touch

| You touch | Read in `docs/` |
| --- | --- |
| a new page or function; which surface has it (web, desktop app) | `reading-map.md` |
| `App.tsx`, a route, `pageCode.ts`, an address | `routing.md` (old addresses and `/sentenze/…` are contracts) |
| sign-in, session, `/norme`, `/connect`, e-mail links | `session-and-access.md` (cookie, CSRF header, no enumeration) |
| an article's text, its parts, versions, offsets | `reading-text.md` (rule 23) |
| an article's page, toolbar, «A margine», `features/search/` | `reading-page.md` |
| notes, signs in the text, an application's passages and glosses | `annotations.md` (rule 23) |
| highlights | `highlighter.md` (rule 23) |
| «Cerca nel testo» | `find-in-text.md` |
| comparison, passage discussions, index window, going back, saved-norm check | `reading-tools.md` |
| citation links in a text (citex, `CitedText`, `citationMatcher.ts`) | `shared-utilities.md`, `decisions.md` |
| recitals («Considerando») | `reading-page.md` (no marks on them yet) |
| court decisions | `decisions.md` (rule 23; labels and addresses are contracts) |
| case law under an article, «Rassegne», «Volumi», massime | `case-law.md` |
| the practice (reading table, windows), `features/practice/` | `practice.md` |
| «Pratiche», a table bound to a dossier, «Lettura» | `practice-in-dossier.md` |
| the dossier: page, notes, trash, publication, PDF | `dossier.md` (what is published or exported) |
| adding to a dossier, import, rows, versions, `features/dossier/` | `dossier-page.md` |
| the Community, moderation, Forum profile, publishing from the app | `forum.md` (consent before a write, and before opening «Discuti») |
| published dossiers, suggestions | `forum-dossiers.md` (attribution, server-checked payloads) |
| the search field, ⌘K, one's own notes searched (`features/ownNotes/`) | `search.md` |
| page widths, `PageFrame`, top bar, full screen | `frame.md` |
| sections, sidebar, user menu, phone's bar | `sections-and-sidebar.md` |
| «Documenti», «Analizza documento», the DOCX reader and writer | `documents.md` (what may leave the browser) |
| Work: tasks / Agenda | `planner.md` (never a computed deadline) / `agenda.md` |
| `features/work/`: Contabilità, Excel, templates, editor, a practice's documents, address book | `agenda.md` (a file's preview stays in an empty sandbox) |
| a practice's page in the app («Quadro», its tabs), «Pratiche» by deadline | `dossier-page.md` |
| Learn: cards, validation, community cards, traces | `learn-cards.md` (personal-data confirmation) |
| Learn: courses, exams, the simulation | `learn-courses.md` (what is written never leaves the browser) |
| Learn: review and «Oggi» / goal, XP, «Progressi» | `learn-review.md` / `learn-progress.md` (points and level are the user's alone: never in the Forum, never a vote's weight) |
| MERL-T: development mode, consent, hub, graph page | `merlt.md` (no tracking before consent) |
| «Collega la tua IA», «Calcolatori per la tua IA» | `connections.md` (the owner's privacy sentence, word for word) |
| a source's licence or attribution, the release note (text and window) | `credits-and-news.md` (approved legal text) |
| Impostazioni, Cronologia | `settings-history-documents.md` |
| the store, `partialize`, a new slice, aliases, bookmarks | `state.md` |
| `components/ui/`, a dialog, tabs, motion | `ui-primitives.md` |
| a toast, «Annulla», Ctrl+Z | `ui-notifications.md` |
| a confirmation, popover, toggle, sticky row, select, form field | `ui-conventions.md` |
| colours, radius, shadows, typefaces | `pietra.md` |
| a new helper | `shared-utilities.md` |

Names in «» or `code` are searchable: `grep -rn "«Rassegne»" ../docs`. The reasons behind a gotcha below
are under its number in `gotchas.md`. MERL-T across server and web: the core's `docs/merlt/claude-notes.md`.

## Rules that hold everywhere

**The text of a source is a data contract (rule 23; «gotcha 23» in the comments).** The drawn text nodes spell
`article_text` minus `\n`, a decision's or a recital's projection likewise: never add, drop or change a character. A label
is CSS (`content: attr(...)`), a banner or chip stands beside the text, a space opened in the text goes
through `BlockSpace` (`data-reader-slot`) and whatever reads the text root's DOM skips it. Offsets come only
from `utils/selectionOffset.ts`, never `Selection.toString()`; where an anchor lands is decided only in
`utils/articleAnnotations.ts`. A broken anchor disappears with no error. Held by `articleRender.test.ts`,
`decisionRender.test.ts`, `anchorsContract.test.ts`: never re-record a fixture to make them pass.

**"Vigente" is never a default, and a past text is read-only** (32). A text's status comes from
`ArticleData.validity` alone. Every surface that draws article text goes through `describeVersion`
(`utils/versionDisplay.ts`) and honours `readOnly`, `textVisible`, `canCite`, `canCopyOrSave`.
`buildItemKey` has no version and must stay byte-identical everywhere (stored notes hang on it): what caches,
groups or compares texts adds `versionKey`; what copies a norm field by field copies `parte` too.

**Session and requests.** The session is an httpOnly cookie: no token is ever kept in the browser. Every
write carries `X-VisuaLex-Client: web` (axios and `legalFetch` add it; a hand-made `fetch` uses `webClientHeaders()`). Python routes go through `legalFetch`, never a bare `fetch`: that
works in development and answers 401 in production (30); a new one enters
`conventions/contract/legal-paths.json` first. A 401 ends the session (not on `/auth/me`, sign-in, sign-up);
a 403 `csrf_refused` is an error to show. The API stays on the page's origin (`/api`).

**What must not leave the browser, or be drawn unsafely.**
- A dossier's, practice's or file's name is often a client's: the body of a search is `searchRequestBody(params)`, the
  norm's fields by name, nothing else (15).
- An analysed document's text, passages and file name are never sent, only the citations found; an
  exam simulation's essay and what is written in a course module stay in this browser.
- For citations of an article, only the text's SHA-256 is posted, never the text.
- Users' and assistants' text is drawn as React text, never as HTML; links to a source are `https` only, external ones with
  `rel="noopener noreferrer"`. The ingress's CSP allows scripts from `'self'` only: no inline script.
- MERL-T tracks nothing until the server's consent answer says so (`canTrack`); an annotation event never
  carries the note's words. The development mode hides and never grants: the server's guards are the barrier.
- At sign-out nothing of a person stays: a new browser key enters `BROWSER_STORAGE` (`services/sessionEnd.ts`), a new
  in-memory cache or store is cleared in `services/userDataReset.ts`.
- Publishing asks for its consent first, with the server's words and boxes never ticked in advance; in the desktop app
  «Discuti» asks before the panel opens, since opening it already tells LexCraft which text is read.
- A decision thread's `passage.quote` may be a withdrawn passage, which the API still returns: no view draws it without
  the panel's rule (`reading-tools.md`) or the feed's `withheld`.
- Test texts of decisions are synthetic: the real ones stay in the git-ignored `utils/__fixtures__/private/`, never
  copied into a committed file.

**State.** One store (`store/useAppStore.ts`), changed only through its actions. Every user-owned slice is
server-backed (17): create through the service first, so the store holds server ids, then optimistic change,
sync, revert. `partialize` holds UI state only. The one exception is the Corpus's old practices, saved until
their riquadro is answered (`corpusPracticesPending`); what is open now is the session's (`store/readingBench.ts`).
Planner tasks and study cards are read per view, never in the store.

**Where a function lives.** `src/config/surfaces.ts` says for every function whether the web, the desktop app or
both have it: **a new function enters that table first**. «In the app» is `useInDesktopApp`, never another signal.

**Names on screen.** Users read «LexCraft»; «VisuaLex» stays in code, keys and `vlx-` classes
(`lexcraft.guard.test.ts`). A dossier of work is «pratica» on screen, `dossier` in code
(`pratiche.guard.test.ts`); in the Forum it stays «Dossier pubblici». Section ids `opus`, `gymnasium`, `academia` are
Work, Learn, Labs (folders `planner` and `work`, `studia`, `merlt`). No string may suggest that LexCraft computed a task's deadline. Copy is Italian.

**Labels, licences, addresses are written in one place.** A norm's label comes from `utils/sources/`, a
decision's from `utils/decisionLinks.ts`, both pinned to `conventions/sources/golden.json`; a licence or an
attribution from `data/credits.ts` (text the owners approved: copy, never restyle). `/sentenze/…` paths are a
contract with LibreLex and the graph. The owners' privacy sentences are copied word for word.

**Attribution.** `sourceSuggestionId` and `originalAuthorId` are never changed or filtered out (21).

**Failures are said.** No `.catch(() => [])` on a load path: log with context, then fall back (18).
Context is a status or a code: no log, toast or error carries a task's title, a client's or a file's name, or the words
searched. A failed
source is worded by `utils/sourceProblem.ts` and `ProblemNotice`; «not found» is said only when the source said so.
Health probes run every 5 minutes per visible tab and no faster (they reach the sources).

## Building UI

Compose `components/ui/` and `constants/interactions.ts`; types from `types/index.ts`. Folders that were split
out of a monolith stay split: a new feature is a new file, not more lines in the shell.

- **In the page, not over it.** What opens does so in place (`Expand`, `Collapsible`, `BlockSpace`), or grows from its
  control (`IslandSurface`); a window needs a reason.
- **Confirm only what cannot be undone or reaches other people**, naming the scope and what is not touched:
  `ConfirmDialog` / `WireConfirm` with their `origin`, never `window.confirm`. Anything else acts at once and
  offers «Annulla» (`showUndoToast`); a removal held until the notification closes goes through `store/deferredRemovals.ts`.
- **Motion** comes from `lib/motion.ts`: no spring or curve by hand, no `transition-all`; a keystroke moves nothing, a
  repeated action takes at most 200 ms; honour reduced motion.
- **Colours** are the tokens of Pietra: `primary-*` for action and focus, `slate-*` for the rest; no `blue-*`,
  `indigo-*`, `purple-*`, `violet-*`; radius and shadows from the scale; no text under 11 px (Labs: 12).
  `font-serif` for page titles and legal text, sans for lists and controls.
- **Width** is declared once on `PageFrame`; no `max-w-*` cap of a page's own.
- **Phone:** 44 px targets, icon-only buttons in width too; fields at least 16 px below `md` (`FIELD_TEXT`), or an
  iPhone zooms. A sticky row pins at `top-[var(--phone-bar-offset,0px)]` and no ancestor is `overflow: hidden`.
- **Accessibility:** `aria-pressed` on a toggle, `aria-expanded` on what opens a panel; a visible focus ring; nothing
  interactive inside `role="button"`; state never by colour alone; focus returns to what opened the thing.
- **Stacking** uses `constants/zIndex.ts`. An overlay over the workspace carries `aria-modal="true"` or
  `data-find-overlay`, or Ctrl+F and Ctrl+Z act under it.

## Look here before writing a helper

A second copy of any of these is a defect. Contracts and signatures: `shared-utilities.md`.

- Norms: `normaKeys.ts`, `articleIds.ts`, `articleSuffixes.ts` (three copies, web, API and server, change together),
  `articleParts.ts`, `normQuery.ts`, `actUrn.ts`, `searchRequest.ts`, `deepLinks.ts`, `euCitation.ts` (four
  copies change together), `sources/`, `normaMeta.ts`, `actRubriche.ts`, `normaChanges.ts`.
- Text: `articleStructure.ts`, `articleRender.ts`, `articleAnnotations.ts`, `selectionOffset.ts`,
  `highlighterRules.ts`, `findInText.ts`, `threadPassages.ts`, `articleCompare.ts`, `versionDisplay.ts`,
  `citation.ts`, `citationSpans.ts`.
- Decisions: `decisionCitationParser.ts`, `decisionCitationMatcher.ts`, `decisionLinks.ts`, `decisionText.ts`,
  `decisionFetchCache.ts`, `services/decisionService.ts`, `features/search/caseLaw/`.
- App: `dateUtils.ts` (`todayInRome`, two-digit years), `practice.ts`, `readingBackStack.ts`, `returnTo.ts`,
  `articleFetchCache.ts`, `searchFilters.ts`, `tagLabel.ts`, `floatingOrigin.ts`, `guardedStorage.ts`;
  `dossier/dossierUtils.ts`, `dossier/dossierLayout.ts`.
- Hooks and components: `useIsDesktop` / `useMediaQuery`, `useSearchActions`, `useAnnexNavigation`,
  `useForumNotifications` (the one poller), `useServiceHealth`, `useNoteEditing`, `ui/MenuButton`, `ui/Listbox`.

Other twins of the server's code, changed together: `cloze.ts`, `parseSentenzaContent`, `sources/normEntry.ts`,
`euCourts.ts`, `adminCourts.ts`.

A pattern run over a user's document reads a run of spaces in one way only: two adjacent `\s*` are quadratic and freeze
the tab (`citationMatcher.test.ts` times it; «gotcha on `euCitation.ts`» in the comments).

## Gotchas

Comments in the code cite these numbers: keep them.

9. The tree API says `1-bis`, the scraper `1 bis`: look an article up with `findArticleByNormalizedId`, never `===`, then
   store `getUniqueArticleId(match)`. Comparisons use `normalizeArticleId`, never a key that is stored or sent.
10. floating-ui positions with `transform`: position on an outer element, animate an inner one.
11. `set-state-in-effect`: derive during render; silence the rule only for an external signal, with the reason on the line.
12. A practice and its windows have no pin; do not add one. `Dossier.isPinned` is unrelated.
13. A popover first paints at (0,0): pass the anchor element at render time; for a virtual one use
    `setPositionReference()` and hide until `isPositioned`.
14. StrictMode runs an effect twice: several store changes in one effect become one atomic action (`drainNextSearch`).
15. `triggerSearch` keeps only the last call: queue the params, each with `targetPracticeId`, after creating the practice.
16. Read the selection's rectangle before `hidePopup()` or `removeAllRanges()`.
17. A slice filled with local ids looks fine until the first write answers 404: see «State».
18. A swallowed load error looks like an empty account: see «Failures are said».
19. Usage counters go through `POST /:id/use`, never a read-modify-write `PUT`.
20. `take` trusts a stored suggestion's shape, except a dossier's entries, which the server rebuilds or refuses whole: rename
    before storing.
21. Attribution fields: a deleted author shows «@utente-rimosso» by design.
22. A z-index does nothing on a `static` element, and `backdrop-filter`, `filter`, `transform`, opacity or `isolation`
    on an ancestor trap it: fix the ancestor or use a portal.
26. A portal escapes `hidden md:block`: gate it with `useIsDesktop`. A `fixed` element inside a transformed ancestor is placed
    against that ancestor.
27. A store flag opens a modal only where that modal is mounted.
28. The same act is `Regolamento UE` here and `regolamento ue` in the API: compare without case, fall back to the raw value.
29. Tailwind v4 does not read `tailwind.config.js`: a class whose token is not in `index.css`'s `@theme` paints nothing, with no
    error. `--color-primary` and `--color-primary-500` are different tokens. `dark:` applied inside a pseudo-element's
    rule is dropped too. `theme.test.ts` compiles the real sheet.
30. Bare `fetch` to a Python route: see «Session and requests».
32. Status and past texts: see the rule above.
33. v4's `scale-*` and `translate-*` are not `transform`: name `scale` and `translate` in a transition.
34. `scrollIntoView` also scrolls `overflow: hidden` ancestors and shifts the whole page: scroll the scroller alone.
35. `Expand` reacts to a change from closed to open, not to a second run of its effect.
