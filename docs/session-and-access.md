# Session, sign-in and the pages without an account

## The norms without an account

**The norms without an account** (G-774): `/norme` (`features/publicSearch/PublicSearchPage`), outside the signed-in
layout, reads a norm in force from a citation (`useSearchQuery`, then `ArticleReadOnly`: no notes, highlights,
discussions or dossiers). The ingress lets such a reader through to the norm routes alone (core
`ANONYMOUS_NORM_ROUTES`), per address, 60 readings every 10 minutes and 300 a day; past them the server's 429
`anonymous_limit` becomes `ANONYMOUS_LIMIT_WORDS.reached` (`services/api.ts`) in `articleFetchCache`. Signed out, `/`
with nothing after it leads there (`ProtectedRoute`); the sign-in page links it.

## The session

**The session is a cookie (A.1, G-455).** The server sets it at sign-in; scripts cannot read it, and no token is ever
kept in the browser. «Am I signed in?» is a state in memory (`authService.isAuthenticated`), answered by `/auth/me` at
start and by sign-in and sign-out. Every request carries `X-VisuaLex-Client: web` (the axios client by default,
`legalFetch` on writes, a hand-made `fetch` with `webClientHeaders()`), which the server's CSRF guard asks of every
write. A 401 ends the session (no refresh), except on `/auth/me`, the sign-in and the sign-up; a 403 `csrf_refused` is
an error to show, never a sign-out. The API stays on the page's own origin (`/api`).

## The sign-in page

Outside the layout:
`/login` and `/register` (one page, `components/auth/AuthPage`, A1: the colophon — the mark, «LexCraft»
and one sentence — above a card, in one centred column (LC31), with two
tabs, «Accedi» and «Registrati» (`LoginForm`, `RegisterForm`, on the common `ui/Input` and `ui/Button` since LC116, with
`authForm.ts`'s `focusField` and the parts in `AuthFormParts.tsx`; the tabs are `ui/SegmentedTabs size="sm"` over the
two panels' box `#auth`, held still with its `disabled` while a request travels; a click sends the cursor to the
form, the arrows keep the focus on the tabs; `auth/auth.guard.test.ts` keeps these files and `/connect`'s
`ConnectPage` on the common controls, 4 and 8 px corners, no duration by hand); one parent route over both addresses, so a change of tab replaces the address — the
router state that carries the return after the login travels with it — and keeps the page mounted. The tab
is the page's own state, read from the address when it opens: React Router 7 applies a navigation in a
transition, so a tab read from the address would lag one render behind the click. `useAuth` runs
once, in the page, and `LoginForm` takes it as a prop. The card takes the height of the form shown :
both forms stay mounted, the one not shown out of the flow (`absolute` from the box's top), `invisible` and
`inert`, and the box that holds them is as tall as the shown one (`height: auto`, always clipped by `overflow: clip`,
which makes no scroller); only across a change of tab is its height written, from where the box is to the new
form's, read after the commit (a fresh «Registrati» after a sign-up), in `--dur-panel` (240 ms), let go at `transitionend` (at once
under reduced motion); each form keeps what was typed in
it, and its error (after a
sign-up, the confirmation stays until the tab changes, and back on «Registrati» a new key mounts the form
empty; «Torna ad Accedi» finds a fresh sign-in form too, a new key, with the failure the page's `useAuth`
still holds not shown); «Crediti»
is the last row of a grid as tall as the window; the page is its own scroller (`h-app`) with
`scrollbar-gutter: stable`, so a low window does not shift sideways when a bar appears; on a computer the
card's top sits where the card on «Accedi» is centred above the foot (`--login-card-h`, its measured height), so
«Registrati», or a form that grows (an error), grows downwards, the tabs never move and the page scrolls when the
window is too low, and the colophon is centred against the card on «Accedi» (as tall as it, `md:min-h`; text
left-aligned; on a phone centred above it) and holds still; its title is the LexCraft logo (LC16, `ui/LexCraftLogo`,
the `h1`'s name «LexCraft»), 196 px wide up to `lg` and 260 px from it (between 768 and 1023 px the column beside the
card is 196 px), its «L» flush with the line under it from `md`. **The logo's intro** replaced the column that rose
and the word written in ink (A3, `vlx-ink-*`, gone): once per opening, the design file's variant 1 («Va e torna,
resta pietra», `index.css`'s `vlx-logo-*`), in its taller box from the first frame; still under reduced motion (no
class, and the rules only exist with motion allowed). Not yet measured in a browser. The register form fits a window 768 px high
inside (1366×768, 1470×753 measured as viewports; a 768 px screen with a browser's bars scrolls a little) by
its spacing (`space-y-4` between fields, `space-y-1.5` inside one), the sign-in form spaced the same. While a sign-in or a
sign-up is on its way the tabs hold still (`aria-disabled`): its answer would land on the hidden form. A
return address that is the page itself (`isLoginPage` in `utils/returnTo.ts`, either tab) goes to `/`
instead, or the entrance would stay on screen. Each form has a visually hidden
`h2` («Accedi», «Registrati»), the tab being its heading on screen. A click or the link under a form puts
the cursor in the new form's first field (once it is enabled), the arrows keep it on the tabs; the mark
slides by `transform`, the form leaving fades (its `visibility` follows at the end of the fade; the form
coming in has no transition, which would hold it hidden for a frame and lose the focus sent to its first
field), the next comes in from the side of its tab, and under reduced motion the change is immediate; «Controlla la
posta» after signing up is drawn in the same card, with «Invia di nuovo il link» (`ResendLink`), which the sign-in
form offers under every 401 (the server answers an address not confirmed as a wrong password, so as not to say
which); under the sign-in form, «Password dimenticata?»).

