# The article's page: frontispiece, «A margine», toolbar

The dashboard article view (`ArticleTabContent`) composes: `ArticleBody` (renders
sanitised HTML + hosts `SelectionPopup`), `useArticleMarkers` (turns raw text into
HTML with highlight `<mark>`s and wavy note anchors), and the toolbar
(`ReadingToolbar`; R3, «prima il testo»: one line over the text with a hairline, no box — the status in words,
`VersionStatusChip`, «In vigore dal 1° gennaio 2005» with the date in full, and «Allegato N» (`shownAnnex`: never a
code's own); on a computer «Note» and
«Evidenziazioni» with their counts (`NotesHighlightsButtons labelled`), the highlighter (`HighlighterButton`, A4, below),
«Al dossier», then «⋯» («Altre azioni sull’articolo»: the quick norm, the glosse, «Cerca nel testo», «Copia»,
«Copia link Normattiva», «Condividi link», «Esporta…», «Testo alla data…», «Confronta con…»); on a phone the
highlighter's toggle, «Al dossier» (icons) and «⋯» on the status's row, «⋯» adding Study Mode, the source and, last
under its own title, the inks (the compact bar of a window and of the phone's reader: «Note», «Evidenziazioni», the
highlighter and «⋯» with the glosse, «Cerca nel testo», «Copia» and «Copia link Normattiva»; on a phone the toggle and
«⋯», the inks in it); the highlighter and the inks are not offered on a text that takes no highlight (`lockedReason`); quiet
neutral buttons, 36 px on a computer and 44 on a phone; «Cerca nel testo» says «Chiudi la ricerca nel testo» only while
the window is pointed at this very text (`useFindWindowScopedTo(…, exact)`), else it points the window here. Nothing of it is inside the text root, root rule 23). Keys are `buildItemKey(norma)` and
`uniqueArticleIdFromNorma(norma)` from `utils/normaKeys.ts` — the dossier reader
uses the same two functions, and they must stay byte-identical or annotations
made on one surface stop appearing on the other.

**The article's frontispiece** (R1, G-808; F11, collaudo T166): in the «lettura pulita» (a computer's search) the act has
no head of its own. The article that hosts the act's row of commands opens its page on a frontispiece over the rubrica
(`[data-article-front]`, out of the text's root: rule 23): the act's name small, with its estremi (`ActHeadSlots.front`;
`actIdentity`, only when they carry a date or a number and differ from the name: a bare «c.c.» adds nothing), and under
it the article's version, drawn there by its toolbar (`ActHeadSlots.headStatus`, the place the article gives with
`setHeadStatus`): under the rubrica, over a rule, in a place of the page's own between two blocks of the text
(`search/TextSlot.tsx`, `data-reader-slot`, put back after every redraw), or in the frontispiece when there is no
rubrica. A window names its source in its frame and has none.
The version's day is written in words at every width («In vigore dal 17 luglio 2024»): the phone's figures («17/7/2024»,
LC70) read as a second format and are gone.

**A decision's «A margine»** (R6) is the same column of voices (`DecisionReadingSurface`): Estremi, Passaggi chiave,
Le tue note, Glosse, Evidenziazioni, the same for every court; closed but the Estremi (in a window it stands over the
text) and remembered for the session; «Glosse» is the discussion (opened it opens and comes into view, closed it closes
the discussion), and a note written from the text opens «Le tue note».

