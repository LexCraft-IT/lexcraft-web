# Learn: study cards, validation, community cards, exam traces

## The section and «Le mie schede»

`/learn` (Learn, once «VisuaLex Gymnasium»: the study cards; the code keeps the name `studia`: `StudiaPage` with its views under
`components/features/studia/`, `studiaService`; behind `VITE_FEATURE_STUDIA`, default on
(`features/studia/featureFlag.ts`; in production a build argument of the ingress image, key only
in `infra/compose.app.yml`), which also takes Gymnasium out of the section switcher; `/learn` redirects to `ripasso` (see «Card review» below); `/learn/progressi` is «Progressi», the page of the data (see «Progressi» below); «Le mie schede» is
`MyCardsView` — `useMyCards` pages through `ordine=materia` and groups subject → institute,
the selected card is the route `/learn/schede/:id`, an anchor opens its article through
`triggerSearch` as the dossier's rows do; with no card open the cards are tiles across the frame (G8) in a grid of
cards of at least 20rem (`CARD_GRID_COLUMNS`, U1: one column on a phone, two at 768 px, three at 1366 with the
sidebar, four at 1920; `CardGroups`' `grid`), each with its front in EB Garamond, its subject's dot,
its state and its next review, and with one open the list is a column beside it; the filters (`CardFilters`) are one
row from `lg` (the search a third, the selects, «Scritte da Claude» and «Da ripassare oggi»), behind «Filtri» under
1024 px; the search box's hint is «Cerca per istituto o domanda» from `sm`, «Cerca nelle schede» below, «Cerca» under 360 px ,
its name «Cerca nelle schede» at every width, and below `sm` «Per istituto o domanda» its description; the act filter offers the acts of the cards listed,
keeping what a narrowed list hid until a deletion starts it over; each card shows the next review,
`nextReviewLabel`, and «Da ripassare oggi» filters with `dovuteOggi`; «+ Nuova scheda», beside the page's
title (portalled into `StudiaPage`'s `actionSlot`, from the outlet's context), and the empty list's «Scrivi la prima scheda» (Q1), open the form in the page with `{ kind: 'create' }` and no article (LC112, L-73: `CardFormPanel` on `ui/Expand`, under the
title's action, and «Modifica» over the card's detail; the focus on the region, never a field, Esc closes it and the
focus goes back to the command; «Scheda salvata» is the view's toast; the reader keeps `CardFormDialog`) (no
fixed anchor, the reference field open, the anchors typed as «art. 1455 c.c.», which `POST /lingo/cards`
resolves; the anchors are optional since T209, a card may be about an institute alone, so saving with none is
allowed and the field stays as the person left it; the form's format selector — «Domanda e risposta», «Vero o falso»,
«Completamento», `SegmentedTabs` from `md`, a `Select` below — changes the fields' words (`Affermazione` and `Perché` with a
required «Vero / Falso» radio; `Testo con le lacune` with a hint on `[[parola]]` and `[[parola|alternativa]]`, a live
preview of the blanks and an optional answer, `cloze.ts` being the twin of the server's `lingo/cloze.ts`: a plain
scanner, no pattern on the user's text) and sends `formato`/`vero` only when the format is not question and answer;
«Sentenze (facoltative)» takes decisions by citation as chips like the anchors (0–5, `sentenze: [{ riferimento }]`), and the
server's refusal «Sentenza «…»: …» is set on the chip it names; a hidden card says «Nascosta dai moderatori» and why
in its detail and on its tile; the field has «Aggiungi»
only — Esc or an empty «Aggiungi» closes it, not the space around it — so the form's «Annulla» is the one; the form's body goes back
to the top once the dialog's first focus lands, which had left «Materia» scrolled out; a 502/503/504 says the
service is not available at the moment, only a call with no answer asks to check the connection), and is drawn only while
Normattiva answers (`useCardSources` over `cardSourcesAnswer`, the cached `/health/detailed`, read once per
mount; the empty list says «Non hai ancora schede.» and what a card is (Q1), then, once the sources answer, the solid
«Scrivi la prima scheda» (the same form); until they answer it says no way to begin, with the sources down it points to an
article and promises nothing; after the first card is saved the title's button takes the focus); the detail proposes a draft
(«Proponi alla comunità» asks first, always, having read the current notice (`GET /lingo/testi/PROPOSTA_SCHEDA`): through
`AcceptTextDialog`, the one place a text to accept is drawn — every word from the server's version, the body as
`TextParagraphs` plain text — with a second box under the notice's, «La scheda non contiene dati personali di clienti o di
terzi» (`alsoConfirm`), or, when the notice is already accepted, a small `ConfirmTickDialog` with that box alone and
«Pubblica»; the boxes start unticked every time, the button stays disabled until all are ticked, and `studiaService.propose(id,
true, accettoTestoId?)` always sends `senzaDatiPersonali: true`, which the server refuses to go without (400); a newer notice
answered by the proposal (409 `richiedeTesto`) replaces the dialog, unticked) and
withdraws a proposal, and reads a card past the drafts again by its id for `approvazioni` and the
validators' `rilievi`, which the list does not carry (a failed read says so, with «Riprova»); the admin page's «Testi di Learn»
tab (`features/admin/StudiaTextsAdmin`, which keeps an unsaved draft across a reload) saves a text as a new version and its user list
names the validators, and opens on «Percorsi» (`features/admin/CoursesSwitchAdmin`, LC9: the switch `lingo_courses`
read from `GET /admin/switches` and written with `PUT /admin/switches/lingo_courses { enabled }`, the state said in a
live region, a failed write in an alert, this tab's `coursesSwitch` set at once; only this switch has a page); both follow `VITE_FEATURE_STUDIA`.

## «Generata con l'IA» and the validators' votes

Both are the server's answer (`generataConIa`, `validazione`; core spec `2026-12-23-ai-generated-label-design`), and a card
from an older server shows neither. The label is `ui/AiLabel.tsx`, its words in `ui/aiLabelWords.ts`: `AiLabel` is a chip
that, pressed, says under itself what it means (a card's detail, the review, a lesson's exercise, «Da validare»); `AiMark` is
the same chip with nothing to press, inside a tile that is a link (the community's, «Le mie schede», an article's cards)
and in the moderation's list. It stays after the validation, and is not `ClaudeMark`, which names a connected application.
A published dossier has its own words (`kind="dossier"`: nobody validates one); an administrator sets it from «Amministrazione».

`validationWords.ts` writes the votes beside the state (`CardValidation`): «Proposta · 1 di 2 validazioni», «Validata · 3
favorevoli», then the votes against («1 chiede di migliorarla», «1 la giudica errata»); the threshold is always the server's.
In the review they come with the answer. «Da validare» never shows them, so that no vote leads the next: the server leaves
them out, and the view does not draw them if they came. They are not the community's score, which keeps its thumb.

## «Da validare»

«Da validare» is `/learn/valida`
(`ValidationQueueView`), linked for validators only (`useAuth().isValidator`, from `lingo_validatore`
on `/auth/me`; the server checks the flag on every call): `useValidationQueue` shows the proposed cards
one at a time, in the server's order (score, then age), refilling when two are left, each with its community score («Punteggio: N») and, when above zero, «N segnalazioni aperte» over it (`punteggio` and `segnalazioniAperte` on the queue's cards; a vote on a card the moderators hid answers 404, which the queue skips as a card gone); the primary anchor's article sits beside the
card read-only (`ArticleReadOnly`: the reader's text, copy only, no marks; on a phone a collapsed «Testo
dell'articolo»); `VoteBar` sends Approvata at once and asks a reason for Migliorabile and Errata, and sits
`sticky bottom-0` at every width (the keyboard moves to the next card's heading after a vote, back to the
verdict after «Annulla»; nothing floats over it); the subject is remembered in `localStorage`; a vote that outlives a subject
change only marks its card handled, and a 403 stops the queue with «Non sei più tra i validatori»; the queue is
read only once the outlet's `validator` is `true` — while the account loads it waits, for someone the account
says is not a validator it shows «Questa sezione è riservata…» with no request, which the server would refuse with
403, and when `/auth/me` failed (`validator` null, never taken for «not a validator») it reads and the server decides).

## «Schede della comunità»

«Schede della comunità» is `/learn/comunita` and a card `/learn/comunita/:id` (the core's spec
`docs/superpowers/specs/2026-12-19-learn-community-cards-design.md` §4.2–4.3, §6; `CommunityView`, `CommunityCards`,
`CommunityCardDetail`, `CommunityFilters`, `useCommunityCards`, `communityLabels.ts`, `services/comunitaService.ts`, the
shapes in `types/comunita.ts`; the session only, login required): the proposed and validated cards of everyone, as tiles in
the grid of «Le mie schede» (`CARD_GRID_COLUMNS`; the front via `questionPreview`, never a fill-in-the-blank's words; the
state chip «Proposta» / «Validata», the subject's dot, the author's name with the qualification of their Forum profile —
«autore non indicato» when the server hides it — and the score), with the same list-beside-detail layout on a computer and
the detail alone on a phone. The filters are one sticky row from `lg`, behind «Filtri» under it (the search, «Materia»,
«Formato», «Stato», and the order «Recenti» / «Più utili»; `ordine` is always sent); «Carica altre» pages by the server's
`nextOffset`; with no card at all it invites to «Scrivi una scheda», a link to `/learn/schede?nuova=1`, which opens the new
card's form once in `MyCardsView` and cleans its address. The detail draws the card with `CardContent` (shared with
`CardDetail`: the anchors open their article as elsewhere, the answer, «Vero»/«Falso», the decisions), then «Utile» and «Non
utile» (toggles with `aria-pressed`, one request at a time, optimistic and put back if the server refuses), «Aggiungi al mio
ripasso» / «Nel mio ripasso» (the same) and «Segnala la scheda» (the Forum's `ReportButton`, its reasons and its inline
question; nothing is sent by opening it), then the author's line and the licence in small print with its link (CC BY 4.0, or
CC BY-SA 4.0 for what was proposed under the first notice; none when the server knows none). One's own card (`mia`) has none
of the three, only «Punteggio». The refusals are said as the server words them (`explain`: the day's limit of a 429, «già
segnalata» of a 409; the interceptor's generic 429 message would hide the count); a vote or an addition patches the list's
tile and the card read by its id, both. The page's name is «Schede della comunità» (`pageNames`), its slide comes before
«schede» (`VIEW_ORDER`), the sidebar's entry is the first of «Contribuisci». The guard's list of windows
(`studia.guard.test.ts`) did not grow: the confirmation is in `AcceptTextDialog.tsx`, the report is in the page.

## «Tracce d'esame»

«Tracce d'esame» is `/learn/tracce` and a trace `/learn/tracce/:id` (the core's spec
`docs/superpowers/specs/2026-12-03-learn-exam-traces-design.md`, part 1a; `components/features/studia/tracce/`,
`services/tracceService.ts`, `types/tracce.ts`), behind the server's switch `lingo_traces` (`tracesSwitch`, set by the
same features read as the courses'; both gates are `studia/SwitchGate`). The list is read whole, page after page, and
filtered in the browser, the filters in the address; the search reads title, subject, kind and year, since the list
carries no text. The trace's page draws the text as it is, the origin and the conditions the server says, and
`CorrectionHelp`: the sentence (with the trace's id) for one's own AI application. The key and the guide never reach
the web, and no essay is sent.

## Study cards under the article

**Study cards under the article** (`studia/ArticleCardsRow`, behind `VITE_FEATURE_STUDIA`): one quiet
row after the discussion panel and «Chiedi su questo articolo», outside `ArticleBody` and its text root
(find-in-text and the offsets never see it): «Schede su questo articolo (n) · + Nuova scheda». The count
(`useArticleCards`: one read per address from `/api/lingo/articolo`, kept for the session in
`utils/articleCardsCache.ts`, shared between copies, `refresh()` after a save) opens `ArticleCardsPeek` (the reader's own
card is a link to `/learn/schede/:id`; a community card — `comunita: true` — is a 44 px `aria-expanded` button that opens in
place with its answer and explanation as text, because `GET /lingo/cards/:id` answers only the author); the row owns the
`CardFormDialog`, and the selection popup's «Crea scheda» (`SelectionPopup.onCreateCard`, passed through
`ArticleBody.onPopupCreateCard`, offered only by the article surface) reaches it through the row's `ref`
(`createFromPassage`). `articleCardsOffer.ts` is the one rule: a row needs a `urn:` in `norma_data.urn`
(an EU act has none), «+ Nuova scheda» and «Crea scheda» need the text in force (`readOnly` or
`versionInfo.isHistorical` marks the first `aria-disabled`, not `disabled`, so it keeps focus and its
`Tooltip` shows the reason on hover and on focus, and withholds the second). The cache is cleared at
logout (`clearArticleCardsCache`) and invalidated (`invalidateArticleCards`) after every card saved
(`CardForm`), moved to the trash (`MyCardsView`) and restored from it (`useTrash`, a `LINGO_CARDS`
entry); a generation counter keeps a read that began before either from writing what it found. The form's
institute is suggested from the article's rubric (`getRubricText`).
