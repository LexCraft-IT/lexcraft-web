# Routing, lazy pages and old addresses

## Pages loaded with their route

`App.tsx` — routing. **Pages loaded with their route** (P1): Dossier, the Forum and its Community, Opus (its frame
and views in one fetch), «Analizza documento», the Cronologia, «Crediti» and «Collega la tua IA» are `lazy` routes,
as Gymnasium's, Academia's and the admin's were. Their modules are listed once in `pageCode.ts` (`PAGE_CODE`), which the routes,
the sidebar's entries (`preparePage`, as an entry is pointed at, touched or focused), the section switcher
(`SECTION_HOME_CODE`) and `main.tsx` (the address opened, fetched beside the sign-in check) share;
`pageCode.test.ts` refuses a static import of any of these pages by any path, and of a folder index that would
re-export one. Ricerca, the sign-in page, a
decision's address (`DecisionAddress`), `/connect` and «Pagina non trovata» stay in the first chunk. An address
opened directly fetches its lazy
page's code beside the first chunk, not after it: the build (`routePreload` in `vite.config.ts`, over
`ROUTE_PAGES`, which `pageCode.test.ts` keeps in step with `PAGE_CODE` and in the order of its prefixes) writes each
page's chunks into `assets/route-preload-<hash>.js` (~1.9 KB, outside the first chunk), which `index.html` loads
`async` and which adds a `modulepreload` for the address opened and no other. A file, not an inline script: the
ingress's Content-Security-Policy allows scripts from 'self' only (as `theme-boot.js`). Its name carries its hash,
so an `index.html` always names its own build's map and a cached older one is never asked for.
Inside the layout the lazy pages wait in `RoutePage` (`components/layout/RouteBoundary.tsx`, around `Layout`'s
outlet): a boundary on screen from the first draw, with nothing in the page's place, so nothing stays once it is
there, and a navigation keeps the screen it leaves until the new page is ready (the router renders it in a
transition; a boundary mounted with the new page would show its fallback at once). «Crediti», outside the layout,
has no `Suspense` above it: it suspends the root, so opened by its address the splash of `index.html` stays until it
is there, and moved to from the app the router's transition keeps the screen it leaves. The phone's bar names
nothing while nothing is drawn (`usePageTitleInView`), and names the page if it then draws no `h1` (the error). A
page whose code cannot be fetched, or that fails in use, keeps the layout and says «Si è verificato un errore.» with
«Riprova», which reloads (the one mend for a file a deploy removed); any new navigation draws the page again (`useLocation().key`: the same address with another query, or its
entry chosen again, included).

## Addresses in the signed-in layout

In the signed-in layout: `/` (search), `/pratiche` (the dossiers, «Pratiche» on screen since LC60; `/dossier` and
everything under it is an old address, `MovedTo` keeps its query and anchor), `/work` (the planner, below: `OpusPage`
over `scadenziario`, `prossimi`, `ingresso` and `cestino`; `/work` redirects to `scadenziario`; LC48: `/work/oggi` and
`/work/anonimizzatore` are old addresses, `MovedTo` sends them to `/work/scadenziario` and `/work/pseudonimizzatore`), `/learn` (Learn: learn-cards.md, learn-courses.md, learn-review.md, learn-progress.md).

## The other addresses

Then `/history`, `/forum` («Dossier pubblici»; `/environments`, the page «Ambienti» was, redirects there keeping an old
share link's `?import=`), `/forum/community`, `/forum/community/passaggi` (T212) and `/forum/community/:threadId` («Community», `ForumCommunityPage`: the
discussions of the community and one of them open, see forum.md), `/documents` (documents.md), `/collega-app` (connections.md).

## Decisions, MERL-T and the old addresses

`/sentenze` and
`/sentenze/:corte/:numero/:anno` (both `DecisionAddress`: they redirect to `/`, a decision
address queues the decision for the search space to open in a practice; `/sentenze` alone and an
address that does not parse both open the palette, and only the address that does not parse
says why, in the error toast (`pushSyncError`); the addresses stay the contract with LibreLex
and the graph), then the MERL-T pages `/labs` (the hub), `/labs/contribuisci`, `/labs/valida` and
`/labs/grafo`, and a 404 for
anything else. **The old addresses** (D-235) redirect, with `replace`, keeping the rest of the path, the query
(`?import=`) and the anchor: `/opus/*` → `/work/*`, `/studia/*` → `/learn/*`, `/merlt/*` → `/labs/*`, `/grafo` →
`/labs/grafo`, `/merlt/qa` and `/merlt/chiedi` → `/labs/grafo` (`MovedTo` in `App.tsx`, one route per old prefix,
no guard of its own: the new address keeps `DevRoute` and the Studia switch). Kept for good: bookmarks, shared links
and the server's course notices (`/studia/percorsi`, `apps/server/src/routes/lingoCorsi.ts`) still carry them. Only
the redirects write an old address (`oldAddresses.guard.test.ts`); the server's paths (`/api/merlt/…`) and the code's
names (folders, components, `SectionId`, browser keys) keep theirs. The MERL-T routes are always registered, each inside `DevRoute`: without the
development mode (below) the address redirects to `/`. `VITE_FEATURE_MERLT`
and `VITE_FEATURE_MERLT_GRAPH` decide the Sidebar's «Assistente» and «Grafo»
entries and whether a page says it is unavailable.
