# Case law under an article, «Rassegne» and «Volumi»

## «Rassegne»

**«Rassegne»** (`/rassegne`, `components/features/rassegne/RassegneSearchPage`, a Corpus page; spec
`2026-11-01-rassegne-search-page`, G-404): words searched in every review of the Massimario without starting from an
article, `POST /search_rassegne` through `legalFetch` (`searchRassegne`). A form (`role="search"`, the field focused on
arrival) that asks only on submit — a corpus-wide query is not a keystroke's work — with the panel's limits read in the
browser (`searchWords`: a query past them is not sent, and the line under the field says why). The passages come newest
review first, «N passi» and the states in a polite live region; «Tutti / Civile / Penale» with their counts (buttons
with `aria-pressed` in a `group`, one Tab each) when both archives have matches — another archive keeps the list on screen
(«Aggiorno…», `refreshing`) until it answers, so the focus stays on the button pressed; «Altri passi» appends the next
page and hands the focus to the first passage it brought; a query refused in the browser is said in a `role="alert"`
line and the field takes the focus. A passage (`RassegnaResult`, an `<li>`): the panel's provenance and authors, the text opened on the
lines around the first word found (`searchExcerpt.ts`: `findWords` folds case and accents as the index does, a word's
start only, the whole word marked in `<mark>` text nodes; `excerptStart` a word boundary about a line before the longest
word searched, `anchorWord`, when it is past 80 characters — under four lines of a phone), cut at
four lines with «Leggi tutto il passo» / «Mostra meno» (`aria-expanded`), «Articoli citati» as buttons labelled by the
source convention (`articleLink`: `shortNorm(normFromUrn)`, the passage's own words when the URN names no act; opened
with `searchParamsFromAnchor` — not `normRefToSearchParams`, which reads a code's article as «1» and «10bis» as «10b» —,
`navigate('/')` then `triggerSearch`; a URN with no article is plain text), and the credit with the portal's link. The
last search and the passages loaded stay in memory for the session (`searchMemory.ts`; never the address, never
storage), so the way back from an article finds the list; `clearRassegneCache` (the logout) forgets it. No store
(`volumi: 0`) says «Le rassegne non sono ancora caricate su questa installazione.»; a 503 or no answer «Le rassegne non
sono disponibili al momento.» with «Riprova», a 429 the quota's line. No anchors, notes or highlights (G-399's Q3).
**In ⌘K** (U3, L-50): a topic (`useSearchQuery`'s `topic`, never a citation) asks `/search_rassegne` too, once the words
have stood still for 350 ms (`useRassegneForTopic`, which drops an answer that comes after the words changed), and the
group «Rassegne» under the decisions' row shows the first three passages (the review, year and volume, two lines of text)
and «Tutti i passi» with the count; no passage or no store draws nothing, a failure one line («Le rassegne non
rispondono al momento.»). A row remembers the first page (`rememberSearch`) and `GlobalSearch` opens `/rassegne`, the
passage chosen as the navigation's state by its id (shown whole and focused): the words never in an address nor in the
history. The page is drawn again on every navigation (`location.key`), so ⌘K used on it shows the new search.
**A passage into a pratica** (U3, L-51): «Aggiungi alla pratica» (`AddPassageToPratica`, on `RassegnaResult` and on the
panel's `RassegnaPassage`) opens `AddToDossierPopover` with neither a norm nor a decision — it then adds nothing and only
reports the pratica chosen — and saves the passage as a note (`addNoteToDossier`; `passageNote`: provenance, source,
text, the portal's link, the text cut with «…» at the server's 4000 UTF-16 units, the link whole, control characters
dropped). The note is plain text: the link is not clickable in the pratica nor in the PDF. The toast names the pratica
with «Apri la pratica».

**«Volumi»**, the second view of the page «Rassegne» (`RassegneVolumesPage`, a base for Luca to redraw; core spec
`2026-12-12-massimario-volumes`): the Massimario's volumes read as books. The page's two views are links with their
addresses (`RassegneViews`, a `SegmentedTabLinks`: «Cerca» `/rassegne`, «Volumi» `/rassegne/volumi`), each its own chunk
(`PAGE_CODE.rassegneVolumes`, `ROUTE_PAGES`). Three addresses, one page: `/rassegne/volumi` (`VolumesList`: every volume
by year, `POST /fetch_rassegne_volumi`), `/rassegne/volumi/<volume>` (`VolumeIndex`: parts, chapters with authors, each
chapter's «§», every line a link; `POST /fetch_rassegne_indice`) and `/rassegne/volumi/<volume>/<sezione>`
(`VolumeChapter`: the chapter that holds that section, whole; `POST /fetch_rassegne_capitolo`). The address holds the
numbers of a public volume, never words; one that is not made of numbers asks nothing. A chapter draws where it sits,
each «§» as an `h3`, each passage as one text node (never HTML, never a character changed: a test compares the text
nodes with the stored text), «Articoli citati» (`articleLink`, opening the reader as the search view does), the
decisions cited (`DecisionChip`), «Aggiungi alla pratica» (`passageOf` gives the passage the search's shape, so the note
is the same), the credit with the portal's link under every section, and «Precedente» / «Successivo» at the foot
(`nav` «Capitoli vicini»; `neighbourName` writes a section read alone as its own page does, «§ 1 …»). It opens at the passage the navigation chose (its state `{passo}`, by id: focused, in the
middle of the page, tinted), else at the section of the address when it is not the chapter's first, else at the top
with the title focused. **«Apri nel volume»** (`OpenInVolume`) on a result of the search and on a passage of the
article's panel leads there; an article opened from a chapter first makes its passage this entry's state, so the way
back finds it. What was read stays in memory for the session (`volumesMemory`: the list, the indexes, the last
`CHAPTERS_KEPT` chapters loaded — the oldest load goes first —, a chapter answering for each of its sections; `useLoaded` draws what is there without a
«loading» in between), never in storage, and `clearRassegneCache` forgets it at logout. States: «Carico…» in a polite
live region; no store «Le rassegne non sono ancora caricate su questa installazione.»; a 404 says what is not there
(the route on an older API, a volume, a chapter) with the way back; a 429 the quota's line; anything else «Le rassegne
non sono disponibili al momento.» with «Riprova». A failure's log line carries its status only, never the volume or the
section. Titles come from the API with the portal's entities decoded: nothing here unescapes.

## «Giurisprudenza» under the article

**«Giurisprudenza» under the article** (`CaseLawSection`, after the text): an accordion closed by default (state per host in
`sessionStorage`) holding the Massimario's panel (`components/features/rassegne/RassegnePanel`, a block of
the section, mounted with MERL-T on or off: it reads the Python API's own store, `POST /fetch_rassegne` through
`legalFetch`, `services/rassegneService.ts`; design `2026-10-30-rassegne-without-merlt` §3 (a), PR 2), the Cassazione's decisions that cite the article («Cassazione: citano l’articolo»), asked as the section opens
(G-739, «Sì, con la cache della sessione»; `DecisionResultList`; not offered on an act of the Union,
`isEuropeanAct`), and «Sul tema dell’articolo» in the same list (the owners, 12/12: «ne farei un tutt'uno»):
«Mostra anche queste» adds the Cassazione's decisions on the article's rubric under the first list, narrowed by the
same years and word (`yearsSource` «cassazione-tema», so the two lists' year counts do not overwrite each other), and
«Apri in una finestra» opens them as a topic search beside the article — the topic being the
article's rubric (`topic`, `getRubricText`; no rubric, no link; not on an act of the Union, nor when the
«rubric» is a notice the source wrote in its place, `isNotice`, or the text is repealed or not yet in force, nor
for a generic rubric — `GENERIC_RUBRICS` in `caseLaw/genericRubrics.ts`, «Definizioni», «Oggetto», «Ambito di
applicazione», «Entrata in vigore», «Abrogazioni», «Finalità», «Oggetto e ambito di applicazione», «Finalità e
oggetto», «Definizioni e ambito di applicazione», «Abrogazione», compared ignoring case, accents, spaces and a final
period by `isGenericRubric`: alone they would find every act's decisions),
which records the way back (`backEntry`, as a decision's link does) and opens beside the article — the
decisions on its subject, whether or not they cite it. It took the place of the
Brocardi glossary's «Sentenze su questo tema»: Brocardi is no longer a source (D-078), and its massime,
commentary, footnotes, glossary and credits are gone from every surface. On a past text the section stays. A click on a decision's estremi
opens its preview, whose «Apri accanto» opens it beside the article with the way back. Every block draws its rows with the one `CaseLawRow`
(`components/features/search/caseLaw/`: the estremi as a `DecisionLink`, the exact date else the year,
the text cut at three lines with «Mostra tutto», the source as a small label; `authorityColor` is the
one colour key) and the section's header holds the one set of controls (`CaseLawControls`): a range of
years «dal / al», a chip per year with the count of the rows loaded, the order (newest first, reversible)
and one text filter; on a phone they sit behind «Filtri». The blocks do not own a filter and no block
scrolls inside itself. The controls reach them through `CaseLawFiltersContext` (`useCaseLawFilters`;
the Massimario's panel reads the same context) and
each block reports its years back with `useReportCaseLawYears(source, counts)` — `YearCount[]`, memoised;
the section adds them up into the chips (`mergeYearCounts`; a year is «circa» when any block's count is
approximate). What a row answers to is the source's to say (`YearsOf`: a passage's
cited decisions' years — the review's year is its provenance, a Court of Justice decision's day); a row
with no year is kept only while no range is set. The year range and the text filter narrow what is
*loaded* — except for the Cassazione: its block sends the range to the archive (`anno_dal`/`anno_al`,
`DecisionResultList`'s `yearRange`; a new range starts the search again from page one, nothing is asked
before the reader presses the button) and reports the archive's own `anni` counts for every year — approximate
(«circa») in index mode, which counts before the citation re-check, exact in the text search — or, when the
archive sent none, the years of the hits loaded (the counts are kept for the query, archive and mode they
count, not for the next one if that fails; the range is clamped to 1900 – this year in Rome, and a range wholly outside
that answers «none» without a request). On the Cassazione the reversed order applies once every
decision is loaded; until then the archive's order (newest first) stands and a line says so. Filters reset
with the article.
**A State act's article has the Corte costituzionale's massime** (`CorteCostMassimeBlock`, the first list of the
section, before the Cassazione's; G-281, G-847): the Court's open-data massime that name the article, asked of
`/search_corte_cost_massime` (`services/corteCostMassimeService.ts`) with `norma_data.urn`, each a `CaseLawRow` as the
other sources' (the decision as a `DecisionLink`, its kind and day, «Norma oggetto» or «Parametro», the massima's number,
the heading chain, the text verbatim, the Court's page as the source's link, «Aggiungi al dossier»). Five are drawn, then
«Mostra altre massime»: the page loaded, then 20 at a time. The first page is kept for the session by article and role
(`utils/corteCostMassimeCache.ts`, cleared at logout), so «A margine» and the index share one request: the «Giurisprudenza»
voice says «N massime della Corte costituzionale» after a second of reading (`caseLaw/CorteCostMassimeVoice.tsx`), and the
count opens the index; none, or no answer, draws no line there. Credited with the `corte-costituzionale` entry of
`data/credits.ts` linked to `/crediti#corte-costituzionale` in a new tab (G-287: not the route's `attribuzione`,
which stays for other clients). On an article of the Costituzione (`massimeRole`, from `tipo_atto`) it shows the
massime where the article is a parameter (`ruolo: 'parametro'`), and a checkbox «Solo come norma oggetto (N)» narrows
to those where it is the provision at issue (G-376; per article, off again on the next one; not drawn when no massima has
the article at issue). Any other article shows every massima. The section's years and word narrow the massime loaded, and
the count says over how many («con i filtri, N di M caricate»); the reversed order holds once every massima is loaded.
In the desktop app not signed in, the block says so in words: the panel that signs in is the Cassazione's list's.
**The Massimario's panel** («Nelle rassegne della Cassazione») is a closed row with the article's own count and
years (every volume in the store, G-399), there only when a passage cites the article: no store, or none citing it,
draws nothing; a 404 (an API without the route) draws nothing; a 503 or no answer leaves the row alone with «Non
disponibili al momento». The section's text filter is sent to the store as `q` once it has stayed still for 350 ms
(cleared at once): `searchWords` reads the words as the API does (letters and digits, two or more, at most 8 and 200
characters; more says so and filters only the passages loaded), each the start of a word in the passage's text or
where it sits, so the store's passages are not filtered again by the text; «N passi con le parole cercate» or
«Nessun passo con le parole cercate» is said inside, the row keeping the article's count. «Rassegne di un altro
articolo» reads a reference through `/parse_query` (`readArticleReference`: one article, else it says why) and shows
that article's passages until «Torna all’articolo». The words searched never reach the console (`failureOf`), and the
session cache (`useRassegne`, keyed by the query) is cleared at logout. The paragraphs carry no anchor (rule 23 does
not bind them: Q3 unanswered). **An act of the Union has the Court of Justice's block** (`EuCaseLawBlock`, in place of the Cassazione's) for a
regulation or a directive: `utils/euCaseLaw.ts` derives the act's CELEX from the norm
(`3` + the year + `R`/`L` + the number on four digits, as the API's `sources.eu_identity` does — the norm
carries none; a pair written in `numero_atto` is not guessed at) and the plain-number article; a Treaty, or an article that is not a plain number, has no query
and the block says the list is for regulations and directives (for a regulation or a directive whose article is not
a plain number, that it is searched by simple numbers). It asks `/search_eu_case_law`
(`services/euCaseLawService.ts`, `legalFetch`) when it appears, once per act and article for the session
(`utils/euCaseLawCache.ts`, cleared at logout; only an answer is kept, so «Riprova» asks again). A row is
`CaseLawRow`: a judgment is a `DecisionLink` from its `identita` (our reader, beside, the way back, the phone's
full screen); an order or an Advocate General's opinion, which that reader does not hold, is a link to EUR-Lex by
its CELEX (`eurLexDecisionUrl`, new tab, «su EUR-Lex»; no link from a CELEX that is not a decision's). The
opinions («Conclusioni AG») are hidden, and out of the counts, until the toggle; the block says the list may be
incomplete with a link to InfoCuria's search page (its search by cited provision has no address to rely on),
credits «EUR-Lex / Ufficio delle pubblicazioni dell'UE», and holds the archive's order when the query stopped at
its 500 rows.
A topic opens a topic-search window of the practice (`openTopicSearch`; `ReadingWindow` draws
`DecisionSearchTabView`: heading «Tema: …» unless its host's title says the same (a window's bar does, `hostTitle`; the phone's reader says «Ricerca per tema»), the article when the query has one, «Solo il tema» to
drop it, then one group per court that searches by words (G-736: the Cassazione, the Corte costituzionale
from core #898's index, each with its limits in its heading and a switch to leave it out; an article narrows the
Cassazione's group only), and «Maschera di ricerca» (G-738): every word, a phrase, none of these words, in three
fields or in the expert syntax `+parola -parola "frase"` (`utils/searchMask.ts`, read in the browser into the same
three fields; what cannot be read is said in words and nothing is sent), sent as `maschera` in place of `tema`,
«Torna al tema» to drop it; each group's list is a `DecisionResultList` with `corte`, keyed apart in the cache and
in the years (`yearsSource`); a decision opened from it sits beside that window, with no way back; on a phone it is the full-screen reader's subject): from «Apri in una finestra» under «Sul tema dell’articolo» in
an article's «Giurisprudenza» (its rubric, beside the article's row, without its norm) or from the palette
(a line «Cerca "…" nelle sentenze della Cassazione», shown only in «Automatico» or «Tema» of the palette's selector «Cerca come: Norma / Sentenza / Tema» (G-734: automatic, the reading that won marked; a kind pressed is the only reading until the palette closes, «Sentenza» never falling back to a topic, with «Scegli la corte» in place of the acts while the box is empty; ⌥1–⌥3), and in «Automatico» only when the box is neither a decision,
a norm, has at least three characters one of which is a letter or a digit, nor starts with a custom alias, nor while the server is still resolving it as an act, and announced in the palette's status region).
