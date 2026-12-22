# Signs, notes beside the text, proposals and glosses of an application

## The signs

**The reader's own annotations are marked where they are** (round B, spec
`docs/superpowers/specs/2026-09-25-annotazioni-sul-testo-design.md`).
`utils/articleAnnotations.ts` is the one definition of where a highlight or a
note renders (`resolveAnchors`) and of which block shows it
(`groupAnnotationsByBlock`). With `signs: true` — the practice's rows and windows and the dossier
reader, not Study Mode — the renderer ends each annotated block with an empty
`span.vlx-sign`: the note icon, the count and the states' shapes are CSS, so
the text nodes are untouched. A block holding only the reader's plain highlights draws no sign to see (the owners, 12 Dec 2026: the little dot of colour after a
highlighted passage was «inutile»): the colour is in the text, and a highlight is removed from the text with the highlighter. It keeps a
sign the keyboard reaches (`data-highlights-only`, hidden from sight until it has the focus, index.css): Tab, then Enter or Shift+Enter,
is the keyboard's way to the block's sheet and each highlight's «Rimuovi». The sign sits inline after the block's text, or
in the right margin when the `vlx-frame` size container (a wrapper around the
text in `ArticleBody`) has room for the column at the source's measure plus a sign (the query
writes the measure's number: it cannot read a variable). **No popover** (A4 §6, the owner: «nessun riquadro»): its press
(`useArticleTextInteractions`, `openBlock`) goes to the block's first card beside the text (`useSignTarget`, below
«The notes beside the text»), where the column is shown and the block has one there — the block is closed again, so
the next press does the same —; else (a phone, a narrow reader, a block of an application's proposed
passages alone), or with Shift (a click or Enter: `blockAll`, the keyboard's way to a block's highlights beside its
cards; the sign says it, `aria-keyshortcuts`, and so does the «?» dialog), it opens the block's space, `BlockAnnotationsSheet` (LC142, L-73: a `ReaderSpace` under the block, in the text, through `BlockSpace`): the
proposals first (D7b), an application's glosses, the reader's notes (`NoteMarginCard`, edited and removed in place),
the highlights (removed), each with *Vai al passo*, which scrolls to the passage and makes it glow
(`utils/revealAnnotation.ts`), and the discussions (`ThreadCard`, opened in their panel). Decided as the block opens: a
reader widened while its space is open keeps it (a note half edited in it). Its «Chiudi» and Esc give the focus back to
the sign found again (every edit redraws the text), or to the block once its last annotation took the sign with it; a
note being edited is never dropped without «Scartare la modifica?», and a press outside never closes it.
**`BlockSpace`** is the text's one place for a space: an element after the block, inside the text root, marked
`data-reader-slot` (`READER_SLOT_ATTR`), with the space portalled into it. A redraw takes it away with every node; it is
put back after the block, with the focus it held. Its words are not the article's: `plainOffsetAt`, `getRangeAnchor`,
`rangeFromPlainOffsets`, `collectSearchableText` and `decisionClipboardText` pass over it, and a selection inside it
gives no anchor. Anything new that reads the text root's DOM text must skip it too.

## Passages an application proposed