**The article's page** (refinement 2, R4 and R5; G-811, G-812, G-740). **«A margine»** is one column of voices, never
tabs (`MarginVoice`: a heading that holds its toggle, its count beside the title, its body kept while closed):
«Giurisprudenza», «Rinvii ad altri atti» (`utils/crossActReferences.ts`: the norms of other acts the text cites, read
with the matcher that draws its links, each once with how often; a reference inside the act being read is left out
until the core tells the two apart, F1), «Glosse», «Le tue note», «Aggiornamenti» (Normattiva's notes by their call and
first words; whole, at the foot of the text), «Schede di studio» (only where Learn is: `useFeaturePresence('learn')`,
G-776) and «Vigenza» (the version, «Testo alla data…», the source). `ArticleTabContent` draws it (`marginPanel`) in the
«lettura pulita»'s sheet, in a phone's reader and, for a window beside, in the row's shared place (`windowPanel`); a
dossier's reading on a computer keeps its own page for now (the bar's «Note» and «Evidenziazioni», the glosses beside
the words, the sections under the text), and so does the phone's full-screen reader. **Beside the text**, 17rem (with «Larghezza del testo: Contenuta», all
the room left once the text has its wide measure, G-841) at
2.75rem from the text's column (all the room the margin leaves, or the reading measure with «Contenuta», `frame.md`: the notes' own column and the margin never
stand together), pinned under the bar and scrolling on its own, in the sheet from 1100 px of window
(`MARGIN_BESIDE_QUERY`, Tailwind's `beside:`, `--breakpoint-beside`; `theme.test.ts` keeps them equal) — there every
voice is open, and the reader closes the column with the bar's switch or ⌘. (`useMarginShortcut`; `usePanelClosed`, for
every text read in the tab; closed with the focus inside it, the focus goes to the switch) —; **under the text**, its
voices closed, in a narrower sheet and on a phone. Whether it is beside is known at the first draw (the window's width
and the host, never a measure taken after it: that opened every voice a moment later and moved the page). What the
reader opens or closes holds for the session, each place on its own (`useMarginVoices`). Only where the margin is in
sight beside the text (`marginAtSide`: the sheet's column, a window's shared place) is a note on a passage written in
«Le tue note» and a sign's notes or glosses read there; under the text the margin is a screen away, so the note's
editor (`AnnotationMargin`, its sheet on a phone) and the block's sheet stay where the words are, and the voice writes
free notes only. The whole index of the case law is `CaseLawSection` under the text, in the text's column: the voice
opens it («Cerca le decisioni»; for an act of the Republic, after a second of reading and once a session for each article, the
first three decisions of the Cassazione and «Tutte le N» take the command's place, R3 G-810: `caseLaw/CaseLawPreview.tsx`,
the index's own cached first page, a voice closed or out of sight asking nothing, the answer kept for the page load
(`caseLawPreviewMemory.ts`, forgotten at logout); none found or the court not answering, the command again) and says when it is open (`open`, `onOpenChange`; closed by the page the section is not
drawn, and closed from its own heading the focus goes back to the voice); opened or closed from either place it is
remembered for the host (`caseLaw/caseLawOpen.ts`); in a window, too narrow for an index under its text, the index is
the voice itself. A voice asked for from elsewhere (a sign in the text, a tool, «Testo alla data…», a phone's «⋯») is
opened and brought into view (`revealVoice`); a voice never takes the focus or moves the page by itself.
**The bar** with «A margine» is six tools (`ReadingToolbar`, `marginInTabs`): «Evidenzia» with its arrow, «Nota»,
«Glossa» — their word from `beside`, icons below it and in a window (`data-tool-word`); on a text that takes no mark
they stay in their place, off, and say why (F22) —, then the dossier («Al dossier» on the web, «Alla pratica» in the
app: `constants/dossierWords.ts` by `useDossierWords`, the one file `pratiche.guard.test.ts` lets say the web's word;
the same words for the commands that put a source somewhere, for the choice they open and for what they say after —
the table's «Aggiungi a un dossier…», its window and the save's notices, a row's and a decision's «Aggiungi al
dossier» with the mark «Nel dossier «X»» beside it, the space with its search, its empty lines and the new one's name,
the history's menu: a command and the space it opens never say two words. Inside a dossier's own page the words are
still «pratica» on both surfaces),
«Altre azioni» — which also holds «Evidenziazioni», the way to their space under the bar now that the bar has no button
for it — and the margin's switch. Nothing else stands on the line: the row's commands («Apri
accanto», «Togli dal tavolo»: `rowItems`, from `PracticeArticleRow`, whose row has no header in the «lettura pulita»)
and the act's («Considerando dell’atto», «Esporta PDF della norma», «Rimuovi l'atto»: `ActHeadSlots.actItems`) are
entries of «Altre azioni» after the article's own; a window keeps its «Chiudi la finestra» in sight. **The sheet's
gutter** is its inset (`--banco-inset`: 32 px, 64 px from 1100 px), and from 1100 px a printed comma number hangs in
it, outside the text's left edge (`spike/banco.css`: the text's own marker, moved; no character added, rule 23) — in an
article whose numbers all fit it: the renderer marks a comma whose number does not («1-quater.»: `data-marker-long`,
`GUTTER_MARKER` in `articleRender.ts`), and such an article keeps every number in the text. The commi the act prints no number for get the core's ordinals in the same place (R2, G-809): `commaOrdinals`
writes `data-comma` on a comma block only when the core's `commi` (contract 2.1.0) give every comma's start on a block's
first word and its first characters match the text — all or none, never for an article of one comma — and the
stylesheet draws it with `content` (`spike/banco.css`): no character of the text (rule 23).

