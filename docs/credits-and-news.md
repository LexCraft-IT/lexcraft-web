# Credits of the sources and the version's news

## The credits

**The credits** (C1, 19 Oct 2026): `data/credits.ts` is the one source of truth for a source's
licence, its conditions and its line of attribution — one typed entry per source (`id`, `group`,
`name`, `holder`, `uses`, `terms`, `attribution`, `sourceUrl`, `licenceUrl?`, `verified`), read by id
with `getCredit` and linked with `creditHref` (`/crediti#<id>`). **No screen writes a licence or an
attribution by hand**: a new one reads its entry. Those that predate the file still do, until C2 and
after move them to it: the Corte costituzionale's PDF (`decisionPdf.ts`: `LICENCE_URIS`, `licenceLine`,
the footer's «Fonte: … · licenza …»), `DecisionView`'s footer, `EuCaseLawBlock`'s «Fonte: EUR-Lex / …»,
`CitationPreviewPopup`'s «Fonte: Normattiva», `RassegnaPassage`'s Massimario line. The first screen to read its
entry is the line under the Corte costituzionale's massime (`CorteCostMassimeBlock`). The `attribution` lines are legal text the owners approved, copied verbatim
(`credits.test.ts` holds each; never restyle one, as for root rule 23); `uses` and `terms` come only
from the conditions read on each source's page and the owners' table, and a source enters only once
its conditions are clear (today group A: Normattiva, EUR-Lex, Corte costituzionale, Cassazione,
giustizia amministrativa, Senato, CONSOB, CeRDEF; and EB Garamond, Inter and Geist Mono — the
`geist` entry —, OFL-1.1 as their `@fontsource-variable` packages say: the test reads the packages, and fails
when `main.tsx` loads a typeface no entry covers). Normattiva carries the site's
conditions, never the open data's CC BY 4.0; the Corte costituzionale «CC BY-SA 3.0» with no version.
`/crediti` is `pages/CreditsPage`: public (outside `ProtectedRoute`), a page to consult in the frame's whole width
(U1d): the opening at a reading measure, then from 1024 px an index «In questa pagina» (`nav`, 220 px, sticky,
`aria-current="location"` on the group being read, from the scroll — `creditsIndex.ts`'s `groupAt`: the last section
past 30 % of the window, the last at the page's end; a group an address or the index reached stays marked while the
page stays there (`groupOf`: `/crediti#cerdef` marks «Autorità e registri», not the last group the page's end would);
marked by weight and a bar, not a tint alone; the same item pressed again goes there again) beside the sources, on a
phone rows that wrap, every group in sight, the bar under the place being read (`min-w-0`, or the grid item widens
the page); a section per group
(`CREDIT_GROUPS`, its `id` the group's, `/crediti#giurisprudenza`), the entries as cards of equal height, two a row
from 1280 px; an `article` per entry whose `id` is the anchor — the page scrolls to the address's
fragment and focuses the entry, since the router renders after the browser looked for it —, external
links in a new tab with `rel="noopener noreferrer"`, every text breaking anywhere rather than widen a
phone's page. Reached from the login's foot and the user menu's «Crediti».

## The version's news

**The version's news** (R1, 21 Oct 2026): `ui/ChangelogNotification` (mounted by `Layout`) toasts «Novità in
vX.Y.Z» when `/version` names a version this browser has not seen (`useVersionCheck`, the last one kept in
`localStorage`; nothing on a first visit), and «Vedi» opens the notes for the people who use LexCraft, which
are the web's own: `content/novita/<X.Y.Z>.md`, one per release, the Italian note of the GitHub release
without its title, read by `content/novita/releaseNotes.ts` (`newsSince`: the new version, and the versions
with a note skipped since the last visit, the newest first; one version under the title «Novità in vX.Y.Z»,
several under «Novità dalla tua ultima visita», each headed «Versione X.Y.Z»; a version with no note says
«Correzioni e miglioramenti»). The component stays mounted, so the toast and the window leave with their
motion, and once they go the focus returns to where it was before it entered the toast, or, when it came from the body (a click on «Vedi»), to `Layout`'s `<main>` (`utils/focusPage.ts`: focusable only while it holds it — a `tabindex` it kept would make every click on the page focus it); a screen reader
hears «Novità in vX.Y.Z» from a status region drawn from the first render. The number comes from the server
and the note from the bundle, so the version is marked seen only when the bundle has its note
(`hasReleaseNote`): a tab opened before a deploy shows «Correzioni e miglioramenti», and after a reload the
real note. A note is the GitHub release's text word for word. `/version` gives the number only: its `changelog` comes from
`git log`, which the production image does not carry, so it is always empty there (the technical panel in
Impostazioni still lists it). A note is plain Markdown and only this much: a bold line heads a group, `- `
an item, `**bold**`, `*italic*`, `` `code` ``, drawn as React text (no HTML, no links, no `#` heading, no
numbered list). The release pull request adds the note with `version.txt` (`docs/git-workflow.md`): the
core's `scripts/ci/check_release_note.sh` («Repository tooling») fails when `version.txt` names a version
with no note, and `releaseNotes.test.ts` fails on a file not named after a version, on a `#` heading or a
numbered list, and on «Brocardi» in a note, which writes «una fonte esterna di dottrina».
