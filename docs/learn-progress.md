# Learn: goal, XP, «Progressi»

## The goal's mark, small motions, XP

**The goal's mark** (`progress/GoalMark`, G9; inspired by a sheet of hand-drawn ticks, written from scratch): a ring, a
tick and a short stroke under it, each the outline of a broad-nib pen stroke generated once and kept as paths (heavier
under 48 px), upright, in the one ink (`INK_TEXT`), with no text inside. It shows only when the goal is met and its
mission done (`goalMissionDone`: `oggi.raggiunto` and the mission `fatta`): a day the streak counts with the mission
empty (nothing due, nothing new) or open (a goal of the user's own under the mission's 10 reviews), or a mission done
under a goal raised since (its credit stays the whole day), says so in the mission's line, with no mark and no
celebration. In the day
block (`DayBlock`, from the whole day's read, so a subject chosen neither hides nor redraws it), on a phone first, 72 px
with «23 ottobre 2026 · giorno 3» beside it, never beside the large line; from `md` at the block's right, 96 px over
those words, the block's right side kept for it. Written (`draw`) only by the celebration: a mask whose pen path is
uncovered stroke by stroke (`.vlx-goal-mark-draw`, about 1 s, motion allowed only; each pen runs 3 units past its
stroke's ends, so its butt ends never shave the thin tips at rest); on WebKit, which may not repaint a
shape whose mask CSS animates (Safari, every browser on an iPhone or an iPad, `writesInMasks`), a short fade of the
mark whole instead (`.vlx-goal-mark-fade`, A3's fallback). A page read again draws it whole. Its name, «Obiettivo raggiunto» (`role="img"`); the date is the words beside it. The
session's notice has the same mark, small, beside its words at every width, on the same rule: only when the grade that
makes the day count also does the goal's mission (its credit in the answer, `GoalMet.missione`); otherwise the words
alone, and the day is not marked celebrated, so «Oggi» writes the mark the first time, once the mission is done. The session's end screen adds the ring and the streak
(`SessionEndProgress`, the same read).
**The small motions** (S2): the tally's new mark (the count pops with it), today's count landing in the ring
(`GoalRing`'s `vlx-digit-land`: the new digit falls into place and takes on its weight, 360 ms, over its own place held
unseen at the final weight, so «di 10» beside it does not move; reaching the goal, the ring closes as it settles) and a mission's ink play **only for what grew since this browser last drew it** —
`progress/seenProgress.ts` (`useStreakGrowth`, `useReviewsGrowth`, `useFreshMissions`, `useXpGrowth`, `recordXpSeen`) keeps
the streak, today's reviews and missions, and the points and the level under `visualex.studia.visto` — forgotten at
every sign-in, sign-up and sign-out (`forgetSeenProgress`, `useAuth`), so the next person on the browser never reads the last
one's points or level —, a convenience like the celebration's, never a number's source; with
nothing stored nothing plays, and what a view draws it records (the dense strip draws no tally and leaves the streak's
growth to «Oggi»). None of them takes a key or the focus or delays a card, and under reduced motion each is drawn at
its end at once. The celebration is unchanged.
**«+20 XP» and a new level** (G1c): what a grade, a proposal or a vote earned comes in its answer (`xp: XpEsito`; a grade
not recorded and the proposal's 409 carry none). The lesson shows it as `progress/XpGain` — an ink chip over the progress
bar's end, inside the header's row and out of the flow (never on the card; while the goal's notice covers the row it
waits for the notice to go), rising 6 px and gone in 1.8 s (`XP_GAIN_MS`; under reduced motion it only appears),
no focus, no pointer, never holding the next card, said in its own polite live region a frame after it is drawn
(«Hai guadagnato 20 punti. Sei al livello 5.», emptied for that frame so the same words twice are heard twice) — and
names the level an event crossed (`nuovoLivello`); a proposal and a vote add it to their message in words a screen
reader reads, saying who earns them — after a vote a bare «+20 punti» would read as what the vote gave the card, a
weight the owners excluded (G-318) — («Scheda proposta alla comunità · hai guadagnato 25 punti», «Voto registrato · hai
guadagnato 20 punti»). Each records only what it
showed (`recordXpSeen`: the event's credits, the level only when it crossed it), so «Oggi» does not show it again: there `LevelBar` shows only what grew since this browser last
drew it (`useXpGrowth`, `xp` and `livello` under `visualex.studia.visto`, kept across days; the bar is a `progressbar` named
«Livello N» with its value in words) — the credits a read wrote, or
another device's — and presses in, once (also one reached while the page is open), a level not yet shown here, announced
politely, at rest under reduced motion; nothing on a first visit. The
points a session read credits silently («obiettivo» on an empty queue) show at the next progress read as `fatta` and in the
level, never as «+XP» in the lesson (spec §5.3).

## «Progressi»

**«Progressi», the page of the data** (`progress/ProgressPage`, `/learn/progressi`, the sidebar's «Progressi» in
«Learn» after Oggi; Gymnasium spec §5.3, G3). The same read as «Oggi» — `useProgress(undefined)` for the whole day and
`useProgress(materia, enabled)` while a subject is chosen —, no route of its own on the server. Under the area's heading
(in the sections' full-width frame, as «Oggi», G6; `StudiaPage` draws no strip over it) the page's title «Progressi»
(L-37; «I tuoi progressi» stays the section's heading for a screen reader only), then: **the summary** (`StreakBadge compact` and `GoalRing compact`, always the whole
day's, as the server's streak and goal are; the reviews of 30 days are the trend's total only — G7, Bill: the sum of
`materie[].ripassi30`, the review log joined to the cards, and the calendar's daily counters are two counts of one
thing, which part when cards are deleted for good, and read as two answers); **the subject filter** (`SubjectChips`, `SegmentedTabs size="sm"` since LC112, a scrolling row where the page is narrower, the subject «Oggi» remembers — «Oggi» chooses it in «Le tue materie» since G8 —, and a line saying
what it narrows); **«Il tuo andamento»** (`ReviewTrend`, G7, which replaced the calendar: see below); then, side by side
from `lg`, **«Le schede per stato»** (`CardStatesBar`: the bar's segments are buttons as before, each a 44 px box at every width with its colour
drawn 28 px tall inside on a computer, and under it the
three states by name, count and share — `shares` rounds by the largest remainder so the three add up to 100, and a state
with cards that rounds to none reads «<1%», never «0%»); **«I prossimi 14 giorni»** (`DueForecast`); **«Per materia»**
(`SubjectProgress`, a grid of cards of at least 20rem, `CARD_GRID_COLUMNS`, U1, three a row at 1366 px with the sidebar,
four at 1920, the five in one row at 1920 in full screen): the five subjects in the road's order, `orderStops`, each an `aria-pressed` button that narrows the
page — pressed again it clears —, its share consolidated, a bar of the three states and the states in words,
`stopStates`, and the reviews of 30 days; no «N da ripassare», which the progress read does not carry by subject). Every control on the page is 44 px tall at every width
(`ProgressPage.test.tsx` guards its files against an `md:` height, as `contribuisci.test.ts` does Contribuisci's); the
trend's points and the coming days' columns are the exception the progress spec §6.3 names, reached by the arrows. The
trend, the states and the coming days are the chosen subject's read; the summary and «Per materia» stay the whole
day's. **The trend** (`ReviewTrend`, pure parts in `trend.ts`): the reviews of a period as a line — 7 days, 30 days
(where it opens on a computer; on a phone 7 days — thirty points in some 250 px read as a saw, Bill) or six months, the server's 26 weeks summed by week (`trendSeries`) —, the period's total in
EB Garamond and its change on the period before, over whole days — today, only begun, out of both: the days up to
yesterday against as many before them (green 700 up, 4.5:1; ink down, never red; none when those had no reviews,
none for six months); a monotone cubic curve (`resampleMonotone`: no peak between two days,
never under zero) resampled to `CURVE_SAMPLES` (175) points so one period's curve bends into another's
(`curvePaths`) — 174 steps share out over the gaps of 7, 30 and 26 points, so every point is a sample and the curve
passes through each value exactly;
the area a wash of the line's colour through `currentColor` in the gradient's stops (`stop-color` reads no variable
as an attribute); a round scale of four ticks (`trendScale`: steps of 1, 2, 2.5, 5 × 10ⁿ, covering the goal); the
goal a dashed line named «obiettivo» (×7 by week) at its end, in the right margin, over no point; the days not done
(`calendarDayState` `saltato`, after the first day studied) small ticks under the axis, one per week with any on six
months; this week, still going, says «settimana in corso». A subject's line and dot take its hue a fifth darker on
the light card (`color-mix` with `--vlx-trend-shade`, `index.css`; amministrativo is 2.1:1 on white as it is), its
wash the hue itself; `theme.test.ts` checks the twelve hues at 3:1. A cursor follows the pointer or a finger (`touch-action: pan-y`: the page
still scrolls) with a spring, the line full up to it and lighter after, its label «mar 14 ott · 12 ripassi ·
obiettivo raggiunto» (`pointLabel`); one tab stop, the arrows by point, Home and End, a hidden live line
(`describeDay`, or «Settimana dal …» by week) that speaks for the keyboard only (a moving pointer would flood a screen
reader); «Vedi i numeri», a `<details>` with the period's table; the periods
are tabs (arrows, Home, End, the selection follows the focus). The SVG is drawn in the card's real pixels
(`ResizeObserver`), its words the interface's text laid over it at `text-xs`, never SVG `<text>`
(`typeScale.test.tsx`). The period and the opening are the page's (`ProgressPage`): a subject not read yet shows the
skeleton and mounts the chart again, on the same period and with no second opening. Opening: the line draws from the
left (a share drawn from 0 to 1, times the plot's width as it is, so a card measured after the first render draws
whole) in 900 ms while the total counts up, once — back on the same period and value it does not count again; another period, or a subject already read:
the curve bends in 500 ms, the pill slides (`layoutId` in its own `LayoutGroup`), the numbers fade; a resize redraws
at once; reduced motion draws everything at once. A newcomer (no day, no record) reads
the first-day sentence in place of the chart. The coming days' scale is the interface's text in a column beside the drawing, on whole-number
lines (`scaleLines`), the days in a row under it; today's column is tinted and its label set apart; a day with nothing
due is a hollow mark on the base. Counts go through `formatCount` (`Intl.NumberFormat('it-IT')`: «12.345», four
digits whole as Italian writes them). States: while the first read travels every block holds its final size
(`ReviewTrendSkeleton`, `DueForecastSkeleton`, `CardStatesBarSkeleton`; the summary's placeholder its two rows and the
level's, a subject's card and its placeholder one height, `SUBJECT_CARD_HEIGHT` — LC112: 1352 px of placeholders had
come down to 1086); «Il primo giorno comincia oggi» in the chart's place, at its placeholder's height (`ReviewTrendSkeleton
note`), only for someone with no record (no day after 26 weeks away is not a first day); a failed read says «Non riesco a leggere i
tuoi progressi.» with «Riprova» (44 px, no alert) and keeps what was on screen; a new read of the same subject leaves
the last answer, dimmed. The summary ends with the level (`LevelBar`, G1c), the whole day's.