**«Considerando»** (`/considerando?tipo=…&anno=…&numero=…&n=26`, `components/features/recitals/RecitalsPage`; the reading
alone of the core's spec `2026-11-17-eu-recitals-design.md`): the recitals of a regulation or a directive of the Union,
opened from the act's commands (`RecitalsCommand`, which asks the router only for such an act: the practice's parts draw
without one), gone to by number or kept by a word. `/fetch_recitals` once per act per session; an empty or failed answer
is not kept. The text is drawn as it comes, a paragraph a line, with no marks: a highlight or a note on a recital would
freeze its text (root rule 23) and is decided apart.

**The source's link** («Copia link Normattiva», `utils/normattivaLink.ts`): for the hyperlinks of a filing. It copies
the address the API returned (`norma_data.urn`; in the dossier the fetched article's, the stored item's only if that
has none), never one built here: the code's annex and the version marker come with it (`!vig=` empty for the text in
force, `!vig=<day>` for a past text, `@originale`). An undated one is fixed to a day only where Normattiva would open
another text (`linkPinDay`; it answers an undated URN with its latest version, also one not in force yet, G-355): a
closed window served as today's (`historical`, or `citeAs`) to its last day, an announced change (`upcoming`) to
today. One `navigator.clipboard.write` puts the address as `text/plain` and
the citation as a link as `text/html` (`<a href>` with `citeNorm`, or a past text's `formatNormCitation(...).short`),
so Word or Pages paste the linked citation and a plain field the address; with no `ClipboardItem`, or a refusal, the
address alone (`writeText`). Only `https` addresses of Normattiva or EUR-Lex are copied (a dossier can be imported):
otherwise the action is not offered. An act of the Union says «Copia link EUR-Lex» and copies the act's address
(EUR-Lex has none per article: said under the entry and in the toast). It is locked where «Copia» is
(`copyBlockedReason`); in the dossier where «Copia citazione» is; the past-version banner offers it beside «Copia
citazione» (`copy_link`).

## The folder `features/search`

`features/search/` — `ArticleTabContent.tsx` (the reading surface),
`ArticleBody.tsx`, `NotesPeekPanel.tsx`, `AnnotationMargin.tsx` and `MarginCards.tsx` (the notes beside the text),
`NoteComposerSheet.tsx`, `UpdateNotePopover.tsx` (a Normattiva update note,
opened from its `(119)`), `BlockAnnotationsSheet.tsx` (everything a block holds, opened from its sign),
`NoteToolButton.tsx` (the note tool), `NoteCard.tsx`, `LooseHighlightsList.tsx`, `HighlightsActionsPicker.tsx`, `ReaderSpace.tsx` (the toolbar's spaces), `ReadingToolbar.tsx`,
`SearchPanel.tsx` (streaming merge logic; the stream's closing `kind: 'time_budget'` line raises «Caricamento interrotto» with `notify`, and «Carica i mancanti» appends the missing articles to
`searchQueue`, D-323), `CommandPalette.tsx` (no text under 11 px and its steps, «Gestisci»,
the close button and the filters 44 px on a phone — `CommandPalette.test.tsx` reads the file; its colours are
checked in `theme.test.ts`), `SearchField.tsx` (the search page's field)
and `GlobalSearch.tsx` (the palette and the managers it opens, mounted by `Layout` — see gotcha 27),
`TreeViewPanel.tsx` (the article index window).
