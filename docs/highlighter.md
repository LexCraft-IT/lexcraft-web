# The highlighter

**The highlighter** (A4, the owner's decision of 3 November 2026; spec `2026-11-03-a4-highlighter-and-notes-design`):
a word processor's split button, `HighlighterButton`, in the four reading bars — beside «Evidenziazioni» on a computer
(`ReadingToolbar`, its compact form too), in the decision's bar, in Study Mode's header, with the dossier reader's
actions (it has no bar), over a Gymnasium lesson's text —, never on a text that takes no highlight. Its left half is the
tool, an icon over a bar of the ink (the tint inside its ink; dashed for «Nessun colore»), named «Evidenziatore
(giallo)», `aria-pressed`: with words selected in a reading text it applies the ink to them at once; with nothing
selected it turns the tool on, until pressed again or Esc (taken in the capture phase before Study Mode's or the lesson's
Esc, never from a field, a menu, a dialog, a popover, the find window or a notification, nor under a modal dialog). The press keeps the selection: the
button prevents its `mousedown`, and the selection is read as the press starts (`readInkSelection`, over the texts
registered in `utils/inkTargets.ts` by each reader's `SelectionPopup` and by `LessonText`). Its right half («Colore
dell’evidenziatore») opens the inks under «Colore dell’evidenziatore — uso suggerito»: the four colours as
`menuitemradio`, each with what it is suggested for, a hint (any colour is free for anything), then «Nessun colore»,
which takes highlights away; as in the word processor, a colour chosen applies to the words selected (read as the menu
opens, or as the press on its arrow started), or turns the tool on with it. On a phone the row has the toggle alone
(`toggleOnly`) and the inks close the «⋯» under the same title, each named for what it sets («Evidenziatore in verde,
uso suggerito: …», «Evidenziatore senza colore: …»), which there only sets the ink. **The ink**: the colour is
`settings.highlightColor` (H1, kept on this device with the other reading settings, yellow until chosen, and yellow
again for a save holding anything else — the persist `merge` checks it, `isHighlightColor`); «Nessun colore» is
`highlighterEraser`, session-only, so after a reload the ink is the last colour (`setHighlighterInk`,
`useHighlighterInk`). **The tool** (`readingTool`, session-only, one for the whole app, absent from `partialize`): on,
`SelectionPopup` shows no bar and applies the ink to every selection as it is released (`useInkOnRelease`: a mouse's
`mouseup`; a finger's selection once the finger has lifted and the selection has stood still for 700 ms, since the
handles move it unseen and the long press's release would take one word), a click selecting nothing going its own way; the container takes
`vlx-inking`/`data-ink`, the highlighter's or the eraser's cursor (`index.css`, nothing in the text); it goes off at
logout and when the last bar holding a highlighter unmounts. **The rules** (`utils/highlighterRules.ts`, `planInk`,
pure), the same with the tool, the button, the menu, the popup's «Evidenzia» and H, and Study Mode's keys 1–4, over the
user's own highlights only (an application's passages and glosses, a decision's key passages are never touched), as
the owner set them (5 November 2026: «sovrascrive altri colori se presenti e non cancella il resto, se ripassa sopra lo
stesso colore soltanto, cancella»), the colour a selection passes over being the one seen, the innermost highlight's in
the renderer's own nesting (`byNesting`: the later start, then the earlier end, then the later highlight): over the
ink's colour alone (spaces and punctuation aside) → the ink taken away where it passes, from every highlight of it there; over anything
else — plain words, another colour, a mix — → the ink over the whole selection, the other colours giving way where it
passes (the parts outside kept), the ink under them showing where it lay already (the one highlight of another colour
selected whole is recoloured in place, `PUT`, unless it meets one of the ink, to which it is then joined, a new row);
«Nessun colore» → the piece out of everything it touches, nothing over
plain words. **Never two highlights of one colour overlapping**: what a gesture lays down in a colour — a new
highlight, a piece recoloured, the parts a cut leaves — is joined to the highlights of that colour it overlaps or meets
across spaces alone and never across a block's start (`joinSameColour`, the note of the first joined kept; the readers
give the starts, `blockStarts`, a lesson its lines', `lineStarts`), so highlighting the words beside a highlight
lengthens it, and the parts that highlights of one colour stacked one on another leave are one each side (the owner's
duplicates, 5 November). The same highlight is never made twice: the rules read the store's highlights as they apply
(`useHighlightInk`, never the last render's, which a second gesture before the screen caught up would find without the
first), a key held down (the bar's H, Study Mode's 1–4, the lesson's H) highlights once, and the store makes no
highlight identical to one it holds — words, place, colour and text (`holdsHighlight`, in `addHighlight` and in the
parts of `editHighlights`). **Whole
words** (the owner, 5 November 2026): a selection that cuts a word takes it whole, for every gesture; with Alt held
while selecting, the piece exactly (`utils/inkSelection.ts`: widened in the DOM, never past a block or a `<br>`, where
the projection would join two words; `getInkAnchor` for the readers, `inkRange` for a lesson; a note keeps the words
as selected; Alt is read from the press that made the selection, while it stands as made; a selection made from the
keyboard, Shift and the arrows, is taken as made, as a word processor takes it). The cut is
the word processor's: the parts outside the selection stay, trimmed of whitespace (`partsOf`), recreated with `POST`,
the server's `note` copied to them. **A highlight from the Forum is cut like the others, its author kept on every piece**
(9 November 2026, over the server's #411 and #412; gotcha 21): its words keep their author through a cut and a colour
(`InkMark.author`, its suggestion and first author) — its first piece keeps its row (`reshape`: `PUT` of the range and
the colour, `sendHighlightUpdate`), the others are made from it (`POST` with `splitFrom`, under its server id once it
has one: the server copies the author), and the pieces show the author at once; only highlights of one author are
joined, and the ink never takes words from a highlight of its colour by another author (it leaves them to it). Ctrl+Z
puts the row's range back with a `PUT` and deletes the pieces; a range refused takes the gesture back. One with no
offset is never cut nor joined: removed or recoloured whole; the ink laid beside or over it leaves its words to it.
`useHighlightInk` turns a plan into the store's calls: a new highlight (`addHighlight`, the article's MERL-T
event kept) or a change (`editHighlights`). **No notification** (the owner, 5 November 2026: «l'avviso per le
evidenziazioni lo toglierei proprio»): every gesture — a new highlight, «Fai tua», a cut, a colour, «Nessun colore», a
removal from a sign's sheet — is said to a screen reader alone («Testo evidenziato in giallo», «Evidenziazione
rimossa», «Evidenziazioni rimosse», «Evidenziazione cambiata in verde»), and Ctrl+Z (⌘Z) takes the last one back, one
step, with no time limit, while its text is on screen (`useHighlightInk` counts its reader's text, `store/textsOnScreen.ts`;
see «Destructive confirmations»). «Questa occorrenza è già
evidenziata» is gone from the highlighter: the same words in the same colour take the highlight away. «Fai tua» on a key
passage is no gesture of the highlighter: it creates in the saved colour, whatever the ink, with no notification and
Ctrl+Z as any highlight made (and still says «Questa occorrenza è già evidenziata» for a passage already made its own). A cut's removals wait for its parts to be saved: a
page that goes before keeps the highlight whole on the server, and a part refused takes the gesture back. **What a colour means is each user's** (the owner, 29 October 2026: «solo etichette» — the four colours stay, no colour
is added, only the words for them change, so no highlight, colour key or anchor moves, root rule 23): the default is
`HIGHLIGHT_COLOR_MEANINGS` (yellow «Punto centrale», green «Condizione o presupposto», blue «Definizione o eccezione», red
«Da rivedere»), and a user's own are `settings.highlightColorMeanings` — only the colours given one, trimmed, 1 to 40
characters (`normalizeHighlightMeaning`; the persist `merge` drops anything else, `sanitizeHighlightMeanings`, and a
meaning written back to the default is no meaning of one's own), kept on this device with the other reading settings,
never sent to the server or to an application (the MCP tool's description gives the defaults). Whatever words a
colour's meaning reads it through `useHighlightColorMeanings` (`highlightColorItems` takes the meanings; its names lower
the first letter, not an acronym the user wrote). Beside the highlighter one gear and only that (no «?»: the menu
already explains), named and titled «Impostazioni di lettura» since 22 December 2026
(`READING_SETTINGS_LABEL`: it opens Impostazioni at «Larghezza del testo», `#lettura`, the colours' meanings right under it), the trigger's look with 44 px of width on a phone — the article's bar, the decision's, the
dossier reader's; on the phone's «⋯» «Cambia il significato dei colori» (`CHANGE_MEANINGS_LABEL`) is the entry after the inks; none over a lesson; none in Study Mode
(`meaningsGear={false}`, and since LC84 no entry in its settings panel either: going to the Impostazioni page would
leave Study Mode and lose its state, Bill); and none in the lesson's article sheet on a phone (`ui/Sheet` keeps the focus inside it, a
dialog over it would fight it: Impostazioni stays the user menu's there). The phone's entry opens Impostazioni at «Significato dei colori» (`openSettings('colori')`, `/impostazioni#colori`):
LC84, Impostazioni is a page (`features/settings/SettingsPage`, below). No gear inside a lesson (`CitationPanel`):
going to the page would end the lesson.
`HighlightMeaningsSection`, after «Tipografia»: a field per colour (its dot and name as the label, the default as
placeholder, `maxLength` 40, 44 px on a phone, `FIELD_TEXT`), saved when left or on Enter, an emptied one keeping the
meaning it had (said in the section's status line), Esc giving up a change without closing the dialog, and «Ripristina
predefiniti» (`aria-disabled` while nothing differs). Every way of highlighting takes the ink: `SelectionPopup` never asks — «Evidenzia» (named
«Evidenzia in giallo», `aria-keyshortcuts="h"`; «Togli l’evidenziazione», the eraser's icon, for «Nessun colore») and H
apply it at once, its icon in the colour bright on the popup's dark surface (`HIGHLIGHT_ICON_ON_DARK`, never the
highlight's tint, dark in the dark theme and transparent while highlights are hidden) —, a key passage's «Fai tua» (the
colour), and Study Mode's keys 1–4, which apply their colour and make it the ink. Sideways the popup is moved 8 px inside the window by its drawn box — the positioning
element's first child, the positioning element being `w-max` — (a `marginLeft` set as it is drawn). Study Mode's own keys leave alone a key a menu took or one pressed in a menu (Esc there closes the
menu, not Study Mode), every key while a dialog is open over it (`[aria-modal="true"]` anywhere in the document, the
focus inside it or not: Impostazioni opened from its settings — its Esc, arrows and digits are the dialog's), and H and N while text is selected (the popup's). A connected application no longer highlights a passage: it proposes a glossa, which has no colour (D8; the server answers its old route 410).
