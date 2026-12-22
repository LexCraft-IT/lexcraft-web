import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, LocateFixed, MessagesSquare, PenLine, Plus, Send, X } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';
import { buttonClassName } from '../../ui/buttonStyles';
import { Z_INDEX } from '../../../constants/zIndex';
import type { ArticleDiscussionComment, ArticleDiscussionThread, DiscussionDraft, PassageLabel } from '../../../types';
import { articleDiscussionService, type DiscussionAnchor } from '../../../services/articleDiscussionService';
import { ONLINE_SECTION_NOTE, ONLINE_SECTION_NOTES, isOnlineSection } from '../../../services/api';
import { OnlineSectionNote } from '../../ui/OnlineSectionNote';
import { GlosseReconnect } from '../../../features/onlineAccess/GlosseReconnect';
import type { ReportReason } from '../../../types/moderation';
import { getErrorMessage } from '../../../utils/errors';
import { forumWriteFailure } from '../../../utils/forumWriteFailure';
import { cn } from '../../../lib/utils';
import { isDialogOpen } from '../../ui/dialogStack';
import { useAuth } from '../../../hooks/useAuth';
import { useDesktopAppAnswer, useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { useAppPublishing } from '../../../hooks/useAppPublishing';
import { ensurePublishing, isOutcomeUnknown, publishFailure, type PublishWriter } from '../../../services/communityPublish';
import { openOnWeb } from '../../../services/localOnline';
import { ReplyForm, ReportButton, VoteButton } from './discussionControls';
import { AlignedGlosses, type GlossAlignment } from './AlignedGlosses';
import { CitedText } from './CitedText';
import { useCommunityCitations } from './useCommunityCitations';
import { voteFailure } from './voteFailure';
import { Select } from '../../ui/Select';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Input } from '../../ui/Input';
import { Textarea } from '../../ui/Textarea';
import { FIELD_CONTROL } from '../../ui/controlStyles';
import { FIELD_TEXT } from '../../../constants/interactions';
import { MATERIA_LABEL } from '../studia/studiaLabels';
import { FILTER_CHIP_ROW, FilterChip } from '../../ui/FilterChip';
import { DEFAULT_PASSAGE_LABEL, PASSAGE_LABELS, PASSAGE_LABEL_NAME, SHARE_LINE_MAX } from '../../../utils/passageLabels';
import { PassageLabelPill } from './PassageLabelPill';
import type { Materia } from '../../../types/studia';

interface Props {
  anchor: DiscussionAnchor;
  /** Short name of what is discussed, beside the heading (e.g. «Art. 1453»). */
  label?: string;
  /** The panel's heading; the article's by default. */
  heading?: string;
  /** Shown on a discussion opened on a different text than the one on screen; the article's sentence by default. */
  textChangedNotice?: string;
  /** Said of a passage that is no longer in the text on screen; the article's sentence by default. */
  detachedPassageNotice?: string;
  /** With `withholdDetachedPassage` and no text to check against: why the quotation is not shown. */
  textUnavailableNotice?: string;
  isOpen: boolean;
  onClose: () => void;
  /** Recorded on every new discussion: the URN of what is discussed (none for a decision) and the SHA-256 of the text (projection) on screen. */
  articleUrn?: string;
  textHash?: string | null;
  /** Passage summaries are unavailable because their request failed. */
  passageLoadError?: boolean;
  /** Passage summaries are currently being refreshed. */
  passageThreadsLoading?: boolean;
  /** Retry loading passage summaries. */
  onRetryPassageLoad?: () => void;
  /** Where each passage discussion is in the text on screen (from locatePassage). */
  passageStates?: Record<string, 'exact' | 'moved' | 'detached'>;
  /** A discussion to show expanded and scroll to (from a sign's popover). */
  focusThreadId?: string | null;
  /** The passage discussion shown expanded changed (null: none): its words light up in the text. */
  onFocusThread?: (threadId: string | null) => void;
  /** Words selected with "Discuti" (or a decision's «Condividi il passaggio», `share`): the composer opens on them. */
  draft?: DiscussionDraft | null;
  /** The composer consumed or dropped the draft. */
  onDraftConsumed?: () => void;
  /** A discussion was created (the host reloads what the signs count). */
  onThreadCreated?: (thread: ArticleDiscussionThread) => void;
  /** Scroll the text to a discussion's passage. */
  onGoToPassage?: (threadId: string) => void;
  /**
   * The caller's policy for a passage that no longer locates in the text on screen:
   * when true, its quotation is withheld from every reader but the thread's author and
   * the admins, until an admin releases it. Off by default: an article keeps showing it.
   */
  withholdDetachedPassage?: boolean;
  /**
   * With `withholdDetachedPassage`: false when the caller has no text to check a passage
   * against (a decision found without its text), so the note does not promise a check.
   */
  passageTextAvailable?: boolean;
  /**
   * `panel` (default): the side view over the page, a dialog (a decision's, until its margin). `margin` (LC74): the
   * article's margin, a region in the page's flow — the host places it beside or under the text; it loads at once, so
   * the count is known before it is opened, and holds no focus and no Esc of the whole page.
   */
  layout?: 'panel' | 'margin';
  /** The number of discussions on the article (`margin`): the «Glosse» button shows it. */
  onCountChange?: (count: number) => void;
  /** `margin` beside the text (LC90): the glosses on a passage at the height of their words. Under the text: a list. */
  align?: GlossAlignment;
  /** The gloss whose passage is lit in the text (chosen here or from the text): marked, and joined to its words. */
  litThreadId?: string | null;
  /** What the margin says with no gloss yet; the article's sentence by default. */
  emptyNotice?: string;
  /** Spike (scrivania): the margin is a tab's content (variant B): no heading repeating the tab, no «Chiudi», and
   *  the focus stays on the tab unless the composer was asked for. */
  inTab?: boolean;
  /** The path of the same discussion on LexCraft online (`/?norma=…`): in the desktop app, under the three glosse,
   *  «Vedi tutta la discussione» asks the app to open it in the browser (G-804). */
  webPath?: string;
}

/** The replies to a thread, as the Forum counts them (`replyCount`): not the comments under them, nor an emptied one. */
function replyCount(thread: ArticleDiscussionThread) {
  const n = thread.comments.filter(comment => !comment.parentId && !comment.deleted).length;
  return n === 1 ? '1 risposta' : `${n} risposte`;
}

/** In the desktop app, the glosse read under a norm: the most voted (nota 12-12 §4). */
export const APP_TOP_GLOSSES = 3;

