# Comparison, discussions, index window, going back

## Passage discussions

**Passage discussions on the reading surface**: the discussion wiring of a reading surface
lives in one hook, `useDiscussionWiring` (passage threads load and reload, the ones that still
land in the text, the panel's open state, the focused thread, the «Discuti» draft, the text
fingerprint; it returns the props the panel takes), and one status component,
`PassageThreadsStatus` (the loading line, the failed-load alert with its 44 px «Riprova»).
The article and a decision's surface both use them. Under it, `useArticlePassageThreads(anchor,
{ enabled?, plainText? })` loads the passages of one subject: the caller gives the anchor
(`{normaKey, articleId}`; the article folds `Boolean(articleId)` into `enabled`) and the plain
text, and the hook returns `locations`, where `locatePassage` says where each passage lands in
that text (the one place «detached» is computed). A reload reaches every mounted copy of the
subject (the phone view and the desktop panel) and keeps the previous list meanwhile. The result
is counted on the round-B sign (`data-threads`, speech-bubble icon). In the text, words stay clean until a
discussion is opened. Each passage discussion that lands is a card beside the text (`ThreadCard` in
`AnnotationMargin`), and the block's sheet (`BlockAnnotationsSheet`) lists the block's, with their quotation, title,
author, reply count, and an «Apri glossa» action that opens the discussion panel (the interface calls
a discussion a «glossa»: «Glosse sull’articolo», «Glosse sulla decisione», «Nuova glossa»,
«Glossa sul passo»; the code keeps `thread` and `discussion`). The discussed
words light up only for the discussion open in the panel (`focusedThreadId` →
`.vlx-thread-focus`), nesting inside any highlight over the same words. When the
article text changes, a discussion whose words moved re-attaches to the new location;
a detached one stays listed in the panel with a notice and its original quotation,
never hidden or deleted. The article surface and a found decision's surface (`DecisionReadingSurface`) use this, the
decision through the same hook and panel with its anchor (`articleId: ''`); its
`renderDecisionHtml` takes `threads` and `focusedThreadId` and the text hash is that of the
projection. A decision found without its text still takes general discussions
(`DecisionDiscussionsWithoutText`: the button and the panel, no «Discuti», no passages, no text
hash). The toolbar's button is the shared `DiscussionButton`. A decision's panel withholds a
withdrawn passage's quotation from every reader but the thread's author and the admins, until an
admin releases it, and fails closed: a passage whose state is not known (loading, reloading,
failed load, a thread missing from the passages list, a decision shown without its text) is
withheld like a detached one. The rule is the panel's alone: the API still returns the stored
quotation to any signed-in caller (spec §8.7), so withholding is presentation, not access control,
and no other view may show a decision thread's `passage.quote` without the same rule. Server-side
withholding is a precondition for opening LexCraft to the public.

## «Confronta articoli»

**«Confronta articoli»** (`features/compare/CompareView`, spec `docs/superpowers/specs/2026-10-13-compare-articles-design.md`):
a full-screen overlay (`data-find-overlay`) over two articles chosen from the practices, a search or the history; a
modal dialog in ARIA terms (`role="dialog"`, `aria-modal`, named by its title «Confronta articoli»), with `Modal`'s focus
(`useDialogFocus`: the focus on «Chiudi il confronto» as it opens, Tab kept inside, the focus back as it closes; Esc
only when it is the top-most and nothing inside took it) but not its scroll lock, and, as `Modal`, it does not make the
page behind inert: what keeps the keyboard out of the page is the trap alone. The dialog is the whole layer, backdrop included, not only the panel: what it
opens is portalled there, not in the body (`CompareDialogRoot`: the update notes' `UpdateNotePopover`, `portalRoot`),
since a modal dialog hides from a screen reader what lies outside it and its trap would pull the focus out; on the
layer the note is bounded by the window, not cut by the panel's edge. A popover portalled inside a dialog keeps its
own Tab (`useDialogFocus` leaves a focus inside `[data-floating-ui-portal]` to floating-ui's guards, which hand it to
the next tabbable after the popover's place, else its reference); should that be outside the dialog, the focus comes
back to the dialog's first control.
`Layout` mounts it — and so fetches its chunk — only from its first opening in the visit (`useCompareOpened`), a
spinner where it will stand while the code arrives, and keeps it mounted after, as before (its full-screen choice
survives a close); the spinner shows only while the comparison is open. Its code that cannot be fetched, or an error
of the comparison in use, closes it instead of taking the page down (`CompareBoundary`; on develop the app went
blank), the error in the console, no words on screen; the next opening asks for the code again, which mends a dropped
connection but not a file a deploy removed (missing until the page is reloaded, as for a lazy route);
`lazyModules.guard.test.ts` refuses a static import of any module of `features/compare/` outside it. The
body is `CompareBody`: `compareArticles` (`utils/articleCompare.ts`, pure, ranges only) pairs the commi — by printed
number, else by words, else by place (one lone comma facing one) — and labels them (invariato / modificato / riscritto / aggiunto / abrogato) when it is the same
article in two versions, each citable (`describeVersion`; a side whose window misses the day asked for, or that
did not exist yet, makes it two articles, with that side's `VersionBanner` above the rows); two different articles are only set side by side. On the desktop a grid (label, left, right; a
hatched `GapCell` where a side has no comma), on a phone (`useIsDesktop`, one layout per breakpoint) one column with a
44 px switch between the two versions and «Differenze». Each cell is the reader's own markup for that comma:
`renderArticleHtml` with `only` (the range of whole blocks) and `changes` (the word diff's ranges, wrapped in
`.vlx-del`/`.vlx-ins`), so every column still spells its `article_text` minus `\n` (gotcha 23;
`CompareBody.test.tsx` checks it on the 27 real texts). The heading, the rubric and the AGGIORNAMENTO tail are cells of
their own (`compareLayout.ts` `layoutComparison`/`tailRange`), so nothing is left out; «Solo le modifiche» folds the
invariati and a folded comma is not drawn. «(( ))» is a light highlight with the brackets collapsed by CSS (`font-size:
0`), never removed; `(119)` references are not compared and open their note through `useArticleTextInteractions` (one
container for both columns, the note read from the article of the column the chip sits in; the tails' fold is shared).
A comma over `DIFF_WORD_CAP` words that would have been «modificato» is «riscritto» with the line «troppo lungo per il
confronto parola per parola» (`tooLong`). One scroll replaces the old synchronised scrolling (the rows are the
alignment).

## Notes, highlights, discussions, saved-norm check, index, going back

**Notes**: a space under the toolbar (`NotesPeekPanel`; LC139, L-73: it was a popover, a sheet on a phone; with «A
margine» the same panel is its voice «Le tue note») for
browsing and free notes; the notes beside the text (`AnnotationMargin`: a card per anchored note, read, edited and removed there,
and the editor of a new one — the selection bar's «Nota», the note tool —, a sheet from the bottom with no room); a
click on a wavy underline goes to its card; the block's sheet from a sign, for everything one block holds. Deliberately
distinct entry points — don't collapse them.

**Highlights**: created, removed and recoloured from the selection — `SelectionPopup`'s «Evidenzia» and H, or the
highlighter (`HighlighterButton`, its tool and its menu, A4) —, always through `useHighlightInk`'s rules. The toolbar's
«Evidenziazioni» button (with «A margine», the entry of «Altre azioni») opens `HighlightsActionsPicker`, a space under the toolbar (LC139) that toggles visibility and
exports to `.txt` — it is not a second creator (that was tried and rolled back). The toolbar's spaces (LC125, LC139,
L-73) open one at a time under it (`space` in `ArticleTabContent`, the decision's two likewise): «Aggiungi alla
pratica», «Note», «Evidenziazioni», «Copia» (`ui/CopyModal`), «Esporta…» (`AdvancedExportModal inPage`; Study Mode,
itself still over the page, keeps its window) and «Testo alla data». Each is a `ReaderSpace` (an `Expand`, a region
with its title and «Chiudi»; the focus on the space, never in a field; Esc and «Chiudi» give it back to the command,
and wait while a PDF is written): the twin of the Forum's `ForumSpace`, to be unified.
Hiding them also hides the shapes of an application's passages on the signs and the signs that hold only
them.

**Discussions**: the toolbar's speech-bubble button opens
`ArticleDiscussionPanel`, a draggable portal whose anchor
(`{normaKey, articleId, articleLabel?, version?}`), `label`, `heading` and
text-changed notice come from the caller (the article's wording is the default;
the load keys on the anchor's fields, so an inline object does not refetch)
(threads, replies, votes, report; moderation
is admin-only, `PATCH /admin/article-discussions/:id`). A new discussion can also
start from a selection via the "Discuti" button in `SelectionPopup`, which opens
the panel composer with a draft passage block and makes the title optional (the
quotation stands in for it). Every new discussion records the `textHash` (SHA-256
fingerprint) of the text on screen, and an article's also its `articleUrn` (a decision
records no URN: the server refuses one). The article and a found
decision's surface mount the panel (the decision's anchor is `articleId: ''`, with its own heading and notice). The panel is mounted
for every rendered article and fetches **only while open** — a load on mount
cost one GET per article of a range.

**Saved-norm change check**: when a *bookmarked* article is shown,
`ArticleTabContent` posts `{norma_data, article_text}` to
`/notifications/normas/check`; the server keeps one snapshot per
`(user, normaKey)` and answers `changed` when the **text** differs, which
the reader toasts. The effect is keyed on `(itemKey, isSavedArticle)` and
reads the body through a ref, so a re-render with the same text as a new
object does not post again; it is separate from the highlights/annotations
load effect, which stays keyed on identity alone.

**The index is a window, the text is not.** `TreeViewPanel` takes a `variant`:
`'window'` on desktop — a draggable, backdrop-less window portalled to
`document.body`, parked where the user left it — and `'drawer'` on mobile, the
old right-side sheet. Neither closes when an article is picked: taking three
articles out of an index without reopening it is the whole point. Ownership of
the desktop window lives in the store as a single `structureWindow.blockId`, so
opening one block's index hands the window over rather than stacking a second.
The floating mechanism belongs to the *tool*, not the content — the owner's own
framing, and the correction that shaped round 2a.

**Opening an act without an article.** `resolveAct` (`utils/actUrn.ts`) resolves
an act's URN structurally, with no text fetched; `addActIndexToPractice` then drops
an article-less act on the active practice (created when there is none) and points the
window at it atomically. The
palette's "Apri l'indice e sfoglia" is the entry point. An act with zero
articles is a legitimate state — guard anything that dereferences the active
article (`StudyMode` is mounted conditionally for exactly this reason).

**Going back.** `readingBackStack` records **citation jumps and the jump from an article to a decision**. Picking from
the index does not lose your place, and a previous/next arrow is undone by the
opposite arrow; recording those would fill the stack with stops nobody wants.
`ReadingBackControl` renders once for the whole app — the stack is global, so a
per-practice copy would sit inside the very place an entry points at. It names its
destination, and it has no keyboard shortcut on purpose: every natural
combination for "back" already belongs to the browser. It floats centred above the bar of practices on the desktop (`bottomOffset`
from the bar's measured height) and, on a phone, a fixed 80 px up; the bottom is the one edge the table's sticky headings and the windows' headers leave free.
The reading surfaces push a `ReadingBackEntry` (`{ tabId, blockId, articleId, articleKey?, label }`: `tabId` names a practice, one of
its windows or the phone's reader, `blockId` an act or a decision) and `pushReadingBack` keeps it as a `PracticeBackEntry`
(`{ practiceId, subject, place }`, spec §6.3) — `table` for a practice's row, `beside` for a window or the reader — the
row named by the entry's `articleKey` when a practice's row gave one (its `readingOrigin.articleKey`,
so a past text comes back as itself), else found through `findPracticeArticle`. An entry that names nothing the
practices hold is not kept. The entry is live while its practice holds the subject, and `popReadingBack` walks back to
it itself (the practice made active, the row revealed or the window reopened, or an open window asked to take focus
through `windowFocusRequest`, a one-shot signal the window takes atomically; a topic-search window is never a target; on a phone the same step opens the full-screen reader on a subject read beside, or closes it for a row of the table, since a phone has no windows).
`moveActToPractice` rewrites the entries that name the moved act.
