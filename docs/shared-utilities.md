# Shared utilities

Duplicating any of these is a defect, not a shortcut.

**Frontend**:
- `utils/normaKeys.ts` — `buildItemKey(norma)` (norm + article),
  `buildNormaKey(norma)` (act only, used to group streaming results),
  `uniqueArticleIdFromNorma(norma)`. Both keys share their act-level segments so
  they cannot drift. `buildItemKey` is the annotation/highlight key contract and
  must stay byte-identical across dashboard and dossier.
- `utils/findInText.ts`, `utils/citationSearch.ts`, `utils/findHighlights.ts`, `utils/findScope.ts`, `utils/findTargets.ts`,
  `utils/findWindowControl.ts`, `hooks/useFindWindow.ts`, `hooks/useRegisterFindRoot.ts`,
  `hooks/useFindWindowScopedTo.ts` — find in the text:
  `findMatches`/`collectSearchableText`/`rangesForMatches` (folded, 1:1 offsets; `isSearchableQuery`
  is the one rule for «long enough»), the owner-keyed highlight registry (`setFindRanges`,
  `clearFindRanges`), and the window's scope, targets and hook (debounced typing, the current match
  kept across a redraw, re-search when the text changes). Read-only over the DOM. `features/search/findBarParts.ts` (`counterText`, `ICON_BUTTON`) is the counter and icon button of the window; `features/search/toolbarToggle.ts`
  (`toolbarToggleClass`) is the look shared by the toolbar toggles (`DiscussionButton`,
  `FindInTextButton`): add a toggle with it, not with a copy of the classes.
- `components/features/search/caseLaw/` — case law under an article: `CaseLawRow` (the one row),
  `caseLawYears.ts` (a row's years, the counts, the range, the order — pure), `caseLawFilter.ts` (the text
  filter, folded as the find window folds: `findMatches`), `authorityColor`, `caseLawFiltersContext`. A new
  source of case law draws `CaseLawRow` and reads `useCaseLawFilters`, it does not bring its own filter.
