# Learn: the review, «Oggi» and its missions

## The review

**Card review** (`/learn/ripasso`, `ReviewHome` with `StudyPreferences`; the session is
`/learn/ripasso/sessione?materia=&istituto=`, `ReviewSession`; `istituto` is read only with a known `materia`, as the
server refuses one alone, and passed back as the road spelt it): the server builds the day's queue and decides
what «today» is (Studia spec decision 18), so the web app never computes a due date; the one exception,
`nextReviewLabel`'s «Da ripassare oggi», is a display label. `useReviewSession` holds the queue: a card's
first grade is posted, «Di nuovo» puts it back at the end, and its later passes that day are practice,
never posted (the bar then shows the grades without intervals and «Ripasso di pratica: non registrato»).
Its key handler reads the queue from refs and every queue update checks the head is still the graded
card: a second key pressed between a post resolving and the re-render must not drop the next card.
Keys: space reveals (ignored on a focused button or link, in a field, under an `aria-modal` dialog or a
`data-find-overlay` layer), 1–4 grade after the reveal, Esc closes the article first, then asks
«Interrompere il ripasso?» while a card is on screen and at least one is graded (with none graded it leaves at once,
since stopping loses nothing — U1c, Bill's choice; with no card — the end, a failed read, the read on its way — it goes
back to Oggi too, as the header's button does); listed in the «?» dialog's «Ripasso» group. The question is K1b's
`WireConfirm` drawn from the header's «Interrompi», for the button and for Esc alike (U1c), no icon, its words the
session's count of cards graded (`summary.reviewed`, a «Di nuovo» counted; `reviewStop.ts`: «Hai ripassato 4 schede:
restano registrate. Le altre ti aspettano in “Oggi”.»); going on is the evident action (`emphasis="cancel"`:
«Continua il ripasso» filled and on the right, the focus on it, Esc), «Interrompi» outlined — nothing is destroyed,
so no red — and going on gives the focus back to the card (`focusBack`), where Space shows the answer.
**The lesson** (Gymnasium spec `docs/superpowers/specs/2026-10-19-gymnasium-restyle-design.md` §5.4; the Studia screens
spec §6 as rewritten for G2): the session is a screen of its own. `StudiaPage` draws it, with no heading of the area,
in `LessonFrame`: portalled to the body in the `lesson` band (`z-[70]`, over the sidebar, the floating buttons, the
feedback button and the plain toasts — the services' state is the user menu's since S1, out of reach until the lesson is left —; under the overlay band, so the article's sheet, the
confirmation and the toast — at the top, off the bar — cover it), with Tab fenced off from the shell (`#root`)
and the body: a dialog over it, or a popover the article portals to the body (a note being typed), keeps its own.
The shell is not `inert` — the command palette is drawn inside it — so a screen reader's browse mode can still reach
it. While the route's code loads, `LessonLoading` (`App.tsx`'s fallback) gives the frame its close button and Esc. Learn's own page, opened by its
address, waits with `LearnLoading`: nothing for 300 ms, then «Caricamento…» (LC112: it came in some 210 ms, the words a flash). The shell's full screen
(`focusMode`) is not used — it is a saved setting and leaves its own button on screen — and `Layout` is untouched. Three rows: the
header (the close button, «Interrompi», 44 px, and the progress bar, `role="progressbar"`, done of done and remaining,
where done are the cards out of the queue — a «Di nuovo» holds it still —; at each grade that moves it the ink — the
action's ink since LC16, 10:1 on its track (`vlx-lesson-ink`, `--vlx-gymnasium-bar`) — widens in one transition,
`dur.pop`, `motion-safe:` only (LC129: the stone head, the spring that caught up with it and the tremble are gone); «Restano N»
stays as screen-reader text), the card scrolling in the middle (beside it on desktop the article, `DossierItemReader`,
in a column of its own that scrolls apart; on a phone `ui/Sheet`, marked `data-find-overlay`; the panel closes when the
card changes; the scroll is keyed by step, so each card starts at its top), and `LessonBar` at the foot on every width (above the phone's safe edge, in the `pinnedBar` band inside
the frame), holding the one action: «Mostra risposta» (`Button size="lg"`, as «Inizia il ripasso») before the reveal,
the four grades after it — the interval the large text and the grade the small one, every button neutral but
«Di nuovo» (warning tone), 56 px, pressed with `active:scale-[0.97]`. The bar's line above the action says, in this
order, «Non registrato: riprova», «Ripasso di pratica: non registrato» once the answer is shown, or the note after a
grade (`useGradeNote`: «Torna tra 3 giorni» from `anteprima`, «Torna domani», «Torna in coda» for «Di nuovo», «Fatta
per oggi» for a practice pass that takes the card out; one second, `motion-safe:animate-vlx-note`, said politely to a
screen reader, never focused). `useReviewSession` does not say which grade moved the queue and is read only, so
`useGradeNote` reads the grade where it is given — `recordGrade` on a click, a key 1–4 on the window's capture phase,
with the session's own filters and nothing taken while a grade travels; a move with no grade behind it (a skip, a
new read) clears the note; keep its filters in step with the hook's.
The card (`ReviewCard`) is the area's tile — a sheet on the paper, no shadow or gradient — and comes in with each card
(the session keys it by step: opacity and a few pixels, 180 ms, `motion-safe:` only): the anchor's citation small in
slate sans above, question and answer in the reader's serif at the reading measure (`max-w-measure`), the question a step larger; the reveal
is the card's own motion (a hairline, then the answer, `motion-safe:` only; the celebration never touches the card);
the articles under the answer are 44 px buttons. Nothing else moves between a grade and the next card. The end (G8): one
card, centred (`lesson-end`), with no bar under it — the sentence («Hai ripassato 23 schede, 4 da rifare. Le prossime:
domani.», focused), the ring and the streak with its strip of the last seven days — the week, said once (`SessionEndProgress`, from the day's read) —,
and one primary action: «Continua», which reads the same session again, when the read of the session's scope still
counts cards for today (`cardsLeft`, `progress/today.ts`: due plus the new ones today allows; for a session narrowed to
one institute, G5, `instituteCardsLeft` over the road's read, `usePercorso`: the institute's due cards and its new ones
up to what the subject's read allows, never the rest of the subject), with «Torna a Oggi» a quiet link under it; else
«Torna a Oggi» alone.

**True/false and fill-in-the-blank cards in the review** (T209, spec §5): the bar shows «Vero» / «Falso» (keys V and F, or 1 and
2) or «Verifica» (Enter in the last gap; Enter in another gap moves to the next) instead of «Mostra risposta», and the card
draws one field per gap in the question's text — `clozePieces` blanks every `[[…]]`, so the words are never on screen before the
answer. `useReviewSession` checks the answer at once (`answer`, `cloze.ts`) and the server checks it again and decides: a wrong
answer is posted as «Di nuovo» with `risposta` the moment it is given (so it is not lost if the person stops), the card shows
«Risposta sbagliata», the whole text or the reason, each gap marked in words and by shape, and «Avanti» (Enter, 1) only moves
the queue; a right answer waits for «Difficile», «Bene» or «Facile» (2–4, `gradesAllowed`: no «Di nuovo» is offered or taken),
which is posted with `risposta`. A pass for practice is checked and shown but never posted. Space reveals question-and-answer
cards only. `useGradeNote` takes `answer` to leave no note for a grade the session will not take.

## «Oggi», the home

**«Oggi», the home** (`ReviewHome`, Gymnasium's home at `/learn/ripasso`, titled «Oggi» under «Learn» — L-37; the section switcher keeps «Learn»; spec
`docs/superpowers/specs/2026-10-19-gymnasium-restyle-design.md` §5.1–5.2, as rewritten for G1b and G8, over the progress spec
`docs/superpowers/specs/2026-10-13-studia-progress-design.md`, direction D «Registro vivo»). Reads: `useProgress` over
`GET /lingo/srs/progressi` (the last answer of the same subject stays on screen while a new one travels — dimmed
under the subjects only —, an answer is never shown for another subject, and an older one never overwrites a newer one) — once for the whole day, which draws the missions, the statistics and the subjects, and once more
for the subject chosen, made only while one is (`useProgress(materia, enabled)`), which draws the day block. The page is in
the sections' frame (`layout/PageFrame`, G6: the layout's full width, the heading at its left edge; the 768 px column
of G1 is gone). One column up to `xl`; from `xl` (1280 px) two, in full screen too (U1: the frame widens there, it no longer narrows to 896 px), a grid of `7fr` and `5fr`: on the left the day block, today's missions
and the full list, on the right the statistics and «Le tue materie» in one box over all the rows (`row-span-full`,
`self-start`; a fourth row of `1fr` takes what the right column has beyond the left, so it never stretches the left's
rows), `sticky` at `top-8` while it fits in the content scroller with 32 px above and below (`useFitsInScroller`, a
`ResizeObserver` on the box and the scroller; taller, its foot must scroll into reach) and the settings are closed. The
document keeps the order the owner fixed (L-24) — missions, statistics, list — with the day first (G8), and the grid only
places the right column; inside the tiles a sentence stops at `max-w-prose`. With no mission once read (a server without
the points, #253, or a failed read) the left column held the day block alone while the right ran past the window (G8c):
«Le tue materie» leaves the box then for the left column, under the day block — from `xl` only, and before the
statistics in the document, so the keyboard follows the eye; below `xl` nothing moves —; while the first read travels it
stays in the box, and after a failed read it stays on the left while «Riprova» reads again. The places held while the
reads travel are as tall as what takes them (P1, phone CLS 0.63 → 0), and only while they travel — no room is kept once
read: the date's line while the day's read travels, also when a subject's read answers first (two lines on a phone with
a subject); the large line on two lines under 390 px, where «23 da ripassare, 15 nuove» wraps, one from there; the cost
on two below `md`, and kept on two there while the subjects' read travels (it says the subjects once they come); the
missions' rows 58, 58 and 84 px on a phone, as theirs (the goal's with its line); «Le tue materie»'s strip held inside a
plain box, so React never keeps the strip, a scroller Chrome measured in its own coordinates, as the list's group. The
heights are a day's with cards to review and missions: a day done or a subject chosen leaves a small shift (CLS ≤ 0.03);
with no mission at all (a server without the points, no card yet) the missions' place goes when the read comes (0.15–0.22,
from 0.48–0.57 before). In that order:
1. **The day block** (`missions/DayBlock`, G8, the page's entry; on a phone «Inizia il ripasso» within the first 400 px
   under the bar): a tile, its weight the title's size, no coloured edge, a
   visually hidden `h2` «Il ripasso di oggi»; the day small, «lunedì 19 ottobre» (the title says «Oggi»; «lunedì 19
   ottobre · Diritto penale» narrowed to a subject); in EB Garamond, 30 px on a phone and 36 from `md`, what is on today, «12 da ripassare, 8 nuove»
   (`todaySentence`, a part that is zero left out); under it «circa 7 minuti · Diritto civile, Diritto penale e altre 2»
   (`estimateLabel` in `studiaLabels.ts`, `ceil(cards × SECONDS_PER_CARD / 60)`, 20 s a card, an estimate; the subjects
   from `todaySubjects` — those with cards due in the road's read by institute, the most first, then while today allows
   new cards those that hold some; nothing until that read answers — and `subjectsPhrase`, two names at most); and
   **«Inizia il ripasso»**, the page's one primary button (48 px, full width on a phone, an ink key; «Continua il ripasso»
   once the goal is met). With nothing left, «Hai finito per oggi.» and `nextDayLine` («Domani: 9 da ripassare.», a later
   day by name with its count, «Domani: altre schede nuove da imparare.» while new cards wait, which `prossimi` does not
   count, or none in the fortnight), and, while new cards wait, «Impara altre schede nuove», a secondary button that
   opens the settings (more of them is a setting: no practice session exists on the server) — narrowed to a subject,
   «Niente da ripassare in questa materia, per oggi.» and «Ripassa tutte le materie». With no card at all, how to start
   from an article (Ricerca, «+ Nuova scheda» under the text — Le mie schede has its own since G4, not named here) and
   «Accendi le schede della comunità» as its button, which opens the settings at the community's subjects; a failed
   first read says «Non riesco a leggere i tuoi progressi.» with «Riprova» and keeps «Inizia il ripasso» (the session
   reads its own cards), a later failed read says it under the last answer. `todayState` and `nextDayLine` decide it,
   pure, in `progress/today.ts`.
