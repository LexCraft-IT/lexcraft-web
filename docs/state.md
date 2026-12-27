# Frontend state, collections, aliases

One Zustand store (`store/useAppStore.ts`) with Immer. Always mutate through
actions.

**Server-backed** (hydrated by `fetchUserData`, mutated optimistically then
synced): bookmarks, dossiers + items, environments (read-only: the Forum's archive), quickNorms, customAliases,
annotations and highlights (these two hydrate per-article via
`loadAnnotationsForArticle` / `loadHighlightsForArticle`: each reader for its text, Study Mode for the article it
shows — one reached with its arrows may be a row never opened). The search history is
not a store slice: `HistoryView` keeps it in local state and reloads it on mount.

**Not in the store:** the planner's tasks are server state read per view (`planner/useTaskView`; see «The
planner» above), never in `useAppStore`; `planner/plannerStore` holds only what the planner's surfaces share
(a write counter, the bar's count, the server's day, the quick-add dialog, the planner's toast). Study cards are server state fetched per view (`studiaService`, `useMyCards`,
`useArticleCards` over `utils/articleCardsCache.ts`, `useReviewSession`), never in `useAppStore`.

**UI-only** (persisted to `localStorage` through the `persist` partialize):
settings and `searchPanelState`. The practices of the norm-tab redesign (`practices`, `activePracticeId`; spec
`docs/superpowers/specs/2026-10-08-norm-tab-container-design.md` §9-10) are the session's since LC60: `localStorage` keeps
only those a browser had saved before, while their riquadro waits (`corpusPracticesPending`), and what is open
in the Ricerca (references only, no table bound to a dossier) crosses a reload through this tab's `sessionStorage` (`store/readingBench.ts`; `practice-in-dossier.md`). The
persist `version` is 1: `migrate` turns a browser's version-0 state into practices once —
the sanitized `practices` when it carries `practicesSeeded: true`, else `practicesFromTabs` over its
`workspaceTabs` — and drops `workspaceTabs`, `highestZIndex` and the marker; the topic searches it
could not reopen are told once (`practiceNotice`). `merge` sanitizes the practices
(`sanitizePractices`), which also drops `brocardi_info` and `brocardi_error` from every saved article
(D-078: an article saved before kept showing Brocardi until it was fetched again), and `addArticles` drops
them from every article on its way in (an API not yet updated, during a staggered release, may still send
them; they would sit in `localStorage` until a reload); the old
`show_brocardi_info` and `hasBrocardi` in saved searches, quick norms and `?norma=` links are left where
they are, inert: no code writes or reads them, a saved quick norm or link still sends its flag as saved,
and the Python API ignores it. `persist` writes through `utils/guardedStorage.ts`: a save the
browser refuses (a full `localStorage`) is logged and told once as a sync error, never thrown out of
`set`. `clearUserData` empties the practices.

## The backup of the old saved workspace

Before the first conversion the raw version-0 value is copied once to `visualex-storage.v0-backup`, so a
browser's old tabs can be recovered by hand should the conversion go wrong (never overwritten; skipped,
with a logged warning «saved workspace too large to back up», when the value is over 1 000 000
characters, so the copy cannot fill the browser's space). The key holds a user's saved norms and
searches: `clearUserData` (logout) removes it, and nothing reads it back in the app.

The partialize deliberately holds UI state only. **Every user-owned slice is
server-backed** — see gotcha 17, which is the rule any new slice must follow.

### How the collections differ

- **Dossiers** (`/dossier`) — the working file for a task: many articles, read in
  place, reorderable, exportable, shareable. This is where real work happens.
- **Bookmarks** (`/segnalibri`, from the user menu) — «Aggiungi ai segnalibri» in the reader's «⋯»; the page
  (`bookmarks/BookmarksPage`, a base Luca refines) keeps them in folders. An article's key carries no version, so a
  bookmark opens today's text. The folders are read by the page (`folderService`), never in the store. Deleting a
  bookmark never touches the article's notes and highlights; deleting a folder takes its subfolders and leaves every
  bookmark without a folder, and its confirmation names what goes (`folderTree.folderDeletionMessage`).
- **History** (`/history`) — server-side search history, a typographic list by day (L-87, 26 Nov 2026): each row
  the kind in words («Norma», «Sentenza»), the citation, the act and the time; a row reopens its norm in the version it
  was read in, or its decision at once (no preview); «⋯» adds it to a practice (a new one asks its title under the
  row) or to the frequent searches, or takes it off. Removing a row, a day or everything has no question before and
  is behind «Annulla» (L-84): the rows leave the screen, the `DELETE`s go when the notification closes or as the page
  goes (`store/deferredRemovals.ts`, `history/historyRows.ts`), and a reading meanwhile leaves them out. No free text
  is kept: a row is a norm or a decision (L-86). The Scrivania shows the last five («Letto di recente») and ⌘K has a
  row to the page. `NormaChangesSection` lists the "a saved norm changed" notifications on the Scrivania (L-88); the
  avatar of the user menu and its «Norme salvate aggiornate» entry count the unread ones
  (`useForumNotifications().count.normaChanges`, deliberately kept out of the Forum's `total`); the entry leads to
  the Scrivania, which with a practice open is the reader, not the desk. Marking read dispatches
  `NORMA_NOTIFICATIONS_CHANGED_EVENT` on `window` so the badge drops before the next 30s poll. A row is a norm
  (`act_type`) or a decision (`decision_key`, never both): `DecisionEntryView` records a found decision once per
  opening: the key it sent is kept on the practice's entry (`historyRecordedKey`, persisted with it,
  `markDecisionEntryRecorded`), so a remount, a closed and reopened row or a reload never records again, while a
  new entry does (the copy on screen only). The entry is marked before the request, so a failed request is not
  retried (not even after a reload) and the failure is logged: the history is a convenience.

All of them reopen a norm through `triggerSearch()`.

### Aliases

Three different things. Conflating them is the recurring mistake.

- **Presets** (80) — shipped in `preset_aliases.yaml`, served by
  `GET /fetch_alias_catalog`. 21 of them only rename an act type: "codice
  appalti" IS the "Codice dei contratti pubblici" row already in the palette's
  list of acts, so listing them duplicates that list. The palette shows only the 59
  that carry a number and a date (`gdpr` → Reg. UE 679/2016), which is work
  the list cannot save.
- **Known acts** (392) — names `act_resolver.py` understands unaided ("statuto
  dei lavoratori", "TUSL"). These need no alias at all; one would only drift.
- **CustomAlias** — the user's own, server-backed. A custom trigger beats a
  preset of the same name, because the client resolves its own aliases before
  asking the server. So the palette hides the shadowed preset rather than
  advertising a shortcut that no longer runs, and the manager badges it
  "sovrascritto".

The aliases are a part of the Impostazioni page (`AliasSection`, `/impostazioni#alias`, LC84), reached from the
index there and from the palette's «Gestisci alias»; in
the palette the presets cost one line of header text at rest — they render as
rows only once the user types, matched by `queryMatches` (`paletteActs.ts`). `useAliasCatalog`
keeps its `loaded` flag in component state, so the palette and the page each
fetch the catalog once for as long as they stay mounted, nothing persisted.