- `utils/normQuery.ts` — the search's reading of a norm, shared by `useSearchQuery` and «Analizza documento»:
  `readNormQuery(query, customAliases)` (the client parser, whether the reading is searchable, the words to ask
  the server), `citationFromServer` (an answer of `/parse_query` or `/parse_query_batch` in the client's shape),
  `preferredReading` (the client wins when searchable). Two whole citations joined by «e», «ed», «nonché», a comma or a semicolon are read
  as none, with one fixed sentence (`SEVERAL_CITATIONS` in `utils/secondCitation.ts`, twin of the API's
  `tools/second_citation.py`, which answers `refusal: "several_citations"`). `utils/codeVersions.ts`, twin of the API's `tools/code_versions.py`: a code's name
  beside the number or the year of an act it meant before is that act («codice appalti (d.lgs. 50/2016)»). `utils/sources/numberedActTypes.ts` — the web's copy of
  `conventions/sources/numbered-act-types.json` (its test compares the two) and `identifiesAct`: `isSearchReady`,
  the palette's «needs a number and a date» and the parser's own list all read it; the d.m. and the DPCM with no
  number name no act, and the types compare with their case folded (gotcha 28). `ACT_TYPES_REQUIRING_DETAILS`
  is gone.
- `utils/actUrn.ts` — `resolveAct(params)`: an act's URN and identity with no article text
  fetched. It sends `article: '1'` because the endpoint refuses to build a
  `NormaVisitata` without one — a probe, not a request for article 1.
- `services/legalFetch.ts` — `legalFetch(path, init)`: `fetch` for the Python routes
  (`/fetch_*`, `/stream_article_text`, `/export_pdf`, `/parse_query`, `/health/detailed`…).
  The session is the cookie the browser sends by itself (A.1): it adds the web's header on a
  request that changes something, because the production ingress refuses those calls
  without it, ends the session on a 401, and returns fetch's own `Response`, so the NDJSON
  stream and the PDF work as before. `/version` and `/health` are the two that stay open.
- `utils/searchRequest.ts` — `searchRequestBody(params)`: the body of `/stream_article_text`,
  the norm's fields only (gotcha 15).
- `utils/decisionCitationParser.ts` — `parseDecisionCitation(input, { aliasTriggers })`: a decision as
  typed in the palette; it reads only an input that starts with a court and needs number and year,
  or a case of the Union («C-634/21», «causa T-612/17»: the letter names the court), or an
  administrative court («Cons. Stato, sez. VI, n. 2270/2019», «TAR Lazio, Roma, ord. n. 1234/2020»;
  a parere is left to the API, which names it as a court it cannot read). The Python
  API's `decisions/citation.py` reads the same words; both assert the golden file's `decision_citations`.
  `readDecisionCitation` returns the reference with where its words are (`headEnd`, `words`), and the
  parser exports its court-head sources (`COURT_HEAD_SOURCE`, `EU_COURT_HEAD_SOURCE`, …) for the scanner.
  `utils/decisionCitationMatcher.ts` — the decisions a running text cites: `extractDecisionCitations(text,
  { within, now })` gives `{ start, end, reference, path }` spans over the text (a court head, a bounded tail
  of 200 characters cut at the next head, at a sentence end, at «;», at a «)» it did not open and at the Gazzetta Ufficiale, handed to
  `readDecisionCitation`; the words between the court and the number must be citation words, no number of
  another, and an «e» right after the court, or an «e la sentenza» / «e la n.» before its number, ends its citation («Consiglio di Stato e la sentenza n. 7»); a list whose
  year is written once at its end («sentenze n. 96 e n. 229 del 2015») is one decision per number, only when nothing
  but citation words stands before it; a section written in words («sezione prima civile») is a citation word
  (the span links without a section: the parser reads the code of «sez. III», not of «terza»); the reference is read again from the span's own words; never inside an act's citation,
  `allActSpans`), and `wrapDecisionCitationsInHtml` (see «The decisions a text cites are links»). Pinned to
  the golden file's `decision_citations_in_text` (web only, no Python twin) by `decisionCitationMatcher.test.ts`.
  `utils/decisionFetchCache.ts` — `fetchDecisionCached`, one request per decision for the session
  (50 answers, least recently used out; a failure is not kept; `clearDecisionCache` at logout). `utils/workspaceOrigin.ts` — the id of the results area
  (`WORKSPACE_AREA_ID`) and its rectangle, which the find window and the row of windows are placed against.
- `utils/decisionLinks.ts` — the addresses of court decisions (`decisionPath`,
  `parseDecisionPath`, `decisionKey`, `identityFromKey` and `isDecisionKey`, which read a key back) and their names (`formatDecisionHeading`, whose parts `decisionHeadingParts` gives to the decision's frontispiece — the
  court and its section over the title «Sentenza n. 31310/2024», the days under a rule, R6 —,
  `formatDecisionCitation`, and `formatDecisionShort` — «Cass. civ., sez. un., n.
  31310/2024 · Rv. …», for chips and lists — both pinned to
  `conventions/sources/golden.json`). The courts of the Union (`corte_giustizia_ue`,
  `tribunale_ue`) are named by their case (`/sentenze/corte-giustizia-ue/634/2021`, «Corte giust.
  UE, sez. I, sent. 7 dicembre 2023, causa C-634/21»); their closed values and labels live in
  `utils/euCourts.ts`, the twin of the server's `norms/euCourts.ts`. The administrative courts
  (`consiglio_di_stato`, `cgars`, `tar`; design `docs/superpowers/specs/2026-10-12-administrative-courts-design.md`)
  carry the kind (`provvedimento`) and a TAR its seat in the identity
  (`tar:roma:ocau:1234:2020`, `/sentenze/tar-roma/1234/2020?provvedimento=ocau`; a sentenza's path
  names no kind); a reference the words left open is keyed `/sentenze/tar/…?regione=Lazio` and
  `?tipo=ordinanza`, never taken for an identity. Their seats, names and closed values live in
  `utils/adminCourts.ts`, the twin of the server's `norms/adminCourts.ts`, its `SEATS` pinned to
  `conventions/sources/tar-seats.json`. Never write a decision's label inline. The paths
  `/sentenze/<corte>/<numero>/<anno>` are a contract with LibreLex and the MERL-T graph: never
  rename them (spec `docs/superpowers/specs/2026-10-01-sentenze-design.md`). Its first block is
  shared with the Massimario panel (`linkableDecisionPath`); `httpsUrl` keeps a source link to
  https only.