**Passages an application proposed** (D7b: the MCP design's §8, in the documentation pull request #318, as the
server's contract for the first cut revises it) are highlights with a `proposal` (`types/index.ts`, `HighlightProposal`): only a dossier entry's reader is
ever given one. The state is the application's note's, not the highlight's: a
passage with no note is a plain mark titled «Evidenziato dall'IA», removable, outside every count and with no
checkbox (`hasAiNote`). Until its note is validated («da validare» or «Da rivedere», `isOpenProposal`), `highlightOpen` adds
`data-proposed` and `.vlx-proposed` — a dashed line, red once flagged. The sign draws each passage with an
application's note by its state's own shape, as on the row's light (`.vlx-sign-ai`: a filled red flag, a yellow dashed
ring, a green tick, each with its count; the other highlights stay dots of their colour) and names them apart
(«…; 3 passaggi proposti dall'IA: 1 da validare · 1 da rivedere · 1 validato», `signAriaLabel`), as its `title` too; still no text node, and the projection tests run with proposals on. A click on
such a passage opens its block's sheet, everything of it (`useArticleTextInteractions`, in an article's comma or a decision's
paragraph), unless it lands on something with a click of its own (a reference, a citation, a link) or the
highlights are hidden; the readers' note handlers skip what `proposedPassageAt` returns, whatever order the listeners were added in,
so a note of the reader's under it never opens. The
sheet lists them first, only when given `proposalActions`, as `ProposalCard`s: the passage, its note, then
`AiReviewControls` — a real checkbox «Proposto dall'IA, confermi?» → «Validato» (or «Validato, modificato da
te») with the green tick, «Da rivedere» while flagged, the flag «Da rivedere» with its optional «Cosa non va?», the pencil (the note edited
in place in `NoteEditBox`, shared with `NoteCard`, here `explicit`: «Salva» and «Annulla» under it, Enter saves,
Shift+Enter a new line, Esc cancels without closing the sheet, leaving the box saves nothing; a changed text is
never dropped without «Scartare la modifica?» — «Continua» or «Scarta» —, asked by «Annulla» or Esc, and by the
sheet's X, Esc or «Vai al passo»), the bin, and «Vedi la versione dell'IA» once the note was
changed. Every proposal, a bare mark too and one that no longer lands, offers «Sposta l’evidenziazione» (the
passage's boundaries by hand: Luca, «l'evidenziatura l'IA me la fa, però devo poterla modificare»): the sheet closes,
the reader shows `MoveProposalBar` (portalled, fixed at the foot, the page's width on a phone; one on the page at a
time, `assistantProposalsStore.moving`, which a removal, the feature switched off or its reader going ends) with the passage's words
selected in the text (only when they are still at their offset) and the focus on it; meanwhile the selection popup is off
(`ArticleBody`'s `selectionPopup`) and a click in the text opens nothing (a drag ends with one, on the very passage), nor
Enter or Space on a sign, a reference or the update notes' toggle, and
a changed note in the sheet asks first («Scartare la modifica?»). The new words
are a drag or a touch, or Maiusc+frecce from the keyboard (Ctrl or Alt a word at a time, `Selection.modify`, wherever
the focus is but in a field, under a dialog or on a key already taken) with «Sposta l'inizio» / «Sposta la fine»
choosing the edge (`setBaseAndExtent`; a backward drag makes it the start); on a touch screen with no fine pointer
(`pointer: coarse` without `any-pointer: fine`: an iPad with a trackpad keeps them) the help says «Tieni premuto su una
parola, poi trascina le maniglie» and those two buttons go. A press on the bar does not read the selection it empties
(iOS does, as the finger lands, and sends the click late): it lasts until the bar's click has been handled, or 400 ms
after the release, then puts back the words selected as it began — never words the user had let go of, and never a
`preventDefault` on the press. The title and the help are the bar's `aria-describedby`.
While open the bar says its room at the foot of the window (`ui/notifications/footBar.ts`, 0 as it closes), over which the
notifications' bottom stack rises (`NotificationHost`, as `--foot-bar` on the stack alone: rewriting the root's style
while a notification animated crashed headless Chromium's page, one row in four). The focus goes back to the block's sign after a move or «Annulla». They are read as a note's anchor is, as selected (`getSelectionAnchor` over the
reader's text root, its projection; root rule 23), 1–2000 characters, and «Sposta qui» or Enter sends them
(`PUT …/proposals/:id/range`, `moveProposal` in the store, the note's state unchanged); Esc leaves. A passage removed
meanwhile in another tab (404 «Proposta non trovata») goes, and the move says so («Evidenziazione non spostata: …»),
where a state or a note written on it goes quietly. Once moved, the card
offers «Vedi l'evidenziazione dell'IA» (`HighlightProposal.originalText`, the server's `assistantRange`).
`rangeFromPlainOffsets` (`utils/selectionOffset.ts`) is `plainOffsetAt`'s inverse. A shape per state, never colour alone. The dossier's rows carry the traffic light (`AiReviewSignal`,
`utils/aiReview.ts`): a red flag if one item is to review, else a yellow dashed ring if one waits, else a green
tick, nothing if the application wrote nothing — in the row's toggle beside the notes' count, articles and decisions
alike (`PracticeRowShell`, `RowDossier.aiReview`); its words
(«2 da validare · 1 da rivedere») are its `title` and in the row's name, its counts the server's `assistant_notes` on
the item (`serverFieldsFromApi`).

## An application's glosses

**An application's glosses** (D8: the server's side in PR #366, spec `docs/superpowers/specs/2026-10-29-d8-glosses-design.md`) are notes an application wrote on a passage of a dossier entry, validated
by the user: `Proposal.kind === 'gloss'` (`color` null, the note never empty), on the same routes, store, states,
boundary move and bin as the D7b passages, behind the same `assistant_passages` switch (the web shows a gloss saved
while `assistant_glosses` was on even once that switch is off; it never reads `assistantGlosses`). **A gloss is never a
mark**: `useEntryProposals` splits them out (`glosses`, and `glossAnchors` for the renderer: `GlossAnchor`, the id,
the offset, the words and the state) and never makes a `Highlight` of one, so it reaches no other reader, PDF, Forum,
Study Mode or practice, and no element of it enters the text (root rule 23): `renderArticleHtml` and
`renderDecisionHtml` take `glosses` and only count them on the block's sign (`BlockAnnotations.glosses`,
`data-glosses`, `.vlx-sign-gloss` with the state's shape, named apart by `signAriaLabel`: «…; 2 glosse dell'IA: 1 da
validare · 1 validata»); «Nascondi evidenziazioni» leaves them, a gloss is a note. The projection tests run with glosses
on. Where the reader has room they are cards in the column beside the text, with the reader's notes and the
discussions (`AnnotationMargin`, «The notes beside the text» below); the sign focuses the block's first card;
«Sposta» gives the focus back to the card (`MoveProposalBar`'s `focusAfter`), or, narrow, to the sign found by the
gloss's words (it has no mark). With less room — a phone, and the norms' column of a dossier that has decisions too —
the column is not drawn and the block's sheet lists the block's `GlossCard`s first (44 px on a touch screen). A card (`GlossCard`, its passage's words its `aria-describedby`): the state in words and shape (feminine, as the word:
«Validata»), the passage's words on one line,
the text, then «Valida» and «Da rivedere» (toggles, `aria-pressed`, waiting while a write is out), «Modifica»
(`NoteEditBox explicit`; an emptied text is not sent), «Sposta» (`MoveProposalBar`, named «Sposta la glossa») and
«Rimuovi» (the bin's «Annulla», «Glossa rimossa»); «Cosa non va?» while flagged (`ReviewComment`), «Vedi la versione
dell'IA» once edited, «Vedi il passaggio dell'IA» once moved. Hovering a card or focusing anything in it shows its
words with the CSS Custom Highlight API (`useGlossPassage`, `utils/glossPassage.ts`, `::highlight(vlx-gloss)`: the
discussion's tint, one passage on the page at a time). A gloss whose words no longer land is listed under the text
(`LostGlossesList`). **Every visible word that names one is in `constants/glossWords.ts`** (`GLOSS_WORDS`), and only
there: «glossa» is also the Forum's discussion on a passage, and the owners may choose another word.

## The notes beside the text

**The words a note or a gloss is being written on** (12 Dec 2026, the owners' walkthrough): the browser's selection is lost
when the focus moves into the editor, so the reader's surface (`ArticleTabContent`, `DecisionReadingSurface`) keeps the
span marked while the editor is open — `useComposingMark`, `utils/composingMark.ts`, `::highlight(vlx-composing)`, the
selection's stone a step stronger — for a note's anchor (`useAnnotationActions`' `noteAnchor`) or a gloss's draft passage
(`useDiscussionWiring`'s `draft`), cleared as the editor closes or saves. No element is added and no character changes
(root rule 23). The composers name what they are on in the app's type, on a rule, never the text's serif italic: «Nuova
nota» in the margin's card (`NoteDraftCard`), «Nuova nota sul passo» in the panel's «Note» (`NotesPeekPanel`, a card of its
own for an anchored note), «Glossa sul passo» in the gloss composer.

**The notes beside the text** (A4 §6, the owner, 3 November 2026: «vorrei la visualizzazione delle note allo stesso modo
dei commenti di Microsoft word e non in pop-up»): `AnnotationMargin` (D8's `GlossMargin` generalised) wraps the text of
every reader — the article (`ArticleTabContent`, a row and a window alike), a decision (`DecisionReadingSurface`), a
dossier's entry (`DossierItemReader`), Study Mode (`StudyModeContent`, around its centred column) — and stands its
cards in a column on the right, as a word processor's comments: the reader's anchored notes (`NoteMarginCard`: the
words on one line, the text, «Modifica» in place with «Salva» and «Annulla», never emptied, «Rimuovi» with its own
«Annulla»), the passage discussions with colleagues (`ThreadCard`: the words, title, author, replies, «Apri glossa»),
an application's glosses (`GlossCard`) and the editor of a new note (`NoteDraftCard`, «Nuova nota», its field focused
once it has its place, so the page does not scroll to the column's top). Each card at the height of the first line of its
words, read from a DOM range of the text root (`rangeFromPlainOffsets`: nothing added to the text, root rule 23), pushed
down under the card above when they would overlap, in the order of the text (`placeGlossCards`, `utils/glossLayout.ts`,
pure; words with no box, in the folded update notes, under the card before), placed by a `transform` (160 ms after its
first place, taken at once; none under reduced motion; transparent, never hidden, until placed, so a focus given
meanwhile lands), measured again on every redraw, reflow or card that grows (`ResizeObserver`s); only what lands makes a
card (the lists under the text keep the rest). The column is drawn where the reader has room for a text still readable
beside it — the wrapper measured in script against `MARGIN_MIN_REM` (52rem; `vlx-glossed` on the wrapper, `index.css`),
so a new note knows where to go before any card is there — and something to put in it; `onWideChange` says it is shown
once its cards are placed, `onRoomChange` whether there is room at all (Study Mode writes a note in its tools panel
without); a rem of slack once there, so a scrollbar the cards bring does not take the column away. With less room a new
note's editor is a sheet from the bottom (`NoteComposerSheet`, its X asking before a text written is dropped), and the
cards are the block's sheet's. What is written in a new note is the margin's, so it moves with the editor between the
column and the sheet; a new selection while something is written there does not take it onto other words (the note tool
takes every selection): the readers ask `keepDraft()`, which gives the field the focus again. Saved, the focus goes to
the note's card, else its block's sign, and is held on those words through the redraws the save brings — the server's
id makes a new card, the text a new sign — until the reader presses or moves it (10 s at most); given up, to the
block's sign. A card hovered or focused shows its words in the text (the
CSS Custom Highlight API, `utils/glossPassage.ts`; a gloss's card through `useGlossPassage`). «Rimuovi» hands the focus
to the next card, else the one before, else the block's sign found again after the text redrew (`signAt`), else the
nearest sign; Esc on a card (not a field's own) goes back to its block's sign. A note's wavy words clicked go to its card,
else its block's sheet (`useInlineNoteAnchors`, `useNoteOpener`; no popover). `InlineNoteComposer` and
`InlineNotePopover` are gone.

**The note tool** (A4 §6): `NoteToolButton`, a word processor's split button beside the highlighter in the four reading
bars (the article's computer row and its compact form; the phone's row only while the tool is on, so it can be turned off
where there is no Esc — it keeps the selection bar's «Nota» otherwise —; the decision's; Study Mode's header from 640 px,
mounted only there, since a button hidden by a class keeps the tool alive; the dossier reader's actions). Its words are
read as the press starts, as the highlighter's (`InkSelection.note`). Its left half is the tool: with words selected it
opens the editor of a note on them at once; with nothing selected it turns the tool on (`aria-pressed`), and every
selection then opens the editor as it is released (`SelectionPopup`, `useInkOnRelease`), the words exactly as selected,
with no selection bar, until it is pressed again or Esc. One tool at a time: `readingTool` is `'highlight'`, `'note'`
or null. Where the reader has discussions (the article, the decision) its menu («Tipo di nota») chooses «Nota personale»
or «Glossa» (`noteToolKind`, session-only: the discussion's composer, `onDiscuss`); elsewhere it is the toggle alone and
writes personal notes. The two buttons share their life (`readingToolLife.ts`): the selection read as a press starts
(`InkSelection.note`), Esc, and the tool off when the last button holding it leaves the screen.

## The wiring and the server's contract

The wiring follows the server's contract (`services/assistantService.ts`). `GET /api/features` says whether the
feature is on, read as the app starts (`useAuth`) and as the dossier page mounts; a 404 «Non disponibile» from a
route turns it off again. `store/assistantProposals.ts` is a store of its own, keyed by entry id and filled by the
entry's reader from `…/items/:itemId/proposals`: the marks never enter the app's highlights, so Study Mode, the Forum,
environments and the PDF never receive one, whatever the note's state. `useEntryProposals` serves the entry's
reader: an article's `ArticleTabContent` and a decision's `DecisionReadingSurface` (its `dossierItemId`), each given its entry's id, the dossier from `CurrentDossierContext` (`DossierDetailView`). It asks
nothing outside a dossier entry, with the feature off or on a text shown read-only, and draws the proposals with the
reader's own highlights (a decision's downloads keep only the reader's); one whose words no longer land is listed under
the text at every width, as the application's, with its note and the sheet's actions (`LostProposalsList`), never
in the reader's own boxes (`LooseHighlightsList`, desktop only, and `UnmatchedAnchors`). Each
write takes the server's answer and moves the row's light by one (the old state down, the new up). The bin removes at
once and offers «Annulla»; the `DELETE` leaves when the notification closes, when the entry's reader goes (its row
closed), or at `pagehide` as a `keepalive` fetch (the removal refreshes the token first, since that fetch cannot), never
after a logout drops it. Sent early, its notification goes too, «Annulla» with it. A reading never draws back a removal
waiting or out; a refused `DELETE` puts the passage and its count back. Each write reads the state it replaces as the
answer lands, and only the latest action's answer is taken (an earlier one landing after it is dropped); while a write
is out the checkbox and the flag wait (`busy`, `aria-disabled`, still focusable). An answer landing while the passage
waits behind «Annulla» is what «Annulla» puts back, the server's state. A 404 «Proposta non trovata», on a write or a
`DELETE`, is a removal done: no error, nothing put back. Errors are read as `apiClient` rejects them (`{ status,
message, data }`): the server's `detail` is what the notification says. A state that changes is said in a `status`
region; the focus comes back to the pencil after editing, and to the sheet's list after a bin; «Cosa non va?» also saves on
Esc. On a narrow card the three buttons go under the label (`flex-wrap`). The flag is read once as the app starts
(with the user's data) and as the dossier page mounts; on again after an off, the dossiers are read again for their
lights. A 404 «Non disponibile» also clears the items' `assistantNotes` and
`assistantNote`, so no light or control stays; a logout empties the store; a share link or a JSON export carries
neither field (`shareableDossier`). Trashing a note entry an application wrote takes its count off its article's light
(`trashDossierItems`, `shiftAiReviewCount`). A note entry an application wrote (`assistantNote` on the item, contract §3) has the same controls
(`AiNoteEntryReview`, in the free notes and under an article; its bin is the row's own removal): its writes replace
the item's text and state from the answer and move the light of the article it is about.

The "Evidenziazioni" box under
the article now lists only what no sign can reach (`LooseHighlightsList`,
desktop): highlights made in the Brocardi sections (`<article>/brocardi/ratio|spiegazione`, still
loaded by the prefix queries and labelled «Sezione non più disponibile · Ratio» since the sections went,
D-078 — `retiredSectionLabel`, which also heads such a note in `NoteCard`, so its quote is not taken for
the article's words) and highlights whose text changed — without it they could no longer be removed.
