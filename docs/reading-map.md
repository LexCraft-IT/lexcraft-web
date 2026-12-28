# What the app is, by surface

## The name on screen

MERL-T integration across server and web (routes, gates, guards, surfaces, slice history): `docs/merlt/claude-notes.md`.

**The name** (D-157, D-120): what a user reads (text, `aria-label`, `title`, placeholders, messages, exported text)
says «LexCraft»; the code, comments, browser keys and `vlx-` classes may keep «VisuaLex»; the MCP server's name in
commands is `lexcraft-web` (`SERVER_NAME`). Still «VisuaLex» on screen only where the guard's list
says why (the dossier publication warning, to confirm; two admin pages of MERL-T's ingestion, naming `visualex_tree`),
and in past release notes. `src/lexcraft.guard.test.ts` refuses «VisuaLex» on a line that is not a comment, outside its list.

## Where each function lives

**Where each function lives** (G-775, «una funzione per ciascuno»): `src/config/surfaces.ts` says for every function
whether it is on the web, in the desktop app or both (`full`, `read`, `note`, `absent`), and its addresses. **Every new
function enters that table first.** The router (`layout/SurfaceGate`, around the layout's outlet), the sidebar's
entries, ⌘K and the Scrivania (`useShownHere` in `hooks/useSurface.ts`) read it; a page that draws `read` or `note`
asks `useFeaturePresence`; the surface is the
local server's answer to `/local/online` (`useInDesktopApp`), never another signal; while it is unknown the gate draws
nothing for a function that differs between them, for at most `SURFACE_WAIT_MS`. `config/surfaces.test.ts` refuses a
page of `App.tsx` that no function names and a page behind `WorkRoute` shown on the web; the sidebar's test an entry
drawn where the table says no. Today (G-775, G-776): the web is the community's and study's — the search, the Forum,
Learn, Labs; the practices (dossiers di lavoro), Work's Agenda and gestionale, «Analizza documento», the Pseudonimizzatore
and the practices' graph are the app's, and the app keeps no dossier di studio and no Learn (its pages say it is on the
web). Where Work's Agenda is not (the web) there is no section `opus`: since T200 the sections are the Forum and Learn
(Labs for a development account), the search lives in the top bar's field and ⌘K, and a stored `opus` (the old «Ricerca»)
goes to the Forum (`sectionsOn`, `tabOrderOn`, `firstSectionOn` in `features/sections/sections.ts`, `useSection`); the store keeps only the kinds of dossier this surface shows (`dossiersOfThisSurface`
over `dossierKindShownOn`), the others stay on the server untouched, and the kind choice is drawn only where both are.

## Folders

- `store/useAppStore.ts` — Zustand + Immer, the single global store.
- `types/index.ts` — shared types. `services/` — one file per backend entity.
- `components/features/` — `search`, `workspace`, `dossier`,
  `bulletin` (the Forum, which absorbed «Ambienti»), `history`, `ownNotes` (one's own notes searched, search.md), `compare`, `settings`, `studia` (Learn,
  once VisuaLex Gymnasium: the study cards, see learn-cards.md), `documents` (documents.md) and `decisions` (decisions.md).

## A new component, and the files that matter

## Common Patterns

**New frontend component** — compose the `ui/` primitives and the interaction
constants; import types from `types/index.ts`; reach state through
`useAppStore()`; Tailwind v4 for styling.

## Critical Files

Breaking one of these breaks the product. Read before editing.

**Frontend core** — `store/useAppStore.ts` · `types/index.ts` · `services/api.ts` ·
`services/legalFetch.ts` · `utils/normaKeys.ts` · `utils/articleIds.ts` · `utils/articleSuffixes.ts` ·
`utils/articleStructure.ts` · `utils/articleRender.ts` ·
`utils/articleAnnotations.ts` · `utils/dateUtils.ts` ·
`utils/normaMeta.ts` · `utils/articleFetchCache.ts` · `utils/actUrn.ts` ·
`utils/readingBackStack.ts` · `hooks/useAnnexNavigation.ts` ·
`hooks/useIsDesktop.ts` · `constants/zIndex.ts` · `constants/interactions.ts`.

**Frontend features** — each of these folders was split out of a monolith and is
meant to stay split; add new features as new files, not inside the shells:
