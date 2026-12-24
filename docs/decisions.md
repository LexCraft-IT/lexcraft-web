# Court decisions: preview, passages, links, downloads

## The folder `features/decisions`

`components/features/decisions/` (`DecisionView`, the body of a decision wherever it is drawn; `DecisionEntryView`, a practice's
decision read in its row, its window or the phone's reader, over `useDecisionAnswer` (the fetch, the
candidates, the notices) and `DecisionAnswerBody`; `DecisionAddress`, the `/sentenze/…` route element;
`DecisionLink`, a decision named by other data (the Massimario's chips);
`DecisionPreviewDialog` (with `useListDecisionPreview`, its own file), the preview a list opens on a decision (see «A
decision in a list opens its preview» below);
`DecisionTextView`: a court decision's text; `DecisionReadingSurface`: the same text with the
reader's marks and the norms it cites as links; `useDecisionDownloads`: its PDFs, as entries of its «Altre azioni» (with the copies; «Aggiungi al dossier» in words beside it, «Apri sulla fonte» a link, R6); `DecisionResultList`, the Cassazione's decisions for an
article or a topic, `EuCaseLawBlock`, the Union's courts' decisions that cite an article of a regulation or a directive, and `DecisionSearchTabView`, a topic search's window (or the phone's reader); design `docs/superpowers/specs/2026-10-01-sentenze-design.md`).

## A passage shared with the community

**A decision's passage shared with the community** (T212, core spec `2026-12-21-decision-passages-design`): on a
decision, `SelectionPopup` offers «Condividi il passaggio» (`onShare`, through `ArticleBody`'s `onPopupShare`; not in the
desktop app, as «Discuti»). It opens the panel's composer in its short form (`DiscussionDraft.share`,
`useDiscussionWiring.popupShare`): the three labels of `utils/passageLabels.ts` as `FilterChip`s («Passaggio utile»
first), one optional line (`SHARE_LINE_MAX`, 280), no title, «Condividi»; it is an ordinary glossa with `label`, title
and body empty, under the Community's licence. A card shows its label (`PassageLabelPill`); «Passaggi condivisi»
filters the panel to the labelled ones once there is one. `/sentenze/…?glossa=<id>` leaves the id in
`utils/pendingGlossa.ts` (one, for a minute); the decision's surface takes it when that glossa lands in its text and
opens it on its words. Where Learn is (`useFeaturePresence('learn') === 'full'`), «Crea scheda» on a decision's words opens
`CardFormDialog` with the words as the answer and the decision among the card's decisions (`CardFormMode.decision`:
`decisionLinks.cardCitation`, words the server reads back to this decision, never the key: the administrative kind,
the ECtHR judgment's day and «causa» before a Union case without a letter, which the short form drops;
`cardCitation.test.ts` reads each court back).

## The reader's tools on a decision

**A court decision takes the same tools** (`DecisionReadingSurface`, PR 4): notes and
highlights are stored under `normaKey = decisionKey(identity)` with `articleId = ''` (wire key
`<key>::art::`), through the store's ordinary actions; the surface mounts the article's own
`SelectionPopup`, the notes beside the text (`AnnotationMargin`), `NotesPeekPanel`,
`HighlightsActionsPicker`, the round-B signs and `BlockAnnotationsSheet` (a paragraph is the
block; `decisionStructure` names them). `DecisionReadingToolbar` draws the notes and highlights
buttons and the discussion button (`ReadingToolbar` needs an article's props). Anchors that do not land are listed, never dropped
(`UnmatchedAnchors`; a decision found without text hosts it through `DecisionAnchorsWithoutText`).
**Key passages** (spec `docs/superpowers/specs/2026-10-13-decision-key-passages-design.md`; the owner: «Ok
proviamo», then «191-194 va bene»): `utils/decisionKeyPassages.ts` finds by rules, never AI, the principle of law a
Cassazione decision enunciates (its own, never a precedent's or the Prosecutor General's), the operative part of a
Cassazione or Corte costituzionale dispositivo (without costs, «contributo unificato», anonymisation, «Così deciso»),
and the Corte costituzionale's decision on each question in its «considerato in diritto» (opened where the numbering
starts again at «1.»); no other court has rules. The patterns are the ones measured in the spec on real decisions kept
outside the repository: a change to them is a change to measured behaviour, with its tests (synthetic texts, and
timings on long runs of spaces and many passages). They are ranges of `decisionProjection`, computed from the text whenever it is
drawn (memoised per text) and never stored: `renderDecisionHtml` wraps them (`keyPassages`, mark `key` inside the reader's own marks, its label an
empty-of-text `key-head` drawn by CSS), so root rule 23 holds and nothing the user saves, exports or shares carries one.
`DecisionReadingSurface` draws them, hides them with `key-passages-hidden` (`settings.showKeyPassages`, on by default,
persisted in the browser), and puts «Passaggi chiave (n)» in `DecisionReadingToolbar` (`KeyPassagesMenu`: a menu on the
desktop, a `ui/Sheet` on a phone, with the legend «Evidenziati automaticamente: non sono le tue evidenziazioni», one entry
per passage that scrolls to it at once and opens its popover, and the switch). A click on a passage, not on words under a
highlight, a link, a note or a sign, opens `KeyPassagePopover` (fixed-positioned: an absolute one, opened on a passage
still out of view, made the page itself scroll): «Fai tua» is the ordinary `addHighlight` over the passage's words at its
offset, after which the passage, nested in the highlight, loses its underline and label (they come back while the
highlights are hidden); «Nascondi i passaggi chiave».
No MERL-T events, versions or saved-norm watcher. `utils/decisionRender.ts` is the
renderer and the one definition of the layout (`decisionProjection`, `layoutDecision`,
`decisionStructure`, `renderDecisionHtml`, `unmatchedAnchors`); `decisionRender.test.ts` checks
that the rendered text nodes spell the projection (root rule 23). The .txt export of notes and
highlights is shared with the article (`utils/annotationExport.ts`). Only what really
leaves the account carries just the anchors whose words are still in the decision's text: an
archived environment's export file and the Forum (publishing, suggestions), through
`utils/decisionAnchorsTravel.ts` (`travellingAnchors`, `travellingSelection`): «the decision's
current text» is the server's cached copy (up to 30 days, the owner's choice), so words a court
has withdrawn can travel until it expires; lookups run per distinct decision, at most four at a
time, and a failure is not cached. `isAnchoredNote` (`decisionRender.ts`) is the one definition of
a note that quotes words (a note without a quote is free). The decision downloads, the notes and
highlights .txt, an archived environment's file and a dossier's JSON go through `utils/saveBlob.ts` (the
object URL is revoked later, not at once); a few older exports still make their own link. `DecisionTextView` renders a
found decision only for a host that mounts `DecisionView` without the reading surface; a practice's
entry always passes the surface. The personal files are not filtered
either: the .txt export and the PDF «Con le mie evidenziazioni e note» list the anchors that no
longer land (the PDF under «Non ritrovate nel testo attuale»), like the account export — the user's
own data (decided by the owner, 8 Oct 2026).

## Downloads

**Downloads** (`useDecisionDownloads`, entries of `DecisionView`'s «Altre azioni sulla decisione» for a found decision):
«Scarica PDF» is a PDF of ours (`decisionPdf.ts`: `decisionPdfModel` is pure,
`writeDecisionPdf` draws it with jsPDF through `utils/pdfWriter.ts`, the page layout the
dossier's PDF shares; while jsPDF loads or the court's file comes, the menu’s trigger turns into a spinner and a live line
says «Preparazione del PDF…»); «Scarica PDF con le mie evidenziazioni e note», an entry of its own, reads the reader's
marks first (placed by `resolveAnchors`
over the same projection; free notes follow the text; anchors that no longer land are listed under
«Non ritrovate nel testo attuale», switchable with the `includeUnmatched` option of
`decisionPdfModel`); «PDF originale della Corte», for the Cassazione only, is the court's own file
through `/fetch_decision_pdf` (`services/decisionPdfService.ts`, via `legalFetch`). The footer of
the Corte costituzionale's PDF adds «· licenza <fonte.licenza>» (e.g. CC BY-SA 3.0), and the text ends with its
own line «Dati aperti della Corte costituzionale, licenza CC BY-SA 3.0 — <licence address>» (`licenceLine`; the
address from a small table, no line for an unknown licence); the
Cassazione's PDF and the page (`DecisionView` footer) carry no licence line (the owner, 8 Oct 2026).

## The decisions a text cites

**The decisions a text cites are links** (spec `docs/superpowers/specs/2026-10-13-decision-citations-in-texts-design.md`).
After `wrapCitationsInHtml`, `wrapDecisionCitationsInHtml` (`utils/decisionCitationMatcher.ts`) wraps each
decision a text cites in `span.decision-cite` (`data-decision-path` is the one source of truth, `data-cache-key`
the same address), per text segment and adding no character (root rule 23: a citation cut by a highlight is
two spans with one key). It reads the visible text with the tags removed and the entities decoded as the browser does
(soft hyphens ignored), so a mark in the middle of a number does not cut the citation, and never claims a range a `.citation-hover` span holds. Two surfaces use it:
`DecisionReadingSurface` (with `within: 'cassazione'` when the decision read is the Cassazione's, and its own
path as `selfPath`, so a decision never links to itself) and `ArticleTabContent` (Normattiva's update notes cite
the Corte costituzionale). `useCitationLinks` takes a `decisions` option (`DecisionLinksOptions`); `useDecisionLinks`
builds it and `dialogProps` for `DecisionPreviewDialog`. **A citation in a text previews on a click, never on hover**
(the owners' walkthrough, 12 December 2026: «le citazioni si aprano solo se vengono cliccate»): a click, or Enter on a
citation the keyboard reached, shows the preview by it at once — a norm's in `CitationPreviewPopup` with `onOpen`, a
decision's in the lists' `DecisionPreviewDialog` —, whose «Apri accanto» («Apri la sentenza» off the search page)
records the way back from the surface's origin, then opens it (`useCitationLinks`' `openShown` for a norm;
`openDecision(reference, { fromLink: true, besideId: <host> })` for a decision, the reference rebuilt from the path with
`decisionReferenceOfPath`; the practice's window rule and the phone's full-screen reader are the store's).
⌘/Ctrl-click opens at once. Nothing happens on hover or focus. At rest a citation is underlined thin in the text's own ink, faint (F17, collaudo T166: a link that opens on a
click says so); the pointer and the primary's rule on hover (`index.css`, «CITATION HOVER»). The preview (`ui/PreviewFrame`,
`calculatePreviewPosition`) shows the decision's heading and first lines from `fetchDecisionCached` (one request per
decision for the session), «Con questi estremi esistono N decisioni» for an ambiguous reference.
**A selection made with the pointer in an article's or a decision's text** takes whole words and every citation it
touches whole (`hooks/useWholeWordSelection.ts`, over `wholeWordsRange`; the owners, 12/12: «L'evidenziatore lo fa…
voglio che sia fatto anche per il selettore generico»); Alt keeps the piece exactly, the keyboard's selection stays as made. For a
found decision the body is its first key passage — the principle, else the dispositivo — read with its line breaks as
spaces and named with «· evidenziato automaticamente» (`previewKeyPassage`, `keyPassageText`; computed once per answer),
else its first lines (`previewLines`): the first lines of a Cassazione decision are its parties.