export function ArticleDiscussionPanel({
  anchor: anchorProp,
  label,
  heading = 'Glosse sull’articolo',
  textChangedNotice = 'Il testo dell’articolo è cambiato da quando è stata aperta questa glossa.',
  detachedPassageNotice = 'Il passo discusso non si trova nel testo che stai leggendo.',
  textUnavailableNotice = 'Il passo citato non è mostrato: il testo non è disponibile.',
  isOpen,
  onClose,
  articleUrn,
  textHash,
  passageLoadError = false,
  passageThreadsLoading = false,
  onRetryPassageLoad,
  passageStates,
  focusThreadId,
  onFocusThread,
  draft,
  onDraftConsumed,
  onThreadCreated,
  onGoToPassage,
  withholdDetachedPassage = false,
  passageTextAvailable = true,
  layout = 'panel',
  onCountChange,
  align,
  litThreadId = null,
  emptyNotice = 'Ancora nessuna glossa su quest’articolo',
  inTab = false,
  webPath,
}: Props) {
  const isMargin = layout === 'margin';
  const marginHeadingId = useId();
  const { isAdmin } = useAuth();
  // Keyed on the fields, not on the object: a caller may build the anchor inline.
  const { normaKey, articleId, articleLabel, version } = anchorProp;
  const anchor = useMemo(
    () => ({ normaKey, articleId, articleLabel, version }),
    [normaKey, articleId, articleLabel, version],
  );
  const [threads, setThreads] = useState<ArticleDiscussionThread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // The desktop app (local mode): the glosse live online only, and the panel says so quietly instead of failing.
  const [onlineOnly, setOnlineOnly] = useState(false);
  // In the desktop app the glosse are read where the sign-in reaches them (G-677), and written where the app offers it
  // (G-850): each first write asks `ensurePublishing`, which says what is missing.
  const inApp = useInDesktopApp();
  const appPublishing = useAppPublishing();
  const readOnly = inApp && !appPublishing;
  /** Who the app publishes as: the online account, whose name may not be the computer's profile's. Null on the web. */
  const [writer, setWriter] = useState<PublishWriter | null>(null);
  const mayWrite = useCallback(async (fresh = false) => {
    if (!inApp) return true;
    const got = await ensurePublishing({ fresh });
    setWriter(got);
    return got !== null;
  }, [inApp]);
  /** What was published from here: shown even past the app's three most voted. */
  const [publishedIds, setPublishedIds] = useState<ReadonlySet<string>>(new Set());
  const [justPublished, setJustPublished] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The community's view goes by votes (G-775, nota 12-12 §4; collaudo F19): the most voted first.
  const [sort, setSort] = useState<'recent' | 'active' | 'popular'>('popular');
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [materia, setMateria] = useState<Materia | ''>('');
  // A shared passage's label (T212): the short composer's, chosen among the server's closed list.
  const [passageLabel, setPassageLabel] = useState<PassageLabel>(DEFAULT_PASSAGE_LABEL);
  const sharing = Boolean(draft?.share);
  // «Passaggi condivisi» (T212): only a decision's passages shared with a label, offered once there is one.
  const [onlySharedChosen, setOnlyShared] = useState(false);
  const hasShared = threads.some(thread => Boolean(thread.passageLabel));
  const onlyShared = onlySharedChosen && hasShared;
  // The discussion the text asks for stays listed, shared or not.
  const visibleThreads = onlyShared ? threads.filter(thread => Boolean(thread.passageLabel) || thread.id === focusThreadId) : threads;
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const inRouter = useInRouterContext();
  const [releasing, setReleasing] = useState<Set<string>>(new Set());

  // Focus tracking state (derive during render when focusThreadId prop changes)
  const [prevFocusThreadId, setPrevFocusThreadId] = useState<string | null | undefined>(undefined);
  if (focusThreadId !== prevFocusThreadId) {
    setPrevFocusThreadId(focusThreadId);
    if (focusThreadId) {
      setExpanded(prev => {
        const next = new Set(prev);
        next.add(focusThreadId);
        return next;
      });
    }
  }

  // Draft tracking state (derive during render when draft changes)
  const [prevDraft, setPrevDraft] = useState<typeof draft>(undefined);
  if (draft !== prevDraft) {
    setPrevDraft(draft);
    if (draft) {
      setComposerOpen(true);
      // From «Discuti» to «Condividi il passaggio» or back, the words written for the other form go: a glossa's text
      // is no one line. A new share starts from «Passaggio utile».
      if (Boolean(draft.share) !== Boolean(prevDraft?.share)) {
        setTitle('');
        setBody('');
      }
      if (draft.share) setPassageLabel(DEFAULT_PASSAGE_LABEL);
    }
  }

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await articleDiscussionService.list(anchor, sort);
      setThreads(response.data);
      // The list is a page: the count is the server's total.
      setTotal(response.pagination?.total ?? response.data.length);
    } catch (failure) {
      if (isOnlineSection(failure)) {
        setOnlineOnly(true);
        setThreads([]);
        setTotal(0);
      } else {
        setError('Impossibile caricare le glosse. Riprova tra poco.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [anchor, sort]);

  // The desktop app signed in again with the glosse in reach (G-659): the list is read again, and the signs on the passages.
  const reconnected = useCallback(() => {
    setOnlineOnly(false);
    void load();
    onRetryPassageLoad?.();
  }, [load, onRetryPassageLoad]);

  // Fetch only while the panel is shown; the margin at once, for the button's count, and once. Not in the desktop app,
  // where the margin waits to be opened too (G-679, D4): a list at every article shown would tell the online server, with
  // the account, each article read; nor before the page knows where it runs.
  const inAppAnswer = useDesktopAppAnswer();
  const fetching = isOpen || (isMargin && inAppAnswer === false);
  useEffect(() => { if (fetching) void load(); }, [fetching, load]);
  const [total, setTotal] = useState<number | null>(null);
  const reportCount = useRef(onCountChange);
  useEffect(() => { reportCount.current = onCountChange; });
  useEffect(() => { if (total !== null) reportCount.current?.(total); }, [total]);

  // The focus goes into the side view when it opens and back to what opened it when it closes (Esc or «Chiudi»), or,
  // if that is gone (the margin's card redrawn), stays where the page puts it (R-32). Not the margin's: it is in the
  // page, the reader goes into it (the host gives the focus back to its button when it closes from inside).
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isOpen || isMargin) return undefined;
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    panelRef.current?.focus({ preventScroll: true });
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [isOpen, isMargin]);

  useEffect(() => {
    if (!isOpen || isMargin) return;
    const handleEscape = (event: KeyboardEvent) => {
      // A dialog open over it (the app's permission, the licence) takes its own Esc.
      if (event.key === 'Escape' && !isDialogOpen()) onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose, isMargin]);

  // The margin opened: the focus goes into it, so the keyboard does not cross the whole article to reach it (its slot
  // beside the text comes after it in the page); the composer's field takes it instead when that is what was asked.
  useEffect(() => {
    if (!isMargin || !isOpen || draft || inTab) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [isMargin, isOpen, draft, inTab]);

  // In the margin a notice («Segnalazione inviata…») is said, then goes by itself.
  useEffect(() => {
    if (!isMargin || !notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [isMargin, notice]);

  // In the margin the composer opens on a request (its line, or «Discuti» on words): the reader goes on writing in it.
  const composerRef = useRef<HTMLFormElement>(null);
  const writeLineRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isMargin || !isOpen || !composerOpen) return;
    composerRef.current?.querySelector<HTMLElement>(draft && !draft.share ? 'textarea' : 'input')?.focus({ preventScroll: true });
  }, [isMargin, isOpen, composerOpen, draft]);

  // In the margin the composer goes with the publication: the focus goes to the gloss published (on a passage, the one
  // chosen, its words lit), not to the page. After the margin's own focus above, which the draft consumed calls again.
  const published = useRef<string | null>(null);
  useEffect(() => {
    const id = published.current;
    const toggle = id ? document.getElementById(`article-thread-${id}`)?.querySelector<HTMLElement>('button') : null;
    if (!toggle) return;
    published.current = null;
    toggle.focus();
  }, [threads]);

  // The gloss the focus is on, in the margin: going from under the text to beside it, the glosses on a passage are drawn
  // again aligned (another list), and the one that had the focus takes it back.
  const focusedCard = useRef<string | null>(null);
  const aligned = !!align;
  useLayoutEffect(() => {
    const id = focusedCard.current;
    const at = document.activeElement;
    if (!id || (at && at !== document.body)) return;
    document.getElementById(id)?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, [aligned]);

  // Scroll to focused thread when present in threads list
  useEffect(() => {
    if (!focusThreadId || isLoading) return;
    const found = threads.some(t => t.id === focusThreadId);
    if (found) {
      const el = document.getElementById(`article-thread-${focusThreadId}`);
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [focusThreadId, threads, isLoading]);

  const toggleExpand = (thread: ArticleDiscussionThread) => {
    const isCurrentlyExpanded = expanded.has(thread.id);
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(thread.id)) next.delete(thread.id);
      else next.add(thread.id);
      return next;
    });

    if (thread.passage !== null) {
      if (!isCurrentlyExpanded) {
        onFocusThread?.(thread.id);
      } else {
        onFocusThread?.(null);
      }
    }
  };

  const sending = useRef(false);
  /** In the app the wait may be long: what is being sent is not changed or dropped meanwhile. */
  const [busy, setBusy] = useState(false);
  /**
   * What left and got no clear answer (G-850), with what the page knew before it: pressing again looks for it first, and
   * sends only when it is not there. A blind second press would publish twice.
   */
  const unsure = useRef<{ title: string; body: string; quote: string | null; label: PassageLabel | null; known: ReadonlySet<string>; loaded: boolean; at: number; anchor: DiscussionAnchor; /** «Annulla» since: it counts only for the same words sent again. */ dropped?: boolean } | null>(null);
  const unsureReplies = useRef(new Map<string, { body: string; known: ReadonlySet<string> }>());
  const RECENT_MS = 10 * 60 * 1000;
  /** The glossa sent, if it is online; undefined: it is not. Throws when it cannot be read. The newest first: a new one is in the first page. */
  const findSent = async (sent: NonNullable<typeof unsure.current>) => {
    const response = await articleDiscussionService.list(anchor, 'recent');
    return response.data.find(item => item.isOwner && !sent.known.has(item.id)
      && item.title.trim() === sent.title && item.body.trim() === sent.body
      && (item.passage?.quote ?? null) === sent.quote && (item.passageLabel ?? null) === sent.label
      // With the list never read, one of one's own from before could look the same: only a recent one counts.
      && (sent.loaded || Date.parse(item.createdAt) > sent.at - RECENT_MS));
  };
  /** The reply sent, if it is online: read in its own discussion, whatever page of the list that is on. */
  const findSentReply = async (threadId: string, sent: { body: string; known: ReadonlySet<string> }): Promise<ArticleDiscussionComment | undefined> => {
    const found = (await articleDiscussionService.get(threadId)).replies.find(item => item.isOwner && !sent.known.has(item.id) && item.body.trim() === sent.body);
    return found && {
      id: found.id, threadId, parentId: null, body: found.body, isHidden: false, user: { id: found.user.id ?? '', username: found.user.username },
      createdAt: found.createdAt, updatedAt: found.createdAt, voteCount: found.voteCount, userVoted: found.userVoted, isOwner: true,
    };
  };
  const NOT_THERE = 'LexCraft non ha risposto e la pubblicazione non risulta. Il testo resta qui: se premi di nuovo, prima ricontrollo.';
  const NOT_KNOWN = 'LexCraft non ha risposto: non so se è stata pubblicata. Il testo resta qui: se premi di nuovo, prima ricontrollo.';
  const EARLIER_WORDS = 'La versione di prima risulta già pubblicata. Queste parole non sono state inviate.';
  /**
   * Whether to go on sending: the account may write, and its name is the one on screen. Another name (the account changed
   * while the dialog was open) is shown first, and takes a press of its own (spec §3.3).
   */
  const maySend = async () => {
    if (!inApp) return true;
    const got = await ensurePublishing();
    setWriter(got);
    if (!got) return false;
    if (got.name === (writer?.name ?? null)) return true;
    setError(`Pubblicherai come ${got.name ?? 'il tuo account'}: controlla e premi di nuovo.`);
    return false;
  };
  /** An item put in a list once, whether or not a reading brought it already. */
  const once = <T extends { id: string }>(list: T[], item: T, last = false) => {
    const rest = list.filter(other => other.id !== item.id);
    return last ? [...rest, item] : [item, ...rest];
  };
  /** The app's own refusal for want of the permission or the account: said, and the way there opened (spec §1). */
  const leadThere = (failure: unknown) => {
    const code = (failure as { data?: { code?: unknown } } | null)?.data?.code;
    if (inApp && (code === 'community_write_required' || code === 'online_sign_in' || code === 'glosse_off')) void mayWrite(true);
  };

  const createThread = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft && !title.trim()) return;
    // A shared passage needs no words of the author's (T212), and takes one line at most; a glossa needs its text.
    if (!sharing && !body.trim()) return;
    if (sharing && body.trim().length > SHARE_LINE_MAX) return;
    // One at a time: a second press while the first is on its way would publish twice.
    if (sending.current) return;
    sending.current = true;
    if (inApp) setBusy(true);

    try {
      if (!(await maySend())) return;
      const extras = {
        passage: draft?.passage,
        articleUrn,
        textHash: textHash ?? undefined,
        ...(materia ? { materia } : {}),
        ...(sharing ? { label: passageLabel } : {}),
      };
      const now = {
        title: sharing ? '' : title.trim(), body: body.trim(), quote: draft?.passage.quote ?? null, label: sharing ? passageLabel : null,
        known: new Set(threads.map(thread => thread.id)), loaded: total !== null, at: Date.now(), anchor,
      };
      const same = (sent: NonNullable<typeof unsure.current>) => sent.title === now.title && sent.body === now.body && sent.quote === now.quote && sent.label === now.label;
      const left = unsure.current;
      const before = left && left.anchor === anchor && (!left.dropped || same(left)) ? left : null;
      let newThread: ArticleDiscussionThread | undefined;
      if (before) {
        newThread = await findSent(before).catch(() => { throw { unknown: NOT_KNOWN }; });
        unsure.current = null;
        if (newThread && !same(before)) {
          const earlier = newThread;
          setThreads(prev => once(prev, earlier));
          setPublishedIds(prev => new Set(prev).add(earlier.id));
          throw { unknown: EARLIER_WORDS };
        }
      }
      newThread ??= await articleDiscussionService.create(anchor, now.title, now.body, extras).catch(async (failure: unknown) => {
        if (!isOutcomeUnknown(failure)) throw failure;
        unsure.current = now;
        const found = await findSent(now).catch(() => { throw { unknown: NOT_KNOWN }; });
        if (!found) throw { unknown: NOT_THERE };
        unsure.current = null;
        return found;
      });
      const created = newThread;
      setError(null);
      setPublishedIds(prev => new Set(prev).add(created.id));
      if (inApp) setJustPublished(created.id);

      if (!threads.some(thread => thread.id === created.id)) setTotal(prev => (prev ?? 0) + 1);
      setThreads(prev => once(prev, created));
      setExpanded(prev => {
        const next = new Set(prev);
        next.add(created.id);
        return next;
      });
      setTitle('');
      setBody('');
      setMateria('');
      setPassageLabel(DEFAULT_PASSAGE_LABEL);
      setComposerOpen(false);
      // A glossa just written shows, whatever the filter.
      if (!created.passageLabel) setOnlyShared(false);

      if (draft) {
        onDraftConsumed?.();
      }
      onThreadCreated?.(created);
      if (created.passage !== null) {
        onFocusThread?.(created.id);
      }
      if (isMargin) published.current = created.id;
    } catch (failure) {
      leadThere(failure);
      setError((failure as { unknown?: string } | null)?.unknown ?? forumWriteFailure(failure, sharing ? 'Impossibile condividere il passaggio.' : 'Impossibile pubblicare la glossa.'));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const cancelComposer = () => {
    if (unsure.current) unsure.current = { ...unsure.current, dropped: true };
    setComposerOpen(false);
    setTitle('');
    setBody('');
    setPassageLabel(DEFAULT_PASSAGE_LABEL);
    if (draft) {
      onDraftConsumed?.();
    }
  };

  // The composer opened on words chosen in the text: `useDiscussionWiring` asked already, this reads the name.
  useEffect(() => {
    if (appPublishing && composerOpen) void mayWrite();
  }, [appPublishing, composerOpen, mayWrite]);
  const openComposer = () => {
    if (!inApp) setComposerOpen(true);
    else void mayWrite(true).then(yes => { if (yes) setComposerOpen(true); });
  };
  const toggleReply = (threadId: string) => {
    if (replyingTo === threadId || !inApp) setReplyingTo(replyingTo === threadId ? null : threadId);
    else void mayWrite().then(yes => { if (yes) setReplyingTo(threadId); });
  };

  const addReply = async (threadId: string, replyBody: string) => {
    const known = new Set(threads.flatMap(thread => thread.comments.map(comment => comment.id)));
    try {
      if (!(await maySend())) return false;
      const now = { body: replyBody.trim(), known };
      const before = unsureReplies.current.get(threadId);
      let comment: ArticleDiscussionComment | undefined;
      if (before) {
        comment = await findSentReply(threadId, before).catch(() => { throw { unknown: NOT_KNOWN }; });
        unsureReplies.current.delete(threadId);
        if (comment && before.body !== now.body) {
          const earlier = comment;
          setThreads(prev => prev.map(thread => thread.id === threadId ? { ...thread, comments: once(thread.comments, earlier, true) } : thread));
          throw { unknown: EARLIER_WORDS };
        }
      }
      comment ??= await articleDiscussionService.comment(threadId, replyBody).catch(async (failure: unknown) => {
        if (!isOutcomeUnknown(failure)) throw failure;
        unsureReplies.current.set(threadId, now);
        const found = await findSentReply(threadId, now).catch(() => { throw { unknown: NOT_KNOWN }; });
        if (!found) throw { unknown: NOT_THERE };
        unsureReplies.current.delete(threadId);
        return found;
      });
      const added = comment;
      setError(null);
      if (inApp) setJustPublished(threadId);
      setThreads(prev => prev.map(thread => thread.id === threadId ? { ...thread, comments: once(thread.comments, added, true), updatedAt: added.createdAt } : thread));
      setReplyingTo(null);
      return true;
    } catch (failure) {
      leadThere(failure);
      setError((failure as { unknown?: string } | null)?.unknown ?? forumWriteFailure(failure, 'Impossibile pubblicare la risposta.'));
      return false;
    }
  };

  const reportThread = async (threadId: string, reason: ReportReason, details?: string) => {
    try {
      if (!(await mayWrite())) return false;
      await articleDiscussionService.report(threadId, reason, details);
      setNotice('Segnalazione inviata ai moderatori.');
      return true;
    } catch (failure) {
      leadThere(failure);
      // A report sent twice replaces the first: with no clear answer it can be sent again.
      setError(isOutcomeUnknown(failure) ? 'LexCraft non ha risposto: invia di nuovo la segnalazione.' : publishFailure(failure) ?? (getErrorMessage(failure) || 'Impossibile inviare la segnalazione. Riprova.'));
      return false;
    }
  };

  const voteThread = async (thread: ArticleDiscussionThread) => {
    try {
      if (!(await mayWrite())) return;
      const result = await articleDiscussionService.voteThread(thread.id);
      setThreads(prev => prev.map(item => item.id === thread.id ? { ...item, userVoted: result.voted, voteCount: result.voteCount } : item));
    } catch (error) {
      await voteFailed(error);
    }
  };

  // A vote is a toggle: with no answer it is read back, never pressed again by the page (it could take the vote away).
  const voteFailed = async (failure: unknown) => {
    leadThere(failure);
    if (!isOutcomeUnknown(failure)) return setError(voteFailure(failure));
    // Read quietly: the cards stay, and with them a reply being written.
    try {
      const { data } = await articleDiscussionService.list(anchor, sort);
      const read = new Map(data.map(item => [item.id, item]));
      setThreads(prev => prev.map(item => read.get(item.id) ?? item));
      setError('LexCraft non ha risposto: ho riletto i voti, controlla se il tuo c’è.');
    } catch {
      setError('LexCraft non ha risposto: non so se il voto è arrivato.');
    }
  };

  // Admin only, optimistic: flip `passageReleased` at once, put it back if the server refuses.
  // One request per thread at a time (the button is disabled meanwhile), and what stays is the
  // server's answer.
  const setPassageReleased = async (threadId: string, released: boolean) => {
    if (releasing.has(threadId)) return;
    const patch = (value: boolean) =>
      setThreads(prev => prev.map(item => item.id === threadId ? { ...item, passageReleased: value } : item));
    const busy = (on: boolean) =>
      setReleasing(prev => {
        const next = new Set(prev);
        if (on) next.add(threadId);
        else next.delete(threadId);
        return next;
      });
    busy(true);
    patch(released);
    try {
      const answer = await articleDiscussionService.setPassageReleased(threadId, released);
      patch(answer.passageReleased);
    } catch {
      patch(!released);
      setError('Impossibile aggiornare la visibilità del passo. Riprova.');
    } finally {
      busy(false);
    }
  };

  const voteComment = async (threadId: string, commentId: string) => {
    try {
      if (!(await mayWrite())) return;
      const result = await articleDiscussionService.voteComment(commentId);
      setThreads(prev => prev.map(thread => thread.id === threadId ? {
        ...thread,
        comments: thread.comments.map(comment => comment.id === commentId ? { ...comment, userVoted: result.voted, voteCount: result.voteCount } : comment),
      } : thread));
    } catch (error) {
      await voteFailed(error);
    }
  };

  // The links in the glosses' words (citex, surface `community`): the texts of those opened, asked for in one request.
  const citations = useCommunityCitations(panelRef, !isOpen ? [] : threads.flatMap(thread => (
    expanded.has(thread.id) ? [thread.body, ...thread.comments.map(comment => comment.body)] : [])));

  if (!isOpen) return null;

  const truncateQuote = (q: string, maxLen = 120) => {
    if (q.length <= maxLen) return q;
    return q.slice(0, maxLen) + '…';
  };

  // In the app the practices are one window away: said wherever words are written for the community, always (G-850).
  const clientWarning = inApp ? (
    <p className="text-xs text-slate-600 dark:text-slate-300">Non scrivere nomi o fatti che facciano riconoscere un cliente.</p>
  ) : null;

  // The composer, the notices and a discussion's card: the side view's and the margin's.
  const composer = (
        <form onSubmit={createThread} ref={composerRef} className="mb-4 rounded-lg border border-primary-200 dark:border-primary-900/50 bg-primary-50/50 dark:bg-primary-950/20 p-4 space-y-3">
          {draft && (
            <div className="rounded-lg border border-primary-300 dark:border-primary-800 bg-white/70 dark:bg-slate-900/70 p-2.5">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                {sharing ? 'Condividi il passaggio' : 'Glossa sul passo'}
              </h4>
              {/* The words in the app's type, on a rule, not the text's italic; marked in the text too while this is open. */}
              {/* In the app the passage is whole, scrolling: only what is seen here leaves the computer (G-850). */}
              <p
                tabIndex={inApp ? 0 : undefined}
                className={cn('mt-1 border-l-2 border-primary-300 pl-2 text-[13px] text-slate-700 dark:border-primary-700 dark:text-slate-300', inApp ? 'max-h-48 overflow-y-auto' : 'line-clamp-4')}
              >
                «{draft.passage.quote}»
              </p>
            </div>
          )}
          {inApp && writer?.name && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Pubblichi come <strong className="font-semibold">{writer.name}</strong>.
              {draft && ' Con il passaggio partono gli estremi del testo e qualche parola prima e dopo, per ritrovarlo.'}
            </p>
          )}
          {clientWarning}
          {inApp && writer?.glossa && <p role="alert" className="text-xs text-amber-800 dark:text-amber-300">{writer.glossa.detail}</p>}
          {sharing ? (
            <>
              {/* What the passage is to the reader who shares it (T212, D2): one of the server's three. */}
              <div role="group" aria-label="Che cos’è questo passaggio" className={FILTER_CHIP_ROW}>
                {PASSAGE_LABELS.map(key => (
                  <FilterChip key={key} pressed={passageLabel === key} onClick={() => setPassageLabel(key)}>
                    {PASSAGE_LABEL_NAME[key]}
                  </FilterChip>
                ))}
              </div>
              <Input
                value={body}
                disabled={busy}
                onChange={event => setBody(event.target.value)}
                minLength={3}
                maxLength={SHARE_LINE_MAX}
                placeholder="Perché ti è stato utile (facoltativo)"
                aria-label="Una riga di commento (facoltativa)"
                className="px-3"
              />
            </>
          ) : (
            <>
              <Input
                value={title}
                disabled={busy}
                onChange={event => setTitle(event.target.value)}
                required={!draft}
                minLength={draft ? undefined : 3}
                maxLength={200}
                placeholder={draft ? "Titolo (facoltativo)" : "Titolo della glossa"}
                aria-label={draft ? "Titolo (facoltativo)" : "Titolo della glossa"}
                className="px-3"
              />
              {/* The note's field (`Textarea`): the same radius, border and type as the field beside it in «Note». */}
              <Textarea
                value={body}
                disabled={busy}
                onChange={event => setBody(event.target.value)}
                required
                minLength={3}
                maxLength={10000}
                placeholder="Condividi una domanda o un'osservazione…"
                aria-label="Testo della glossa"
                rows={4}
              />
            </>
          )}
          {/* Optional: the Forum's Community filters by it (the server keeps it only when sent). */}
          <Select
            aria-label="Materia (facoltativa)"
            value={materia}
            disabled={busy}
            onChange={event => setMateria(event.target.value as Materia | '')}
          >
            <option value="">Materia (facoltativa)</option>
            {(Object.keys(MATERIA_LABEL) as Materia[]).map(key => <option key={key} value={key}>{MATERIA_LABEL[key]}</option>)}
          </Select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="quiet" onClick={cancelComposer} disabled={busy}>
              Annulla
            </Button>
            <Button type="submit" icon={<Send size={13} aria-hidden />} disabled={inApp && Boolean(writer?.glossa)} loading={busy}>
              {sharing ? 'Condividi' : 'Pubblica'}
            </Button>
          </div>
        </form>
  );

  const statuses = onlineOnly ? (
    <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
      <p role="status">{ONLINE_SECTION_NOTE}</p>
      {/* G-659: signed in online but not for the glosse: a link signs in again, and they are read here. */}
      <GlosseReconnect onReconnected={reconnected} />
    </div>
  ) : (
    <>
      {error && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">{error}</div>}
      {passageThreadsLoading && (
        <p role="status" className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Aggiornamento glosse sui passaggi…
        </p>
      )}
      {passageLoadError && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
          <span>Impossibile caricare le glosse sui passaggi. I segni potrebbero non mostrarle.</span>
          {onRetryPassageLoad && (
            <Button type="button" variant="link" onClick={onRetryPassageLoad} className="font-semibold text-amber-900 decoration-amber-400 dark:text-amber-200">
              Riprova
            </Button>
          )}
        </div>
      )}
      {passageLoadError && threads.length === 0 && !isLoading && (
        <p className="mb-3 rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-slate-700">
          Le glosse non sono disponibili al momento, quindi l’elenco potrebbe essere incompleto.
        </p>
      )}
      {justPublished && (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
          <span>Pubblicata. Per modificarla o eliminarla:</span>
          <Button type="button" variant="link" onClick={() => { openOnWeb(`/forum/community/${encodeURIComponent(justPublished)}`).catch(() => setError('Non riesco ad aprire il browser: riprova tra poco.')); }}>Apri sul sito</Button>
        </div>
      )}
      {notice && <div role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">{notice}</div>}
    </>
  );

  const renderThread = (thread: ArticleDiscussionThread) => {
            const isExpanded = expanded.has(thread.id);
            const passage = thread.passage;
            const isPassage = passage !== null;
            const passageState = isPassage ? passageStates?.[thread.id] : undefined;
            const isDetached = passageState === 'detached';
            const isLocated = passageState === 'exact' || passageState === 'moved';
            const isTextDifferent =
              Boolean(thread.textHash) &&
              Boolean(textHash) &&
              thread.textHash !== textHash;

            // The rule lives here, not in the API: the server still returns the stored
            // quotation to everyone (spec §8.7's stated limit), and this panel withholds it
            // from readers who are neither the author nor an admin, unless an admin released it.
            // The caller decides whether it applies (a decision does, an article does not).
            // Fails closed: until the passage is known to land in the text (loading, reloading,
            // a failed load, a thread missing from the list) it is withheld like a detached one.
            const isPrivileged = thread.isOwner || isAdmin;
            const quoteWithheld = withholdDetachedPassage && isPassage && !isLocated && !isPrivileged && !thread.passageReleased;
            // Unknown = not located and not detached (loading, failed, not in the list, no text).
            const isUnknown = isPassage && !isLocated && !isDetached;
            const canRelease = withholdDetachedPassage && isPassage && !isLocated && isAdmin && !inApp;
            const shownQuote = passage && !quoteWithheld ? truncateQuote(passage.quote) : null;

            const headingText =
              passage && !thread.title.trim()
                ? (shownQuote !== null
                  ? `«${shownQuote}»`
                  : isDetached ? 'Glossa su un passo non più nel testo' : 'Glossa su un passo')
                : thread.title;

            return (
              <article
                key={thread.id}
                id={`article-thread-${thread.id}`}
                data-lit={isMargin && litThreadId === thread.id ? '' : undefined}
                className={cn(
                  'rounded-lg border border-slate-200 dark:border-slate-800 bg-card dark:bg-slate-900',
                  isMargin ? 'p-3' : 'p-4',
                  // Its passage lit in the text: the same tint as the words' underline.
                  isMargin && litThreadId === thread.id && 'border-[hsl(var(--primary)/0.55)] dark:border-[hsl(var(--primary)/0.55)]',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* bare-button: the gloss's heading, a whole row that opens it (its title, passage and author). */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(thread)}
                    className="flex min-w-0 flex-1 items-start gap-2 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      {thread.passageLabel && <PassageLabelPill label={thread.passageLabel} className="mb-1" />}
                      <h4 className={cn('font-semibold text-slate-900 dark:text-slate-50', isMargin && 'text-sm')}>
                        {headingText}
                      </h4>
                      {passage && thread.title.trim() && shownQuote !== null && (
                        <span className="mt-0.5 block text-xs italic text-slate-600 dark:text-slate-300">
                          Sul passo «{shownQuote}»
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-slate-400">
                        {thread.user.username} · {new Date(thread.createdAt).toLocaleDateString('it-IT')} · {replyCount(thread)}
                      </span>
                    </span>
                    {isExpanded ? <ChevronUp size={16} className="mt-1 shrink-0 text-slate-400" /> : <ChevronDown size={16} className="mt-1 shrink-0 text-slate-400" />}
                  </button>
                  <VoteButton voted={thread.userVoted} count={thread.voteCount} label="Vota glossa" own={thread.isOwner || readOnly} onVote={() => void voteThread(thread)} />
                </div>

                {(isDetached || (withholdDetachedPassage && isUnknown)) && (
                  <div
                    role="note"
                    className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
                  >
                    {quoteWithheld ? (
                      <p className="font-medium">
                        {isDetached
                          ? detachedPassageNotice
                          : passageTextAvailable
                            ? 'Il passo citato è in verifica: le parole compaiono quando il testo è stato controllato.'
                            : textUnavailableNotice}
                      </p>
                    ) : (
                      <>
                        <p className="font-medium">
                          {isUnknown && !thread.passageReleased
                            ? 'Gli altri lettori non vedono questo passo finché non è ritrovato nel testo.'
                            : detachedPassageNotice}
                        </p>
                        <p className="mt-1 italic">
                          «{thread.passage?.quote}»
                        </p>
                        {withholdDetachedPassage && (
                          <p className="mt-1">
                            {thread.passageReleased
                              ? 'Le parole sono visibili a tutti.'
                              : 'Le parole sono visibili solo all’autore e agli amministratori.'}
                          </p>
                        )}
                      </>
                    )}
                    {canRelease && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        onClick={() => void setPassageReleased(thread.id, !thread.passageReleased)}
                        loading={releasing.has(thread.id)}
                        className="mt-2 border-amber-300 bg-transparent px-3 font-semibold text-amber-900 hover:border-amber-400 hover:bg-amber-100 hover:text-amber-950 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-900/30"
                      >
                        {thread.passageReleased ? 'Nascondi di nuovo' : 'Mostra a tutti'}
                      </Button>
                    )}
                  </div>
                )}

                {isTextDifferent && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    {textChangedNotice}
                  </div>
                )}

                {isExpanded && (
                  <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <CitedText text={thread.body} answer={citations.answerOf(thread.body)} className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300" />
                    <div className="mt-4 space-y-2 pl-3 border-l-2 border-slate-100 dark:border-slate-800">
                      {thread.comments.map(comment => (
                        <div key={comment.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                          <div className="flex justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{comment.user.username}</span>
                            <VoteButton voted={comment.userVoted} count={comment.voteCount} label={`Vota la risposta di ${comment.user.username}`} own={comment.isOwner || readOnly} onVote={() => void voteComment(thread.id, comment.id)} />
                          </div>
                          <CitedText text={comment.body} answer={citations.answerOf(comment.body)} className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300" />
                        </div>
                      ))}
                    </div>
                    <div className={"mt-3 flex flex-wrap items-center gap-4 gap-y-2 md:gap-2"}>
                      {!readOnly && (
                        <Button type="button" variant="link" onClick={() => toggleReply(thread.id)}>
                          Rispondi
                        </Button>
                      )}
                      {/* The same discussion in the Forum's Community, where it is read and answered at length. */}
                      {inRouter && (
                        <Link to={`/forum/community/${encodeURIComponent(thread.id)}`} className={cn(buttonClassName('link'), 'gap-1')}>
                          <MessagesSquare size={12} aria-hidden />
                          Apri nella Community
                        </Link>
                      )}
                      {/* Never on one's own gloss (LC114): the server knows the author (`isOwner`). */}
                      {!readOnly && !thread.isOwner && <ReportButton label="Segnala la glossa" onReport={(reason, details) => reportThread(thread.id, reason, details)} />}
                      {isLocated && onGoToPassage && (
                        <Button type="button" variant="link" onClick={() => onGoToPassage(thread.id)} icon={<LocateFixed size={12} aria-hidden />} className="ml-auto gap-1">
                          Vai al passo
                        </Button>
                      )}
                    </div>
                    {!readOnly && replyingTo === thread.id && (
                      <>
                        {inApp && writer?.name && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">Pubblichi come <strong className="font-semibold">{writer.name}</strong>.</p>}
                        {clientWarning && <div className="mt-1">{clientWarning}</div>}
                        {inApp && writer?.reply && <p role="alert" className="mt-1 text-xs text-amber-800 dark:text-amber-300">{writer.reply.detail}</p>}
                        <ReplyForm onSend={replyBody => addReply(thread.id, replyBody)} />
                      </>
                    )}
                  </div>
                )}
              </article>
            );
  };

  if (isMargin) {
    // In the desktop app the glosse are read, not discussed (nota 12-12 §4): the three most voted, and how many more
    // the community's page holds on the web.
    const topOnly = inApp;
    // A gloss the text asks for (`focusThreadId`) is listed too, past the three.
    const top = visibleThreads.slice(0, APP_TOP_GLOSSES);
    // And so are the ones just published here.
    const listed = !topOnly ? visibleThreads : [...top, ...threads.filter(thread => !top.includes(thread) && (thread.id === focusThreadId || publishedIds.has(thread.id)))];
    const more = topOnly ? Math.max(0, (total ?? threads.length) - listed.length) : 0;
    const whole = listed.filter(thread => thread.passage === null);
    const onPassages = listed.filter(thread => thread.passage !== null);
    // Every row is one step of the opening (the host staggers `[data-gloss-row]`).
    const row = (thread: ArticleDiscussionThread) => <div key={thread.id} data-gloss-row="">{renderThread(thread)}</div>;
    return (
      // In the page's flow, beside or under the text (LC74): no portal, no veil, nothing over the page.
      <section
        ref={panelRef}
        tabIndex={-1}
        aria-labelledby={marginHeadingId}
        data-gloss-margin=""
        data-in-tab={inTab ? '' : undefined}
        className="space-y-3 outline-none"
        onFocus={event => { focusedCard.current = (event.target as HTMLElement).closest('article[id^="article-thread-"]')?.id ?? null; }}
        onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusedCard.current = null; }}
        onKeyDown={event => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          // Esc in two steps: the composer first (what is written stays), then the margin.
          if (composerOpen && composerRef.current?.contains(event.target as Node)) {
            setComposerOpen(false);
            requestAnimationFrame(() => writeLineRef.current?.focus({ preventScroll: true }));
            return;
          }
          // In a tab there is nothing to close: Esc is left to the page.
          if (!inTab) onClose();
        }}
      >
        {inTab ? (
          <h3 id={marginHeadingId} className="sr-only">Glosse</h3>
        ) : (
          <div data-gloss-row="" className="flex items-center justify-between gap-2">
            <h3 id={marginHeadingId} className="font-serif text-lg leading-tight text-slate-900 dark:text-slate-50">Glosse</h3>
            <IconButton size="sm" onClick={onClose} aria-label="Chiudi glosse" icon={<X aria-hidden />} className="-mr-2" />
          </div>
        )}
          {/* The order, small and in the page (L-73: no menu over it): three words, the chosen one pressed. Not in the
              app, where the three most voted are shown. */}
          {!topOnly && <div data-gloss-row="" role="group" aria-label="Ordine delle glosse" className="-ml-1.5 -mt-2 flex flex-wrap items-center">
            {([['popular', 'Più votate'], ['recent', 'Recenti'], ['active', 'Attive']] as const).map(([value, name]) => (
              <Button
                key={value}
                type="button"
                variant="quiet"
                aria-pressed={sort === value}
                onClick={() => setSort(value)}
                // The weight stays: a bolder pressed word is wider, and the words beside it moved at the click.
                className="px-1.5 text-slate-500 aria-pressed:text-slate-900 aria-pressed:underline aria-pressed:decoration-1 aria-pressed:underline-offset-4 dark:text-slate-400 dark:aria-pressed:text-white"
              >
                {name}
              </Button>
            ))}
            {hasShared && (
              <Button
                type="button"
                variant="quiet"
                aria-pressed={onlyShared}
                onClick={() => setOnlyShared(value => !value)}
                className="px-1.5 text-slate-500 aria-pressed:text-slate-900 aria-pressed:underline aria-pressed:decoration-1 aria-pressed:underline-offset-4 dark:text-slate-400 dark:aria-pressed:text-white"
              >
                Passaggi condivisi
              </Button>
            )}
          </div>}
        {/* L-8: the glosses are public; a private remark is a note. */}
        <p data-gloss-row="" className="text-xs text-slate-500 dark:text-slate-400">
          Le glosse sono pubbliche nel Forum: per un appunto privato usa una nota.
        </p>
        {!readOnly && (
          <div data-gloss-row="" hidden={onlineOnly}>
            {composerOpen ? composer : (
              // Closed until asked for (Luca, 17-11: less in the way), drawn as the note's field in «Note» (two lines of
              // `Textarea`, collaudo F19), which it opens into.
              // bare-button: the composer's closed line, drawn as the field it opens into.
              <button
                ref={writeLineRef}
                type="button"
                onClick={openComposer}
                className={cn(FIELD_CONTROL, FIELD_TEXT, 'flex min-h-[4.25rem] items-start gap-2 px-4 py-2.5 text-left font-normal leading-relaxed text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200')}
              >
                <PenLine size={14} aria-hidden /> Scrivi una glossa…
              </button>
            )}
          </div>
        )}
        {statuses}
        {isLoading ? (
          <p data-gloss-row="" className="text-sm text-slate-400">Caricamento glosse…</p>
        ) : threads.length === 0 ? (
          onlineOnly || passageLoadError || passageThreadsLoading ? null : (
            <p data-gloss-row="" className="text-sm text-slate-500 dark:text-slate-400">{emptyNotice}</p>
          )
        ) : (
          <>
            {whole.map(row)}
            {onPassages.length > 0 && (
              <h4 data-gloss-row="" className="pt-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sui passaggi</h4>
            )}
            {align && !topOnly ? (
              <AlignedGlosses threads={onPassages} {...align} litId={litThreadId} render={renderThread} />
            ) : onPassages.map(row)}
            {more > 0 && !webPath && (
              <p data-gloss-row="" className="text-sm text-slate-600 dark:text-slate-400">
                {more === 1 ? 'Un’altra glossa' : `Altre ${more} glosse`} nella discussione completa, sul web di LexCraft.
              </p>
            )}
          </>
        )}
        {/* G-804: in the app, the whole discussion opens in the browser, where one replies, votes and reports. */}
        {topOnly && webPath && !isLoading && !onlineOnly && (
          <div data-gloss-row="">
            <OnlineSectionNote
              text={more > 0 ? `${more === 1 ? 'Un’altra glossa' : `Altre ${more} glosse`} nella discussione completa, sul web di LexCraft.` : appPublishing ? 'La discussione completa è sul web di LexCraft.' : ONLINE_SECTION_NOTES.communityWrite}
              webPath={webPath}
              actionLabel="Vedi tutta la discussione"
            />
          </div>
        )}
        {citations.popup}
      </section>
    );
  }

  return createPortal(
    // A side view, not a box over the text (Luca, 15-11: «sarebbe meglio averlo in visualizzazione laterale»): the
    // window's right edge, its whole height, in from the right; the text stays where it is, in sight.
    // In from the right in CSS, on the motion tokens (`--dur-pop`, `--ease-out`): the keyframes end on the panel's own
    // style, so nothing is left to write at the end. Framer's entrance gave the opacity back to 0 for a frame once it
    // finished (Papiniano, #660).
    <section
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-discussions-title"
      className={cn(
        'fixed inset-y-0 right-0 flex w-full flex-col overflow-hidden border-l border-slate-200 bg-card shadow-lg outline-none sm:w-[24rem] dark:border-slate-800',
        'animate-in fade-in slide-in-from-right-6 duration-(--dur-pop) ease-(--ease-out)',
        Z_INDEX.structure,
      )}
    >
      <div className="flex-1 overflow-y-auto p-5 sm:p-6">
      {/* The title and its close on one line; the order and «Nuova glossa» under them. */}
      <div className="mb-4 grid gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 id="article-discussions-title" className="inline font-serif text-xl leading-tight text-slate-900 dark:text-slate-50">{heading}</h3>
            {label && <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{label}</span>}
          </div>
          <IconButton onClick={onClose} aria-label="Chiudi glosse" icon={<X aria-hidden />} className="-mr-2 -mt-1" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="w-36">
            <Select aria-label="Ordine delle glosse" value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
              <option value="recent">Recenti</option>
              <option value="active">Attive</option>
              <option value="popular">Più votate</option>
            </Select>
          </div>
          {hasShared && (
            <FilterChip pressed={onlyShared} onClick={() => setOnlyShared(value => !value)}>Passaggi condivisi</FilterChip>
          )}
          {!onlineOnly && !readOnly && (
            <Button type="button" onClick={() => { if (composerOpen) setComposerOpen(false); else openComposer(); }} icon={<Plus size={14} aria-hidden />}>
              Nuova glossa
            </Button>
          )}
        </div>
      </div>

      {composerOpen && !readOnly && composer}

      {statuses}
      {isLoading ? <p className="text-sm text-slate-400">Caricamento glosse…</p> : threads.length === 0 && (onlineOnly || passageLoadError || passageThreadsLoading) ? null : threads.length === 0 ? <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center text-sm text-slate-500">{readOnly ? 'Nessuna glossa ancora.' : 'Nessuna glossa ancora. Puoi essere il primo a porre una domanda.'}</p> : (
        <div className="space-y-3">
          {visibleThreads.map(renderThread)}
        </div>
      )}
      </div>
      {citations.popup}
    </section>,
    document.body,
  );
}