2. **«Le missioni di oggi»** (`missions/TodayMissions`): the day's three missions as compact rows, one under the other,
   each with its mark (drawn, never pressed), «8 di 18», its points («20 XP», «+20 XP» in ink once earned, said as «vale 20 punti» /
   «20 punti guadagnati») — on a phone always under the title, whatever its length, so every row has one shape; at the
   end of the title's line from `md` (`MissionRow`, both lists) — and a bar of 4 px, and the summary «2 di 3» over those with something to do today; no action
   of their own (the day block holds it). **The server
   decides them** (G1c, Gymnasium XP spec `docs/superpowers/specs/2026-10-20-gymnasium-xp-levels-design.md` §5.3): the
   progress read carries `missioni` (`MissioneServer`: state, `progresso`, `punti`, `principale`, `motivo`, `materia`), each
   `fatta` if and only if its credit exists, and `missions/missions.ts` (`missionFrom`, `allMissions`, `todayMissions` —
   the three `principale` —, `missionSummary`, `goalLine`, `soonLine`) only words them: the Italian titles («Impara 5 schede nuove»,
   or the server's lower target when fewer new cards are left; «Proponi una scheda», G-314), and the lines under them
   (`motivo: 'quota'`: «Le nuove al giorno che hai scelto non bastano: alzale per arrivare a 5.» — the quota never lowers
   the target, L-27 choice 5; a goal met for the streak under the mission's 10 reviews says so; the subject of
   «materia-ferma»). Nothing is counted in the browser. A mission
   with nothing to do today (`vuota`) says so and leaves the summary; a goal the server counted with the queue finished
   under it says why. A mission done reads done
   (`.vlx-mission-done`: a quieter ink, struck through in the section's ink) and slides under those still open
   (`missionOrder`), except the due cards', the day block's own count, which stays first; done since this browser last drew
   it, a drop of ink falls into its box and the ink crosses its words first (`MissionMark`'s `drip`,
   `.vlx-mission-inking`, `MISSION_INK_MS`), then it moves (a moving row keeps its padding wherever it lands; the
   list's `-mb-3` takes the last one's back). «Tutte le missioni» keeps to the words. The targets are settings, not
   missions (G8): no «Cambia…» under the bars; one line under the rows, «Obiettivo e nuove al giorno: nelle impostazioni»
   with the gear's icon, opens the study settings in the band and focuses them (at the community's subjects when the
   new cards' mission has none to give). The goal's row keeps its line in sight (the red stamp that covered it is gone,
   G9); the summary counts the missions done and open, and with none to count (every mission empty: nothing due,
   nothing new) says «Oggi non c'è nulla da ripassare», never «0 di 0». While the first read travels the rows hold their places; a failed read, or no card at all, is the day
   block's to say.
3. **«I tuoi progressi»** (`progress/StatsBand`), one band: `StreakBadge compact` (the «§», the count with the bundle
   of five being filled as tally marks beside it, `StreakTally` — the fifth is the stroke across the four in the
   section's ink —, «Il primo giorno comincia oggi» or «giorni di fila · record N») and the current week; no ring of the
   goal (G8: the goal's mission says it, and «Progressi» draws it); under them **the level** (`progress/LevelBar`, G1c: «Livello 4», «oggi +45 XP», a quiet bar of `nelLivello` of `perIlProssimo` and
   «Ancora 138 XP per il livello 5», all from the read's `livello`, which the server computes; the user's alone, G-316 — never
   in the Forum, a public dossier or anything another user sees —, no title, L-27 choice 3, and never a weight of a vote,
   G-318; a read with no `livello`, `missioni` or `crediti` — a server without the points, #253 — draws no level bar and no
   missions: no «Le missioni di oggi» and no «Tutte le missioni», the band takes the goal's ring back (`GoalRing
   compact`) so the goal is still said, and the day block and the rest of «Oggi» and «Progressi» stay as before);
   the gear «Impostazioni dello
   studio» (`progress/StudySettings`: `SettingsGear` with `aria-controls`, and `StudySettingsPanel` — G6, the owner's
   «si estende il tab»: `StudyPreferences open` inside the card under its heading, no window and no veil, in a
   `ui/Collapsible` since U1a; the gear again or Esc inside closes it
   and the focus goes back to the gear; while it is open the right column is not sticky, so its foot can be scrolled to; the
   missions' settings line and the day block's buttons open it and focus it, «Accendi le schede della comunità» with the subjects open; the
   strip over «Da validare» (`StudyStrip`) opens the same panel in place since U1b, the strip growing downward — no
   window any more: `StudySettingsSheet` is gone; mounted at the first opening and kept, so the settings are read only
   once the gear is pressed). `StudyPreferences` saves a number when its field is left or on Enter (an
   unchanged one is not sent; «Salvato» beside it, no «Salva»), keeps the community's subjects one level down, closed
   («Schede della comunità · N di 5», a `ui/Collapsible` of its own since U1b), and sends its saves one after the other, a switch held only while its own
   save travels, so a switch pressed right after a number is neither lost nor overwritten. The week (`layout.ts` `currentWeek`: Monday
   to Sunday from the server's today and `serie.ultimiGiorni`, seven boxes with «LMMGVSD», a day to come dotted, and the
   days before the first one the calendar holds `vuoto`, never missed; each state in words for a screen reader,
   `DAY_STATE_LABEL`; `WeekRow`, its own file), then the cards by state in one line (G8, `StatesLine`:
   «3 nuove · 5 in apprendimento · 2 consolidate», each with its swatch, a list named «Le schede per stato») over the
   bar of the three colours. From `xl` the band is the top of the right column, about 400 to 490 px: `aside` adds the `xl:` classes that stack it as on a phone (the
   week at the column's width). «Tutti i progressi →», a text link (44 px, not a button across the column, G8), leads to `/learn/progressi`: the trend, the
   coming days and the subjects' data live there alone (G3 removed the «Il tuo mese» sheet, so no chart is drawn twice).
   **No text on «Oggi» or «Progressi» is under 11 px** (the goal's mark's date included, words beside the drawing):
   `typeScale.test.tsx` reads the files of `missions/` and `progress/` and fails on a `text-[Npx]` under 11 or an SVG
   `<text>`. `CARD_STATES`, in `tokens.ts`, are the band's, the institutes' and the page's.
4. **«Le tue materie»** (`progress/SubjectList`, G8), under the band in the same box: it took the place of «Cosa ripassi»
   (the chips) and «Il percorso» (the road), which said almost the same thing in two forms. A group «Materia»: on top
   «Tutte le materie», then one row a subject in the road's order (`orderStops`, new plus in learning first, then by
   name — kept so when the institute read answers, which would otherwise move the rows under the reader's hand), each,
   from `md`, a flex row as wide as «Tutte le materie» (a grid's empty column for a subject with no card kept its 8 px
   gap), a 44 px `aria-pressed` choice that takes what «Ripassa» leaves — its hue's dot, its name, «3 oggi» (the cards due today, `dueBySubject` of the read by
   institute; said «3 da ripassare oggi»), a small bar of its consolidated share and the three states in words for a
   screen reader (`stopStates`) — and «Ripassa» for a session narrowed to it (none, and «Nessuna scheda», for a subject
   with no card). The choice narrows the day block and the session it starts, kept in
   `localStorage` under `visualex.studia.ripasso.materia` by `progress/rememberedSubject.ts`, which «Progressi» shares:
   one choice for the area. On a phone the rows are one row of cards that scrolls sideways (`HIDDEN_SCROLLBAR`, snap), from
   `md` a list. The reviews of 30 days are «Progressi»' alone. The rows enter with a 40 ms stagger once per mount
   (`motion-safe:` only). **The institutes (G5):** `progress/usePercorso` reads `GET /lingo/srs/percorso`
   once for every subject, on its own (the day block and the missions never wait on it or fail with it; the day block's
   «Riprova» and a changed setting read it again); while the read travels the counts hold their place, and a failed
   read leaves them out. The subject chosen shows its institutes under the list, «Gli istituti di Diritto civile»
   (`progress/InstituteStops`): one stop per institute joined by a thinner line (none for one institute),
   free, ordered by `orderInstitutes` (most due, then by name in Italian), each one button of 44 px that starts the
   session narrowed to it (`instituteSessionPath`: the label goes back verbatim, never trimmed or rewritten — it is the
   card's content, root rule 23), its name wrapping whole (never cut), its three states as a bar and in words, «N da
   ripassare». The first `INSTITUTES_SHOWN` (8) show, the rest behind «Mostra tutti gli istituti (N)»; only those first 8
   enter with the stagger. Its states: places held while the read travels, «Non riesco a leggere gli istituti di questa
   materia.» with «Riprova» (no alert; its name says which subject), the stops read before kept when a new read fails, a subject with none.
   A failed first progress read says «Non riesco a leggere le tue materie: …» under the heading (no second alert).
5. **«Tutte le missioni»** (`missions/MissionList`): daily, weekly, long-term, without today's three, which item 2
   shows above («Le tre di oggi sono qui sopra.», G6, said only when that card is drawn — not with no card at all): every mission the server lists that is not `principale` and can be
   done, with its state, count, line and points — «convalida» only when the server lists it (a validator's); a `vuota`
   keeps its count beside «Niente oggi» («1 di 2») —; the missions announced and not yet recorded (`in-arrivo`) have no
   row, ring or points: one line in slate 500 at the foot names them (`soonLine`: «In arrivo: caso breve, una settimana
   di serie», G8).

One type language: block headings in EB Garamond (`BLOCK_HEADING`), labels in Inter; no small capitals and no double
rule. «Da validare» shows the strip (`progress/StudyStrip`, `dense`: the streak's count without its
line, the ring, the gear) over it (`StudiaPage`); «Le mie schede» none since G8 (the streak and the goal said a third
time); the session shows none. «Contribuisci» (G4, spec §5.5) draws them in
the same tokens: each page's name the frame's title (L-37), its action beside it, a `TILE` per subject (its hue's dot) and
per card, a selected row marked by an ink edge as well as a tint, the common `Button` for the one action of a block, the
three verdicts alike as `Button variant="secondary"`. Since LC112 (omologazione 7 of 14) Learn draws the common
controls: `Button`, `IconButton` (large, 44 px at every width, in the lessons and in «Percorsi»; the common heights,
44 on a phone and 36 from `md`, elsewhere), `Input`, `Select`, `Switch` (the filters' two yes/no and the community's
subjects), `SegmentedTabs size="sm"` (the trend's period, the subject filter); 4 px for what is pressed or typed in,
8 for what holds things (`TILE` too); no duration by hand. `studia.guard.test.ts` (recursive over the sub-folders)
refuses a bare `<button>`, `<select>` or `<input>` without `bare-button: <reason>` on the line above (a row that is a
whole choice, a chip, a grade, a radio, a checkbox), the old local looks (`INK_BUTTON`, `SECONDARY_BUTTON`,
`QUIET_BUTTON`, `LESSON_PRIMARY`, `CONTROL`), a 6, 10 or 16 px radius, a written duration and a new window over the
content (`contribuisci.test.ts` still fails on an `md:` height other than 44 px written in these files, or text under
11 px). The card
form itself (`CardForm`, shared with the reader) still drops to the desktop's sizes from `md`. While the first read travels the day block,
the missions, the band, the subjects and the list keep their places at their final size; a failed first read stops the pulse, and the
subjects say they could not be read under their heading (no second alert: the day block's «Riprova» reads them again). Colours are the app's tokens through `progress/tokens.ts` (ink is the
primary scale's deep end, the goal's mark ink too (no red since G9), a subject's hue the category palette's CSS variable —
procedura penale's is `--category-penal-procedure`, the violet it had when it borrowed Brocardi's `--brocardi`, now gone;
`theme.test.ts` fails when a subject names a variable `index.css` does not declare in both themes); the charts are
hand-drawn SVG laid out by the pure `progress/layout.ts`, which walks the server's Rome days in UTC and never reads
the browser's zone. **The celebration** (`progress/Celebration.tsx`): once a day per browser
(`useCelebratedToday`, `visualex.studia.festeggiato`, written when a celebration *starts*, so leaving halfway or a new
read never replays it; a convenience, never the streak's source) — on the home when
the goal's mission is done with at least one review (LC39, no confetti: `SmokeRise`, a curl of smoke, the `learn-fumo` illustration, rising from the lamp on the day's
plate, about 2.6 s, out of the flow over the day block; under reduced motion nothing is drawn and the day is marked at
once; the mark written once; whole afterwards), and in the session on the grade
whose answer says `oggi.appenaRaggiunto` (`SessionCelebration`: a notice placed over the lesson's header row (the close button and the progress bar), never over the card
or the grades; 1.5 s; no focus, no pointer, the keys untouched; an `aria-live`
line says it to a screen reader).