## The preview from a list

**A decision in a list opens its preview** (spec `docs/superpowers/specs/2026-10-13-decision-preview-from-lists-design.md`):
every list that names a decision our reader opens — «Giurisprudenza» under an article (`CaseLawRow`: the
Cassazione, the Court of Justice's judgments; never an order or an opinion, which go to
EUR-Lex), the Massimario's chips, a topic search's window and the Cronologia (a dossier's «Giurisprudenza» reads its
decisions in place since D7a) —
opens the same body (`DecisionPreviewContent`, the hover popup's) at once on a click or Enter, through
`useListDecisionPreview` (`useDecisionPreview().openPreview`, no delay; a second click on the estremi closes it)
and `DecisionPreviewDialog`. On the desktop it is `PreviewFrame` as a non-modal `dialog` («Anteprima di …»)
by the estremi (under them, else over them by its measured height), following them when the list scrolls: the
focus goes to its «Apri accanto», Tab cycles inside, Esc (taken in the capture phase and marked taken, so a
practice's table over the rail or a modal under it stays open), the X or a press outside closes it and the focus
goes back to the estremi without scrolling to them (not after «Apri accanto», which hands it to the decision).
`calculatePreviewPosition` takes the popup's height; when neither under nor over has room it keeps the popup inside
the window, for the hover popups too (on a short window they may now cover the link they preview). On a phone
it is `ui/Sheet` (the backdrop and Esc close it). The estremi carry
`aria-haspopup="dialog"` and `aria-expanded`; ⌘/Ctrl-click and the middle button still follow the `href`.
The palette's single decision is not a list and opens on Enter as before.
«C.d.S.» and «cds» are also the codice della strada: right after an article citation («art. 142 c.d.s.», «art. 142, comma 8, C.d.S.», «art. 142 del cds») or after «del»/«al»/«dal»/«nel» they are the code and no court head, unless «sez.»/«Ad. plen.» follows them («C.d.S., sez. IV» is the court; «dal C.d.S. n. 5/2018» alone stays the code, truly ambiguous) (`isCodiceDellaStrada`, `decisionCitationParser.ts`, used by this scanner and by the find window's marker rule). The scanner never links a court that is not written (D2): a bare «n. 123/2020» stays text everywhere; the one
context rules (the owner, 13 October 2026) are two: inside a Cassazione decision a section without its court
(«Sez. U, n. 9100 del 2015») reads as the Cassazione; inside a Corte costituzionale decision «sentenza/ordinanza
n. N del YYYY» (also «sentenze n. … e n. …», each number its own span) reads as the Court's own, unless a court is
written right before it (the court covers its own citation) or right after it («… della Corte di cassazione», «…, la
Cassazione ha affermato», «… delle Sezioni unite», «… del giudice di legittimità»; a plural list is read whole first), or
when another court (any head, the referring judge, the Sezioni unite, «la Suprema Corte» among them) is the nearest court named
earlier in the same sentence ("questa Corte" or "Corte costituzionale" in between gives it back); a register number
(«reg. ord. n. 120 del 2018») is never a ruling.
`DecisionReadingSurface` passes `within` for these two courts only; no other court has such a rule. «decreto n.» of an administrative court is a known conservative miss.