## The self-service pages

The self-service pages (spec 2026-12-13-auth-self-service-design in the core; a base to refine), public, on one plain
card (`components/auth/AccountLinkPages.tsx`): `/verify-email`, `/forgot-password`, `/reset-password`. A mail's link
carries its token in the fragment (`#token=`), read once and taken off the address; it is spent only by a submit
(«Conferma e accedi», which asks for the password chosen at sign-up, «Salva la nuova password»), so a mail scanner
that opens links does not use it up. Sign-up,
«another link» and «password forgotten» get one answer whatever the address (no enumeration); a username in use is a
400 `username_taken`, which puts the focus on that field. Confirming signs in (the server sets the cookie, unless an
administrator must approve); a reset opens no session and ends every other.

## `/crediti`, `/connect`, `/admin`

Also outside the layout: `/crediti` (public, below), `/connect` (the consent page an MCP client's
authorization request lands on: signed in, the user approves or refuses; for an application known by the
address of its metadata document, CIMD, the page names the host that publishes the document, `client.idHost`,
and says so in the «non verificata» notice, adding when `client.loopbackRedirect` (the request goes back to this
computer) that the access goes to a program on this computer; «App collegate» names that host too) and
`/admin/*` (admins only).

## Sign-up closed: «La fine della beta» (G-874)

`useSignupOpen` asks `GET /auth/signup-status` once as `AuthPage` opens. Closed, «Registrati» shows `SignupClosed` in
place of `RegisterForm`; so does a form refused with 403 `signup_closed`, the last seat gone meanwhile. A failed or late
answer (1.5 s) shows the form: the server decides. The server never says why (the seats, the machine's
load), so every sentence of the page must hold for both. With few seats left (`few`) the form says that the seat comes
with the confirmation; a 503 `mail_quota` (the day's mails are finished) is an error of the form, in the server's words. `/auth/signup-status` stays in
`NOT_A_SESSION_END`: a server without the route answers 401, and the page would reload for ever. The page asks for no address: a waiting list is a new processing
of personal data and needs the privacy notice. The seats are set in «Amministrazione», «Iscrizioni»
(`components/features/admin/SignupSeatsAdmin.tsx`).
