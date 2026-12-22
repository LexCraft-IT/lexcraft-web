# The Forum and the Community

## Publishing in the community from the app

**Publishing in the community from the app** (G-850, G-851; core spec `2026-12-22-app-community-writes-design`): in the
reader only, with an account connected and the permission given once on `/connect` (a box never ticked in advance, whose
words are the server's, approved one by one). `useAppPublishing` says whether this app offers it (`publishOffered` in
`/local/online`; an older app stays read-only); every write goes through `ensurePublishing` (`services/communityPublish.ts`),
and `features/onlineAccess/CommunityPublishHost` says what is missing. «In the app» and «may write» are two questions:
what depends on the surface (the three most voted, no quotation released by an administrator) asks `useInDesktopApp`.
Three rules: «Discuti» asks for the permission **before** the panel opens, since opening it tells LexCraft which text is
read (G-679, D4); the note tool's «Glossa» stays private in the app; the composer shows the passage whole and the
account's name, and like a reply always says not to write what could identify a client (in the app only). A write with no clear answer (`outcome_unknown`) is looked for (a glossa in
the list, a reply in its own discussion), and pressing again looks for it once more before sending.

## Moderation, profile, passages, notifications

- `features/bulletin/`, «Moderazione» (`/forum/moderazione`, `ForumModerationPage`, a base Luca is to refine): the
  reports on discussions, replies and comments (`forumModerationService`, `/api/moderation/*`), one entry per
  contribution (`ReportedItem`) with every reason, the reporters never named, and the text as it was when reported where
  it changed. Who may moderate is the server's answer alone: the sidebar's entry follows `pendingReports`, and the page
  says it is the moderators' on a 403. Each decision (`ModerationDecision`, in a `ForumSpace` under the entry) says first
  what the author and the others will see, and asks a reason for the server's log: «Nascondi» (under a category), «Archivia»,
  «Mostra di nuovo», and «Svuota» for an administrator on a contribution whose author's account is gone. After a decision
  the list is read again, the focus on its title, and `FORUM_REPORTS_CHANGED_EVENT` moves the count. `HiddenNotice` tells
  the author and the moderators, in the discussion, that a contribution is hidden and under which category; its author has
  «Fai ricorso» there, once per hiding (`POST /forum/appeals`), then reads how the appeal stands and, rejected, why
  (the notification of the decision says it too, `appeal.reason`). «Ricorsi» is the page's
  fourth tab, an administrator's alone (`AppealsQueue`): the appeal, the contribution, the moderator's logged reason, and
  «Accogli» or «Respingi» (`DecisionForm`, shared with the reports' decisions).
  «Schede di Learn» (T209, `/forum/moderazione/schede`, `CardReportsQueue`, a link on the page beside «Segnalazioni sui
  profili», `/api/moderation/card-reports`): the community's cards that were reported, one entry per card, the moderators'
  as the discussions' (a subject's moderators read their subjects' alone; a 403 says the page is the moderators'). The
  card is read whole (a fill-in-the-blank with the gaps' words marked, `ClozeText`; a true/false with «Vero» or «Falso»),
  with its subject, state and score, and each report: reason (the Forum's labels), details, the date and, where it
  differs from the card today, the copy of the text as reported; never the reporter. «Nascondi» (under a category, the
  one most reports give proposed), «Archivia», and «Mostra di nuovo» on a hidden card (`PATCH /moderation/cards/:id`),
  each in a `ForumSpace` with its consequences and a reason (`DecisionForm`); a card gone for good can only be filed. A
  404 (decided by another) or 409 (the card is gone, or already as asked) reads the list again with the server's words.
  The Forum's count on «Moderazione» is the glosse's alone: the server does not count the cards' reports in it.
- `features/bulletin/`, the Forum's profile (a base Luca is to refine): `/forum/profilo` (`ForumProfilePage`, one's own:
  the real name or a pseudonym, never both, the declared qualification, the subjects) and `/forum/profili/:profileId`
  (`ForumPublicProfilePage`: the public page, its validated contributions, «Non è chi dice di essere»). Behind the server's
  switch `forum_identity`, which `GET /forum/profile` says as `required` (`useOwnForumProfile`, read by each page that needs
  it, kept in no store): off, or unknown, both addresses go back to the Community, and its names, links and lines are as
  without profiles (`ForumIdentityContext`). The form says before saving when the real name will show on what is already
  published. «Segnalazioni sui profili» (`/forum/moderazione/profili`, `ProfileReportsQueue`) is an administrator's, while
  the switch is on: withdraw a name, with the reason the person reads, file, give it back. A write refused for want of a profile says the server's words (`utils/forumWriteFailure.ts`).
  The Community's licence (T209): the first glossa, reply or comment under a version of `CONTRIBUTO_COMMUNITY` is
  answered 409 with the text; `articleDiscussionService.create`/`comment` go through `services/communityLicence.ts`
  (`withCommunityLicence`), which asks `CommunityLicenceHost` (mounted once in `Layout`) to draw it in
  `studia/AcceptTextDialog` and sends the write again with `accettoTestoId`; declined, the write fails with
  «Non pubblicato: per scrivere nella Community serve accettare il testo.» No caller draws a dialog of its own.
- `features/bulletin/ForumPassagesView` — the Community's «Passaggi delle sentenze» (T212, `/forum/community/passaggi`,
  `ForumCommunityPage view="passages"`; the two views are `SegmentedTabLinks` over the list, «Discussioni» and «Passaggi
  delle sentenze»): the decisions' passages shared with a label, read from the feed with `passages: true` (a view on the
  glosse, never a store of its own), filtered by label (`FilterChip`s), court (the decision keys' prefixes) and the
  page's subject, «Più votati» (the default) or «Più recenti», 20 a page with «Altri passaggi». Each row: votes, label,
  the decision's short citation, the quotation, the author's line; it opens the decision on its passage
  (`feedLabels.passagePath`: the decision's address with `?glossa=<id>`). A quotation the server withholds (D7: not
  found in the decision's current text in the last seven days) reads «Passaggio in verifica», and its row opens the
  discussion's page instead (it would not land in the decision for this reader): the server decides, as for the rest
  of the feed. A read replaced by a newer one (a filter changed meanwhile) is dropped. The discussion's page shows the
  label, and its link opens the decision on the passage (`CommunityTarget`'s `glossaId`). In the desktop app the Community is a note (`surfaces.ts`), and so is this view.
- `features/bulletin/CommunityNotifications` — the Community's notifications, over the list of discussions (a base Luca is
  to refine; `GET /forum/notifications`, `POST …/read`): the unread ones, each a link that marks it read, «Segna come
  lette», and «Tutte le notifiche» for the read ones (a hidden discussion is in no list: its author finds it there). They
  never say who acted. `community` counts them on «Community» and in the section's `total`; «Dossier pubblici» counts
  the rest, which its page clears.
