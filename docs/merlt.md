# Development mode, MERL-T consent and hub

## The development mode

`features/devMode/` — the per-user **development mode**: `useDevMode()` (the effective flag) and
`DevRoute` (a route element: without the mode, `<Navigate to="/" replace />`; while `useAuth` is
still loading it draws nothing, so a reload on a development address is not mistaken for the mode
being off). The administrator enables an account (`dev_mode_allowed`, a checkbox in `AdminPage`);
the account switches the mode in Impostazioni («Modalità sviluppo», only for an enabled account;
`dev_mode`, stored on the server, so it follows the user across devices). `useAuth` exposes
`canUseDevMode`, `devMode` (`dev_mode_allowed && dev_mode`) and `setDevMode(enabled)`, which calls
`PUT /auth/dev-mode`, makes the answer the shared `/auth/me` and publishes it
(`services/authEvents.ts`), so every mounted `useAuth` — the sidebar, an article, a route guard —
follows at once, with no reload. **The mode hides and never grants:** it is drawn in the sidebar
(the Academia section, whose «Assistente» and «Grafo» sit on top of their `VITE_FEATURE_MERLT*`
flags), on the MERL-T routes, and on an article (the `article_sidebar` graph rail, `AskMerltEntry`,
the selection popup's «Segnala come citazione» and `MissedCitationReporter`, all gated in
`ArticleTabContent`, on top of the consent gates); the server's guards stay the real barrier.
Not behind it: the RLCF trackers and the consent screen (collection is the owner's separate
decision), the Massimario's panel (no plugin, see «Giurisprudenza»), `article_content_after`, `global` and the
implicit citation feedback on a click. The citation preview's feedback bar (✓ / ✗ / correct) is a
citation report, and is behind it. The mode is unrelated to the Q&A view's own `useQaDevMode`
(a local toggle for the pipeline trace).

## The consent

`features/merlt/consent/` and `features/merlt/privacy/` — the MERL-T consent (spec
`docs/superpowers/specs/2026-10-13-merlt-data-protection-design.md`). The server is its only
record (`ConsentContext`, nothing in the browser: until it answers, `canTrack` is false). It is read through
`consentRead.ts` (`readMerltConsent`): one `GET /api/merlt/consent` shared by the mounts that ask while it travels
(StrictMode's second effect, a provider mounted again), and none after a server without MERL-T answered 404
`merlt_disabled`, which reads as `DISABLED_CONSENT` for the life of the page; any other failure is an error, asked
again by the next mount; `useAuth`'s logout drops a read on its way and forgets the «without MERL-T» answer
(`clearConsentRead`). A level
counts only under the current version of the MERL-T notice (`INFORMATIVA_MERLT`, a text
administrators edit as new versions in «Testi di Learn»); `ConsentScreen`, in the `global`
slot, asks it once as the app loads when it is unanswered — the first entry, then only a new
version — and cannot be dismissed («Nessuna raccolta» is one of its three choices). No prompt
during work: no banner, no teaser. `ConsentChoiceModal` is the one place a level is chosen (the
notice in full as `TextParagraphs`, the three levels of `levels.ts`, the notice's checkbox for
«Base» and «Completo»); `ConsentDialog` is it on request, `RevokeConsentDialog` revokes with or
without erasing. Impostazioni › «Dati MERL-T» (`MerltDataSection`): the state, «Cambia scelta»,
the notice, «Scarica i miei dati», «Elimina i miei dati MERL-T», «Revoca il consenso». The
welcome tour waits for the screen (`Layout`). The Forum's events carry the environment, never
its author, and an annotation event never carries the note's words (the owner, 18 October 2026, «c»).

## The hub and the graph's page

`features/merlt/hub/` and `pages/MerltHubPage.tsx` — Academia's «Assistente», consent first (S7b). With the
consent «Nessuno» the page opens on `ConsentFirst` («Attiva MERL-T»: what MERL-T does, «Che cosa raccoglie» at each
level — `levels.ts`'s summaries, rendered from it, never a shorter list —, «Scegli il consenso» → `ConsentDialog`),
only where a consent can be given: with no notice (a server answering 404 `merlt_disabled`, or none published) the
dialog would show nothing, so `ConsentUnavailable` says «MERL-T non è attivo su questo server»; a read that failed
says so, with «Riprova». The cards' gated actions follow the same `ConsentGate` (`hubStyles.ts`). Then four cards of equal height (`HubCard`: a serif
title, the text, one action at its foot): Q&A, «Valida proposte», «Grafo giuridico» (only with the graph's flag),
«I miei contributi». An action that needs more consent is `HubAction`'s `gated`, its words («Serve il consenso
base», «… completo», or «Non attivo su questo server», «Consenso non letto») on an `aria-disabled` button still in
the Tab order, never a badge, and none while the consent is being read; the level is named as `levels.ts` names it
(«Nessuna raccolta»); a source the card cannot reach is said in its text; an
action is a `Link` or a `button`, never a button inside a link. The consent and the profile (`ConsentCard`,
`ProfileCard`, unchanged in what they do: change, revoke, the ladder, the vote's weight) open one at a time from a
row of links at the foot («Consenso e privacy · Base», «Il tuo profilo»). The ops cards stay for administrators.
Tokens in `hub/hubStyles.ts` (44 px, no text under 12 px). On `/labs/grafo` (`GraphExplorerPage`) the deliberation
column is a rail while the graph is empty — no centre, no node or relation chosen, no question — opened by hand
from the rail or by whatever fills it, and open from then on (not stored: the stored preference is the user's
collapse); on a phone the «Dibattito» button sits over the home bar (`env(safe-area-inset-bottom)`), the truncation
chip over it, and the frame keeps the canvas tall — no line under the title, the slice's tools as icons beside it. `features/merlt/academiaTokens.test.ts`
reads every MERL-T file and fails on a `text-[Npx]` under 12 or a hand-written `blue-`, `indigo-`, `purple-` or
`violet-` (not the canvas's labels, `graphStyles.ts`'s `labelFontSize`, which scale with the graph's zoom).
