# «Pietra»: colours, shape and depth

**Pietra everywhere** (D-156, after Inchiostro's Y1; `lib/pietra.guard.test.ts` reads the sources): an action and the
focus are `primary-*` (toga, now warm ink: the action is the ink itself, no accent colour), everything else `slate-*`
(ink, warm grey), a section its tile (`--vlx-section-*`: since LC16 Work's ink for all four, the owner's «tutti in
color pietra»); ink and toga stay warm and near-grey in `index.css`, light
and dark (the guard reads their values); `#8a8478` (pietra, 3.2:1) is never text; an active area is the highlighter
(`primary-50`, dark `primary-900/20`–`/30`) with ink text; green, amber, red and the other functional colours keep their meaning
and never decorate; no `blue-*`, `indigo-*`,
`purple-*` or `violet-*` (the first two are aliases of toga, the others hues of no section) but in the colour keys the
test lists with their reason (the courts' chips, the kinds of a suggestion's items); a key whose blue must stay blue
writes the old toga value out (`authorityColor.ts`, the highlight's blue icon in `highlightColors.ts`); no text
under 11 px (px, a length or rem); elevation by kind (see «Pietra 2» below) — cards `shadow-sm`, menus and popovers
`shadow-md`, windows and dialogs `shadow-lg`, never `xl` or `2xl`; flat paper, no gradient but the comparison's hatch
(`GapCell`; `Skeleton` is flat since LC98) and the two tokens of «Pietra 2»; `index.css`'s `@apply` is read too. `Button` sinks 1 px when pressed, in
120 ms (it no longer scales); a hover that moves or grows something sits under `[@media(hover:hover)_and_(pointer:fine)]` (`HOVER_LIFT`).

**Pietra 2** (shape and depth; the colours above do not change, but for the field border). The tokens live in `index.css`;
the guards (`test/commonControlsGuard.ts`, `styleRules.guard.test.ts`, `lib/pietra.guard.test.ts`, `theme.test.ts`) read them.
- *Radius scale*: `rounded-sm` 6 px (chips, tags), `rounded-md` 14 px (fields, selects), `rounded-lg` 18 px (cards, panels, tiles),
  `rounded-xl` 20 px (sheets, dialogs, menus), `rounded-2xl` 24 px (the largest sheets). Buttons, segmented controls, sidebar entries
  and the header's search are pills (`rounded-full`, `PILL_RADIUS`); a circle stays a circle. In `ui/controlStyles.ts`: `PILL_RADIUS`,
  `CONTROL_RADIUS` (= md), `CARD_RADIUS` (= lg). No hand-picked `rounded-[Npx]` off the scale, no `3xl`: the guard's per-file
  exception table lists what is left (a list that only shortens), and `rounded-full` is for a pill or a circle only.
- *No values by hand*: a utility never writes a hex colour (`bg-[#…]`) outside the reading mode's paper themes, and paddings, margins
  and gaps come from Tailwind's scale. `lib/pietra.guard.test.ts` lists the files that still write a length of their own (`py-[11px]`),
  with how many: a list that only shortens. Lengths worked out from `env()`, `calc()`, `max()` or `var()` are fine.
- *Depth*: shadows come from the `--shadow-*` tokens only (no `shadow-[…]`, no `drop-shadow`). They point at the `--sh-*` sets of
  `:root` and `.dark`: a top light, a faint foot shade, a tight contact shadow and a wide soft one in warm brown-black (`58 42 22`;
  `14 9 3` in the dark); `md`, `lg` (menus, sheets) the longer drop; `inset-shadow-xs` a field's slight sink. A raised button
  has `shadow-xs` and drops it with `active:shadow-none` while it sinks (`ACTIVE`, `active:translate-y-px`, `--dur-press`).
  Nothing overrides a shadow utility per theme, so `active:` and `hover:` shadows work in the dark.
- *Canvas*: `--canvas` (a warm cream wash, light and dark) is the body's background; `Layout` and the desktop sidebar are
  transparent or a veil over it, panels and cards are the raised surfaces. Its darkest stop keeps the quiet text at 4.5:1 (`theme.test.ts`).
- *Field border*: `--field` (`#8a8478`, dark `#80796b`), `FIELD_BORDER`, at least 3:1 on the card and the paper; the LC146 focus
  border (`--focus-line`) is a step darker, so focus still shows. The secondary button and cards keep the hairline (`CONTROL_BORDER`).
- *Inverted surface*: `--inv` / `--inv-ink` (warm ink with cream text; cream with ink in the dark) and `--sheen` (the light along
  its top), for the surfaces that will use them; text on it is 4.5:1. The canvas and the sheen are the only gradients, only in `index.css`.
- *Typefaces*: caratteri: Inter + EB Garamond; Figtree + Newsreader provati e scartati da Luca il 3-12 (L-93 annullata; commit di prova `cf7bd5ca`, annullato dal revert). All self-hosted (`@fontsource-variable`).
- *Serif only where it reads* (Luca 3-12: serif solo per titoli di pagina, saluto e testo giuridico; schede e liste in sans): `font-serif` stays for page titles (`PAGE_TITLE`, the group heading «Oggi»), the Scrivania greeting and legal text to read (articles, judgments, notes, Studia's card text); titles of cards, tiles, widgets and sections, and the names in the rows of any list (practices, norms, acts, tasks, history, results) are `font-sans font-medium` (500; Inter). Dialog and empty-state titles, and Studia's session text, are as before.
- *Headings* (L-90, revised 3-12): titles stay in EB Garamond (`font-serif`) as before Pietra 2: page titles (`PAGE_TITLE`), card and
  section titles, big numbers, the Scrivania greeting, dialogs and empty states. Inter (`font-sans`) is for the interface (labels, buttons, fields).
- *App frame* (L-91): not drawn yet: the web app has no flag that says it runs inside the desktop app, and the frame must
  appear on the web only (from 1280 px, never on a phone).