- `services/decisionService.ts` — `fetchDecision(reference)`: `POST /fetch_decision` through
  `legalFetch`. Only the route's six `esito` values are read as its answer: a quota refusal, or
  any other body (the rate limit's, the login gate's, a framework page), is "fonte non
  raggiungibile", and `errore_interno` a generic error; neither is ever "non trovata".
- `utils/decisionText.ts` + `features/decisions/DecisionTextView.tsx` — a decision's text, one
  span per line: the text nodes spell the received text minus `\n` (the same contract as
  gotcha 23), labels and the space between lines come from CSS, and a copy is composed by
  `decisionClipboardText` so it reads as the page does. An epigrafe without a motivazione is
  labelled «Testo» (the owner's decision); a decision found without its text draws no block
  (`hasDecisionText`).
- `utils/returnTo.ts` — where the login sends the reader back: router state or the
  sessionStorage stash, only what the browser's URL parser reads as a path of the app, never a
  URL parameter; a logout forgets it. `authPageTab` names the tab of the sign-in page a path opens
  (`/login`, `/register`, read as the router reads them: case, trailing slashes, percent escapes) and
  `isLoginPage` is either tab: never stashed, never returned to.
- `utils/readingBackStack.ts` — `appendBackEntry`, `peekReadingBack`,
  `findLiveBackIndex` (over the practices), `ReadingBackEntry` (what a surface pushes) and `PracticeBackEntry`
  (what the stack holds) for citation-jump undo.
- `utils/practice.ts` (+ `utils/practiceMigration.ts`) — the practice's model and its rules, pure: `practiceArticleKey`
  (`buildItemKey|versionKey`, what makes a row), `sanitizePractices` (saved state is untrusted input), `addArticles`,
  `findPracticeArticle` (tolerant, gotcha 9), `decisionOrder`, `holdsSubject`/`subjectOfRef`, the row and window
  keys (`articleRowKey`, `decisionRowKey`, `articleWindowId`); `practicesFromTabs` reads the old saved workspace once.
  Reach for these before writing a second comparison of two articles.
- `hooks/useIsDesktop.ts` — viewport check for components that must render
  *structurally* different markup per breakpoint (portal vs. inline). It existed
  as two private copies before round 2a; do not make a third. `useMediaQuery(query)`, beside it, is
  the same check for another breakpoint (the sidebar's `xl`). For anything a CSS
  breakpoint can express, use the CSS breakpoint.
- `utils/articleSuffixes.ts` — `ARTICLE_ORDINAL_SUFFIXES` and
  `ARTICLE_SUFFIX_ALTERNATION`, the one ordinal table behind every article-number
  regex (`citationMatcher`, `citationParser`, `treeUtils`, `articleStructure`).
  Mirrors `services/visualex/visualex_api/tools/article_suffixes.py`, as does
  `apps/server/src/utils/articleSuffixes.ts` — change all three together. Each
  pattern must close the alternation with `\b`.
- `ARTICLE_NUMBER_SOURCE` (same file) — one article's number as a citation writes it, **the one pattern** every reader of
  articles embeds (the palette, the links in a text, the search in a text, the documents' analysis, the act's tree). It reads the
  dotted numbers whole (648-ter.1 and 601.1 c.p., 473-bis.12 c.p.c., 60-bis.4-bis TUF): stopping at the dot, «art. 648-ter.1 c.p.»
  opened art. 648-ter, another crime. `canonicalArticleNumber` writes a number as the API does; `NUMBER_GOES_ON` says a number was
  read only in part, and then nothing is opened; `splitDottedParagraph` reads «art. 6.1» of the EU's acts and of the
  Costituzione as the paragraph. The core's `ARTICLE_NUMBER_SOURCE` is the twin: change both together
- `utils/articleIds.ts` — `getUniqueArticleId(article)` (canonical `allN:num`),
  `filterLoadedIdsForAnnex(ids, annex)`, `findArticleByNormalizedId(articles, id)`
  (**tolerant** lookup — required, see gotcha 9).
- `utils/dateUtils.ts` — `parseItalianDate`, `formatDateItalianLong`,
  `expandTwoDigitYear` (the one two-digit-year pivot, same as the backend's
  `_expand_year`: "90" → 1990, "23" → 2023), `formatDateDashed` ("29-12-2007",
  the way Normattiva writes a day), `formatDateForCitation` ("1° ottobre 2026"),
  `withPreposition` (a preposition and the date it governs, elided before 8 and
  11: "dall'11 giugno", "all'8 settembre"; the version banners and the citations
  (`consultato il …`) go through it, and so does any new sentence that
  puts a spelled-out date after "il", "del", "dal", "al" or "nel"),
  `addDaysToIsoDate`, and `todayInRome` (the day the server compares a
  `version_date` with; the browser's own day can differ).
- `utils/versionDisplay.ts` — `describeVersion(validity, request, upcoming?, today?)` (chip, banner,
  what is shown and what is off: `readOnly`, `textVisible`,
  `canCite`, `canCopyOrSave` with its reason `copyBlockedReason`,
  `updateNotesOpen`), `versionKey` (which text a request asks for, as one string),
  `requestedVersion` / `versionLabel` (a request as the original, a day or the text in force, a day winning over
  «originale» as in the tab; «testo al 31 dicembre 2015», «testo in vigore»), `requestIsHistorical` (mirrors the server's
  `is_historical_request`), `deriveVersionInfo`, `isEuropeanAct` (mirrors
  `get_scraper_for_norma`), `buildTextAtDateParams`, `versionTabSuffix`,
  `historicalItemLabel`. Every surface that renders article text goes through
  it (gotcha 32).
- `utils/citation.ts` — `formatNormCitation` (null when there is nothing honest
  to cite: the text in force with no day, an act of the Union, an article that did
  not exist, a version that does not contain the day, a repealed article with no
  repeal day stated; its head is `citeNorm`), `unversionedCitation` (what a copy
  starts with when no version is cited: the text in force's, never on a past text)
  and `withCitation(text, citation, inForce)`, which puts the citation first — the
  version's, else `inForce` (`unversionedCitation`); the wording is the golden file's.
- **The update notes' citations come from citex, when the core has read them** (G-626, G-627). An article served with
  `article_text_sha256` has spans to ask for: `useCitationSpans` posts the fingerprint (never the text, G-623) to
  `/extract_citations_spans`, again while `pending`, and gives null at any other status or failure, with nothing on
  screen. `utils/citationSpans.ts` (`citationMarks`) turns a `ready` answer into marks the renderer draws
  (`renderArticleHtml`'s `citations`), and `wrapCitationsBeforeNotes` keeps the parser above the notes. In the notes: a
  norm with an article is a `.citation-hover` link, reached by the keyboard; what has nothing to open (a whole act, an act
  not named there) is a `.citation-open` mark whose `title` says why; an explicit citation citex missed keeps the
  parser's link, a bare article never does. A span whose text is not the slice is dropped and counted. The shape is
  `conventions/contract/citations.json`, drawn by `citationSpans.contract.test.ts`.
- **The glosses' and discussions' words get citex's links too** (T204, surface `community`). The server registers each
  gloss and discussion message with citex when it is written; the web computes the text's SHA-256 itself (hex of the
  UTF-8 bytes, `crypto.subtle`) and `useCommunityCitationSpans` asks for all the texts on screen in one request (up to
  50 items; more go in several), with no act, again only for the ones `pending`, nothing for no text. `CitedText`
  draws a `ready` answer as React nodes (never HTML, the text is a user's): a norm with an article is the reader's
  `.citation-hover` link (dashed when deduced), what has nothing to open a `.citation-open` mark, a decision stays text,
  and the parser fills nothing; with no answer it is the `<p>` it always was, character for character.
  `useCommunityCitations` wires the clicks (`useCitationLinks` on the surface's root) and the preview, whose «Apri
  accanto» goes to the search page. Drawn in `ArticleDiscussionPanel` (the gloss and its comments, once opened) and
  `CommunityThreadView` (the discussion, its replies and comments); the Forum's feed excerpt, the moderation queue and
  the AI's `GlossCard` (a private note: out of citex) stay plain text.
- `utils/euCitation.ts` — the one reading of an EU pair ("2024/2847" is year
  then number, "679/2016" the reverse, "2006/2004" number first), shared by
  the palette parser and the in-text matcher and mirrored by
  `resolve_eu_year_and_number` in `nl_parser.py`, which `citation_linker.py`
  reuses through `build_eu_act_pattern` / `eu_act_from_groups`. Change all
  four together. The two in-text detectors (`citationMatcher.ts`,
  `citation_linker.py`) read the same prose forms: "regolamento (UE)
  2016/679, art. 5", "art. 5 del regolamento (UE) 2016/679", "art. 5, comma
  1, del …", and a list ("articoli 8 e 9 del …") becomes one link per number,
  all towards the EU act. The matcher also reads documents a user drops in, so its patterns read a run of
  spaces in one way only (`\s*(?:,\s*)?`, never `\s*,?\s*`; two adjacent `\s*` are quadratic) and its used
  ranges are a byte map, not a list: `citationMatcher.test.ts` and `citationParser.test.ts` (the palette's parser, `extractArticleRefs`) time 100 000-character runs. The client matcher reads the article-first form
  for numbered national acts too ("art. 7 del d.lgs. 196/2003", with or
  without the preposition), as the server's `_EXPLICIT_CITE_RE` and
  `_ART_DEL_ACT_RE` do, and the codici and the Costituzione named in full
  ("art. 5 del codice civile") through `FULL_ACT_NAMES`, the palette's own
  vocabulary. An article the prose gives to an act no pattern can read
  ("art. 17 della legge 23 agosto 1988, n. 400") gets no link on the
  client rather than one to the act being read; so does one the prose gives to a convention, protocol, charter,
  statute, treaty, agreement or consolidated text («art. 6 della Convenzione …»), also past «secondo comma»,
  «primo periodo», «paragrafo 2» or «lettera m)» (`OTHER_ACT_SOURCE`, `ARTICLE_CLAUSE_SOURCE` in `citationMatcher.ts`);
  «della presente/stessa legge» stays on the act being read.
- `utils/sources/` — how a norm is written, for each use (the source convention,
  `docs/superpowers/specs/2026-10-04-source-convention-design.md`; pinned to
  `conventions/sources/golden.json` by `sources/__tests__/golden.test.ts`):
  `citeNorm` («art. 2, l. 7 agosto 1990, n. 241», «art. 2043 c.c.»), `shortNorm`
  («art. 2 l. 241/1990»: rows of an article, comparison, chips, quick norms),
  `citeAct`, `shortAct` (an act's short label), `actHeading` (a code's name, else the act
  citation: an act block's title), `actSubtitle`, `inForceCitation` (what a copy
  of the text in force starts with, D8), `labelFromParams` (the parsers'
  previews), `normFromUrn` (a Normattiva URN or an ELI read back into a norm; the
  preleggi are never the codice civile). `actTypes.ts` holds the tables; its
  `CODES_TABLE` is a copy of the API's `NORMATTIVA_URN_CODICI`, and `ANNEXED_ACTS` of the
  API's table of acts whose text is their annex (the TULPS), and the golden test fails when
  either differs. A code's default annex, and such an act's annex, are never named in a
  label (G-350, G-351). Never write a norm's label inline: a new surface
  picks one of these.
- `utils/sources/normEntry.ts` — `rebuildNormEntry`: a norm from someone else (a shared
  environment, a file, a share link) rebuilt from closed values — a known act type, fixed forms,
  unknown keys dropped — or refused with an Italian reason. `validateImportedDossier` runs it on
  every imported norm and counts what it leaves out. A copy of the server's, both pinned to
  `conventions/sources/norm-entries.json`.
- `utils/normaMeta.ts` — `formatNormaMeta(norma, articleCount?)`, the line under an act's
  heading (`actHeading`, `utils/sources/`): only
  what the title does not say (a code's decree, an aliased code's name, «Estremi
  non disponibili»), often empty.
- `utils/articleFetchCache.ts` — `fetchArticleForNorma`, cached and capped.
- `utils/articleCompare.ts` — `compareArticles(left, right)`: two articles comma by comma, as ranges (units, pairing,
  labels, per-comma word diff, summary; `summarySentence` writes the sentence). Read its header and
  `features/compare/CompareBody` before writing another comparison of two texts.
- `utils/articleStructure.ts` + `utils/articleRender.ts` — the structured
  reading text (see Reading surface). `parseArticleStructure`, `getRubricText`,
  `getUpdateNoteParagraphs`; `renderArticleHtml` is what `useArticleMarkers`
  calls. Real test texts in `utils/__fixtures__/articleTexts.ts`.
- `utils/highlighterRules.ts` — `planInk` and `partsOf`: what the highlighter does with a selection (A4), pure;
  `hooks/useHighlightInk.ts` turns a plan into the store's calls for a reader (`inkMarks`: the user's highlights where
  they land); `utils/inkTargets.ts` — the texts the highlighter's button applies its ink to; `hooks/useInkOnRelease.ts`
  — when the tool takes a selection; `utils/inkSelection.ts` — what it takes of one (whole words, Alt the piece). A new surface that takes highlights goes through these, never `addHighlight` alone.
- `utils/selectionOffset.ts` — `getSelectionAnchor(root, selection)` (text and
  plain-text offset of a selection, from the DOM text; `getRangeAnchor` for a range) and `plainOffsetAt`.
  Every surface that creates an anchored note goes through it, and a highlight through `getInkAnchor` over it.
- `hooks/useArticleTextInteractions.ts` — the update-note chips, the
  foldable AGGIORNAMENTO tail and the annotation signs (`openBlock`), for any
  surface that renders structured text.
- `utils/articleAnnotations.ts` — `resolveAnchors`, `resolveGlosses` (D8), `groupAnnotationsByBlock`,
  `highlightsWithoutSign`, `describeBlock` (a block named by its printed enumerator or its opening
  words, never a computed number). The renderer, the notes beside the text and the block's sheet all
  read it: never re-derive where an anchor lands anywhere else.
- `utils/revealAnnotation.ts` — `revealAnnotation(root, { kind, id }, near?)`:
  scroll to an annotation and make it glow. The block's sheet and Study
  Mode's summary.
- `utils/floatingOrigin.ts` — `getTransformOrigin(placement)` for a popover's
  entry animation.
- `hooks/useNoteEditing.ts` + `features/search/NoteCard.tsx` — a note edited in
  place; the Notes panel. A note beside the text and in a block's sheet is `NoteMarginCard` (`MarginCards.tsx`).
- `features/search/AnnotationMargin.tsx` + `hooks/useSignTarget.ts` — the cards beside the text (notes, discussions, an
  application's glosses, a new note's editor) and where a sign or a note's words take the reader: a new surface with
  notes wraps its text in it, never a popover of its own.
- `hooks/useArticlePassageThreads.ts` — one signature, `(anchor, { enabled?,
  plainText? })`: the anchor comes from the caller. Loads passage discussions for
  the signs via `GET /article-discussions/passages` and, given `plainText`, returns
  `locations` (the one place a passage is found or `detached`). Used by the article
  surface and the decision's surface.
- `utils/threadPassages.ts` — `buildPassage`, `textFingerprint`, `locatePassage`
  (exact → whitespace-tolerant search → the occurrence whose context agrees;
  never guesses: ambiguous or missing = `detached`).
- `components/features/dossier/dossierUtils.ts` — `searchParamsFromNorma`,
  `packItemContent`/`unpackItemContent`, `dossierItemFromApi`/`serverFieldsFromApi`
  (a server item as the store holds it: citations, `aboutItemId`, `createdBy`), `computeItemCounts`, `dossierRecency`,
  `dossierContainsArticle`, `normaForDossier`, `computeNormaGroups`,
  `formatTimestampLong`.
- `components/features/dossier/dossierLayout.ts` — `layoutDossier`, `actKeyOf`,
  `codeName`, `compareArticles`, `articleLabel`, `foldedArticleList`,
  `dossierItemOrder`, `actsSummary`: the dossier by act.
- `utils/tagLabel.ts` — `tagLabel(tag)`: a dossier's tag as shown, its first letter capitalised and
  the rest as typed («accesso» → «Accesso», «DPO» stays). Display only — the stored tag never changes,
  every filter compares stored values, and the PDF and the editors show the tag as typed. The list's
  card, the dossier's header, the import dialog, the Forum's card and a planner task's labels go through it.
  `tagCategories(tags)` makes the dossier list's category menu (Italian alphabetical order, case and
  accents ignored; values that differ only by case are one category filtering all of them, labelled by
  the spelling with the most capitals) and `hasTagCategory` filters by it.
- `utils/actRubriche.ts` — `matchRubrichePart`, `rubricheFor`, `abrogatiFor`:
  which article titles belong to the articles in view. An act in parts gets the
  part matched by article numbers (on a tie, the one of the annex's size; still
  tied, none) and never the top-level map, which can be an annex's (d.lgs.
  196/2003). The index window and the dossier use it.
- `components/ui/MenuButton.tsx` — the one menu button (arrows, Home/End,
  Escape/Tab, focus return, click outside; clicks never reach the card). Two menus keep their own keyboard,
  for a reason: the sidebar's user menu (portalled, placed from the avatar) and the section switcher (S6: a menu
  that rolls up at the choice and can be turned back).
- `hooks/useAnnexNavigation.ts` — shared tree fetch + annex switch + load article.
- `utils/deepLinks.ts` — `buildSearchDeepLink(params, articleId)` /
  `parseSearchDeepLink(value)`: the `?norma=` share link (base64url JSON with
  an optional article to focus, which `SearchPanel` focuses even inside a
  range). `SearchPanel` still reads the older `?share=`. `articleDeepLinkValue(norma_data)` is an article's value
  (`searchParamsOfArticle` + `encodeSearchDeepLink`), the same as its «Condividi link».
  `?voce=glosse` beside it asks that article's glosses open (`articleGlossesPath`, the app's «Vedi tutta la
  discussione», T188): read once by the article the address names (`addressAsksGlosses`), then taken off the address.
- `hooks/useReadingAddress.ts` — **the reading's address** (F5, collaudo T166): the article an act shows on the search
  page (`PracticeActBlock`, when it is the one act drawn: in the tabs or alone) is written into the address as
  `/?norma=…`; the first in place (`replace`), each next one a step of its own (`push`), so a reload opens it again,
  the address can be shared and «indietro» goes back to the article read before. Written when the article read
  changes, never when the address does; `SearchPanel` reads the value (not the one it wrote, `readingAddressShown`):
  an article the active practice holds is revealed (its act's tab chosen), any other is searched. With nothing read on
  the active practice the value is dropped from the address. Decisions keep `/sentenze/…`, which still redirects to `/`.
- `utils/searchFilters.ts` — `matchesSearchFilters(article, filters)` for the
  palette's source / historical / year filters, applied
  client-side to each streamed result. `SearchPanel` counts what a filter
  drops and, when nothing got through, says so instead of showing an empty
  search.
- `utils/normaChanges.ts` — `normaFromChangeNotification` /
  `normaChangeLabel`: reopen and label a change notification from the
  snapshot the server stored (null, not a guess, when the snapshot has no
  identity).
- `hooks/useForumNotifications.ts` — the one 30s poller behind the sidebar's
  counts (the Forum's `total`; `normaChanges` on the avatar and the menu's Cronologia; `pendingReports`, which the
  server sends to the Community's moderators alone: it draws and counts «Moderazione», and is in no total).
- `hooks/useServiceHealth.ts` + `ui/ServiceHealthMenuEntry` (the user menu's status; one call, in `Layout`) — probes
  `/api/health/detailed` (Node, a `SELECT 1`) and `/health/detailed` (Python, which reaches
  Normattiva and EUR-Lex for real). Once on mount, then every
  **5 minutes** per visible tab, plus "Ricontrolla"; the Python answer is
  cached server-side for `HEALTH_DETAILED_TTL`. Do not tighten either loop —
  the first version polled every 60s per tab. `cardSourcesAnswer` (`healthService.ts`) reads the same Python
  probe once, for «Le mie schede»'s «+ Nuova scheda» (true only when Normattiva says ok); it never polls.
