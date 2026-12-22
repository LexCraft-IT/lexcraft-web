# Learn: courses, module sessions, exams and the simulation

## «Percorsi»: list, course page, «Oggi»'s row

«Percorsi» is `/learn/percorsi` and a course `/learn/percorsi/:id` (courses spec
`docs/superpowers/specs/2026-10-23-gymnasium-courses-design.md` §6, the web's pull request (a); the views under
`components/features/studia/corsi/`, the routes in `services/corsiService.ts`, the shapes in `types/corsi.ts`): behind
the server's switch `lingo_courses`, read with `assistantPassages` from the one `GET /api/features`
(`loadAssistantFeatures` sets `coursesSwitch`: `unknown` until it answers, a failed read keeps what was known — one
network error must not hide «Percorsi» for the session —, read again when the browser is back online with it never
read, forgotten at logout) — off, the sidebar's «Percorsi» (second in «Learn») and «Oggi»'s row are not drawn,
nothing is read, and the pages go back to Oggi (`CoursesGate`, which reads the features again as it mounts and
redirects only on an «off» that read confirms; a switch it could not read says so with «Riprova»; a 404 on the list
turns the switch off; the server's trash then hides a course and a module too). A review session with `?corso=` waits
behind the same gate (S2, #375, narrows the session to the course and adds its check cards after the due and new ones,
`verifica: true`, counted in `conteggi.verifica`; before S2 the server refuses `?corso=` with a 400).
Nothing of a course is created in the web: the assistant creates it (§3), and an empty «Percorsi» says how, with the
sentence to copy (`CREATE_SENTENCE`) and, for a connection without `lingo:courses:write`, where permissions are chosen and that a connection made before the
courses lacks it (no promise of what a new one brings: the MCP asks for the scope from M1).
Before the first course the declaration `MATERIALE_STUDIO` opens by itself in `AcceptTextDialog` (every word the
server's; a newer version answered by `POST …/accetta` comes back unticked); with courses already there a new
version waits behind «Leggi e accetta». Every read (`useCourseRead`) is read again when the page is visible again,
when the browser is back online and after `coursesChanged()` (a restore, a rename), the last answer kept on screen
meanwhile. The course page draws the competences with their numbers («1 di 2 sessioni · la prossima vale dal 3/11 ·
ultima 85%», `competenceNumbers`), the modules (a module never opened goes to the trash with «Annulla»; an opened
one superseded by a live correction offers «Ritira questo modulo»), «In preparazione» with what is missing and the
sentence for the assistant, «Il programma finisce qui» beside a module's deletion (Q11, G-377: offered under the
modules' heading once a module was deleted on the page and fewer count than planned, gone with «Annulla»;
`PATCH { moduliPrevisti }` to the modules that count, confirmed; «così l’esame potrà aprirsi» only when modules are
all the course lacks, `closingOpensExam`), the exam's state with «Inizia la prova» while `aperto` and «Riprendi la
prova» while `in-corso` (to the exam's session, below), the dossier's link and the menu (rename, export as
JSON, the trash with the toast «Il dossier «X» resta in Dossier»). «Oggi»'s row (`TodayCourses`, in the day block's
cell so the grid keeps its rows) offers a course's due cards first (`/learn/ripasso/sessione?corso=`, never with a
subject; its end has «Torna a Oggi» alone) and then «Modulo del giorno: <titolo> · <percorso>», which opens the
module's session, as each module's row does on the course page («Apri» not yet started, «Riprendi», «Rileggi»).
Under it «Simulazione d’esame» (`TodayExam`, LC9): one line per course whose `prossimo` in `GET /lingo/corsi` is
`{ tipo: 'esame' }` (every counting module done, an exam not handed in; `GET /oggi` does not carry the exam), with
«Inizia la prova» to the exam's session; nothing while the switch is off or none is open.

## The simulation of the written test

**The simulation of the written test** on an exam trace is `/learn/tracce/:id/simulazione`: `studia/simulazione/`,
in `LessonFrame` as the review. `SimulationPage` reads the trace once, behind the traces' switch; an essay already
begun opens from the browser with no request (the draft keeps the trace). `SimulationSession` has three moments: the
conditions (the server's) and «Inizia la simulazione»; the writing (the trace beside the essay, the clock counting
down, `role="timer"`, said aloud at an hour, a quarter, five minutes and one; copy, cut, paste and drop refused on the
whole screen); the hand-in, by the trainee or by the clock, with `CorrectionHelp`. The essays are kept in this browser
only (`simulationDraft.ts`, one per trace under `visualex.studia.simulazione`, `only-copy` in `sessionEnd.ts`: parked
at a session's end, given back to the same person), saved 800 ms after the last key and as the page goes; the clock is
read from the stored start, so it runs while the page is closed, and a simulation whose time ran out meanwhile opens
handed in. `SimulationEntry`, on the trace's page, begins, resumes or deletes it. In development `?secondi=N` (from 10)
shortens the time.

## The final exam

**The final exam** (LC9) is `/learn/percorsi/:id/esami/:esameId` — `ExamSession`, in `LessonFrame` as a module's
session (`isLesson`), behind the same gate. Its rules first (70% overall and 60% on every competence, one attempt, no
time limit, choices lost if one leaves); «Inizia la prova» posts `inizia {}` (S2: the same attempt when started before,
its result once handed in; the server's words on a 409). Then every item on one page as `RecallQuestion` in its choose
mode (`chosen`/`onChoose`: no «Rispondi», the choice lifted), and the opinion (`ESAME_APERTA`) in a text field that
never leaves the browser. «Consegna» asks first when items have no choice (`WireConfirm`, «Consegna lo stesso»), then
posts `consegna { risposte }` with the choices only; a failed hand-in says «Non consegnato: riprova.» (or the server's
words on a 4xx) and keeps every choice on screen — they are not stored, so a reload loses them. The result: «Esame
superato» or «non superato», the percentage, each competence with «sotto il 60%», the day a new exam can be asked for,
the graded items (the same `RecallQuestion`, «Senza risposta» for one left out), the opinion written beside the model
answer and its rubric's ticks (`aperta { spuntate }`, never scored). Each phase focuses its heading; closing or Esc with
choices made asks «Esci dalla prova?». The hand-in's `xp` is not drawn. Shapes in `types/corsi.ts` (`ProvaEsame`).

## A module's session

**A module's session** (pull request b; §5 steps 1–4, §6.5, §10.3) is `/learn/percorsi/:id/moduli/:moduloId` — by the
module's id, since a correction shares its order — `ModuleSession`, in `LessonFrame` as the review (`StudiaPage`'s
`isLesson`; `LessonLoading` goes back to the course): the header says «Passo 4 di 11 · Richiamo» (`moduleSteps.ts`:
the start, each block's reading and recall, then a waiting screen until pull request c brings the quiz, which counts as
no step and says «Fine della lettura»), the step in the middle (keyed by step and by the recall's phase, its heading
focused in the commit), the one action in `LessonBar`; while the switch is read, `LessonLoading` keeps the close
button and Esc around `CoursesGate`. `GET …/moduli/:moduloId` is read once (the content is frozen once opened); its
404 reads the features again before «Questo modulo non c’è più» is said, so a switch turned off goes back to Oggi. The start says what the module is
for (its competences with their words), its pre-questions and, not yet started, that starting keeps it in the course:
«Inizia il modulo» posts `apri`, «Leggi senza iniziare» shows every block in one page and opens nothing. A block is read
with an indicative time (`blockMinutes`: its share of the module's minutes by words, else 100 words a minute), a line
under the header that follows the scroll (never a timer), the pre-questions folded above it, and a pause suggested
every 25 minutes in the bar. The lesson is drawn by the web's own parser (`lessonFormat.ts`, `LessonText`: the closed
Markdown subset, everything else React text; `corsi.guard.test.ts` refuses HTML written from a string); a citation
`[testo](#c1)` is a button that opens the copy the block stored (`lessonCitations.ts`: a norm in `DossierItemReader`, a
decision in `DossierDecisionReader`) beside the text on a computer (its heading takes the focus, which goes back to the
citation as it closes), in a `Sheet` on a phone (`CitationPanel`); it belongs to the view it was opened in (a recall's
next phase closes it, the phase's heading taking the focus); Esc closes it first, and a link or «Apri su Dashboard»
inside it leaves through the same question as the close button. A citation's words are `INK_TEXT`. A `###` is one level under the step's
heading (`headingLevel`). Highlights are the session's (`Span`s over the block's plain text, `[start, end, colour]`
— one saved before A4 has no colour and is yellow —, `numberLeaves` giving each leaf its offset; emphasis is read
around a citation held by a placeholder), made with the reader's highlighter (A4, spec
`2026-11-03-a4-highlighter-and-notes-design` §4; no floating «Evidenzia» or «Togli» any more): `HighlighterButton`
over the text (44 px at every width, no gear), its rules in the lesson's form (`paintSpans`: highlights never overlap,
the ink over its own colour alone takes the piece out, any other selection takes the ink all over, «Nessun colore»
clears, one colour's highlights that meet or are apart by spaces alone are one), its tool (every selection takes the ink as it is released) and
its cursor, the readers' whole words (Alt for the piece exactly; Enter on a highlight selects its words exactly,
`keepExact`) and their Ctrl+Z (⌘Z) for the last gesture while the text is on screen, with no notice; the text is a Tab stop where Shift and the arrows select from its start (`Selection.modify`, a word with
Ctrl or Alt: a text not editable has no caret) and H applies the ink; a highlight is one Tab stop (never inside a
citation's button, where its pieces are only drawn: nothing interactive sits in a button), named «Evidenziato in
giallo: …», where Enter selects its words. The recall (`RecallStep`) hides the text while the reader writes (the trace «gli
elementi, le eccezioni, un caso»), «Confronta con il testo» sets what was written beside the block, then the block's
questions as real radio buttons (`RecallQuestion`: the server grades, `POST …/risposte { domandaId, scelta }` and
nothing else; the explanations, the right one and the reader's marked in words, the outcome in a live region; «Non
registrato: riprova», or the server's words on a 4xx; once graded the focus moves to the question, «Rispondi» gone). Nothing written, highlighted or reached leaves the browser (§8;
the test reads every body); the step reached is kept on this device (`visualex.studia.percorsi.passo`) and an opened
module resumes there, and each block's recall, highlights and phase are kept in this tab (`sessionStorage`,
`visualex.studia.percorsi.lavoro`, `readWork`/`saveWork`), so a reload, the browser's back or a swipe back lose
nothing (there is no navigation block: the app's `BrowserRouter` is not a data router, so `useBlocker` is not there);
both forgotten with `seenProgress` at sign-in, sign-up and sign-out (`forgetModuleSessions`). While something is written
or highlighted the browser asks before the tab closes or reloads (`beforeunload`, which cannot tell the two apart).
Closing or Esc leaves at once with nothing written or highlighted, else asks «Interrompi il modulo?» (`WireConfirm`,
«Continua il modulo» evident), whose «Interrompi» forgets the module's work; at the end of the reading leaving asks
nothing and forgets it. A 404 from `apri` reads the features again too. `GET /:id`, `GET /oggi`, `GET …/moduli/:moduloId`, `apri` and `risposte` are S2's (#375, «What S2
exposes», the user's session only: a token gets 403), typed in `types/corsi.ts` as #375 answers them: the course page's
competences carry `sessioni: { contate, servono }` and `ultima: { giorno, percentuale }`, its modules `stato` with
«ritirato», `eliminabile` and `ritirabile` (the page offers the trash and «Ritira» from them, never deciding itself) and
`sostituitoDa` as the live corrections' ids, «in preparazione» `manca.esame`, `competenzeSenzaModulo` and `schede[].servono`,
the exam a state always there (`assente`, `bloccato`, `aperto`, `in-corso`, `non-superato`, `superato`) with its
attempt, `nuovoEsameDal` and `chiediNuovoEsame`; «Oggi»'s row is `{ corso, modulo, schede: { dovute, verifica } }`, the
due and check cards offered as one count. `corsi.guard.test.ts` keeps the folder's
targets at 44 px and its text at 11 px or more.
