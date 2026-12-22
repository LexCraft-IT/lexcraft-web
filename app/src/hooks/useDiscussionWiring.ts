import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useArticlePassageThreads } from './useArticlePassageThreads';
import { desktopAppAnswer, useDesktopAppAnswer } from './useInDesktopApp';
import { ensurePublishing } from '../services/communityPublish';
import { buildPassage, textFingerprint } from '../utils/threadPassages';
import { revealAnnotation } from '../utils/revealAnnotation';
import type { LocatedThread } from '../utils/articleAnnotations';
import type { DiscussionDraft } from '../types';

export interface DiscussionWiringOptions {
  /** What the discussions hang on: an article's key and id, or a decision's key and ''. */
  anchor: { normaKey: string; articleId: string };
  /** The text whose SHA-256 is recorded on a new discussion (`textFingerprint` normalises it). */
  text: string;
  /** The plain text (the projection, for a decision) the passages are located against. */
  plain: string;
  /** False: no passage request and no sign (no text yet, a past text, nobody logged in...). */
  enabled: boolean;
  /** The reading surface's root, where «Vai al passo» scrolls. */
  contentRef: RefObject<HTMLElement | null>;
  /** The selection cannot become a passage. */
  onInvalidSelection: () => void;
}

/**
 * The discussion wiring a reading surface shares with every other: passage threads (load and
 * reload), the ones that still land in the text, the panel's open state, the focused thread, the
 * «Discuti» draft and the text fingerprint. The article and the decision both use it; the host
 * keeps what is its own (the anchor's label and version, the heading, the read-only gate).
 */
export function useDiscussionWiring({ anchor, text, plain, enabled, contentRef, onInvalidSelection }: DiscussionWiringOptions) {
  const [open, setOpen] = useState(false);
  const [focusedThreadId, setFocusedThreadId] = useState<string | null>(null);
  const [panelFocus, setPanelFocus] = useState<string | null>(null);
  const [draft, setDraft] = useState<DiscussionDraft | null>(null);
  const [textHash, setTextHash] = useState<string | null>(null);

  // In the desktop app the glosse are asked for only once the lawyer opens the panel (G-679, D4): asking at every article
  // shown would tell the online server, with the account, each article read. Once opened for a subject, its signs stay.
  // Nothing is asked before the page knows whether it runs in the app. On the web, as before: at every article shown.
  const inApp = useDesktopAppAnswer();
  const subject = JSON.stringify([anchor.normaKey, anchor.articleId]);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  // The text on screen when an answer comes: the words chosen on another do not open a composer on this one.
  const subjectNow = useRef(subject);
  useEffect(() => { subjectNow.current = subject; }, [subject]);
  // Derived during render (React's pattern for state that follows a prop), not in an effect.
  if (open && openedFor !== subject) setOpenedFor(subject);
  const passagesWanted = inApp === false || (inApp === true && openedFor === subject);

  const {
    threads, isLoading: loading, error, reload, locations,
  } = useArticlePassageThreads(anchor, { enabled: enabled && passagesWanted, plainText: plain });

  const locatedThreads = useMemo<LocatedThread[]>(
    () => threads.flatMap((t) => {
      const at = locations.get(t.id);
      return at && at.state !== 'detached' ? [{ thread: t, start: at.start, end: at.end }] : [];
    }),
    [threads, locations],
  );
  const passageStates = useMemo(
    () => Object.fromEntries(Array.from(locations.entries()).map(([id, loc]) => [id, loc.state])),
    [locations],
  );

  useEffect(() => {
    let cancelled = false;
    textFingerprint(text)
      .then((hash) => { if (!cancelled) setTextHash(hash); })
      .catch((err) => console.warn('[useDiscussionWiring] text fingerprint failed', err));
    return () => { cancelled = true; };
  }, [text]);

  const startDraft = (selected: string, startOffset: number, share: boolean) => {
    const passage = buildPassage(plain, startOffset, selected);
    if (!passage) {
      onInvalidSelection();
      return;
    }
    const begin = () => {
      setDraft(share ? { passage, share: true } : { passage });
      setOpen(true);
    };
    if (inApp === false) return begin();
    // In the desktop app (G-850): first whether it may publish. The panel, whose opening asks LexCraft for this text's
    // glosse, opens only then, on the words chosen here; without the permission nothing is sent.
    // Not known yet where the page runs: asked once more, and only the web's answer opens it without the permission.
    void (inApp === undefined ? desktopAppAnswer() : Promise.resolve(true))
      .then(async (app) => app === false || (await ensurePublishing({ fresh: true })) !== null)
      .then((may) => { if (may && subjectNow.current === subject) begin(); });
  };
  /** «Discuti con i colleghi»: the composer of a glossa on the words. */
  const popupDiscuss = (selected: string, startOffset: number) => startDraft(selected, startOffset, false);
  /** «Condividi il passaggio» (a decision, T212): the short composer, a label and a line if wanted. */
  const popupShare = (selected: string, startOffset: number) => startDraft(selected, startOffset, true);

  /** A sign's popover opens a discussion: the panel shows it expanded and its words light up. */
  const openThread = (id: string) => {
    setPanelFocus(id);
    setFocusedThreadId(id);
    setOpen(true);
  };

  const onDraftConsumed = useCallback(() => setDraft(null), []);
  const onClose = useCallback(() => {
    setOpen(false);
    setFocusedThreadId(null);
    setPanelFocus(null);
    setDraft(null);
  }, []);
  const onGoToPassage = useCallback((id: string) => {
    setFocusedThreadId(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const root = contentRef.current;
        if (root) revealAnnotation(root, { kind: 'thread', id });
      }),
    );
  }, [contentRef]);

  return {
    open,
    toggle: () => setOpen((v) => !v),
    focusedThreadId,
    locatedThreads,
    loading,
    error,
    reload,
    textHash,
    popupDiscuss,
    popupShare,
    openThread,
    /** Spread into `ArticleDiscussionPanel`, beside the host's anchor, label and heading. */
    panelProps: {
      isOpen: open,
      textHash,
      passageLoadError: error,
      passageThreadsLoading: loading,
      onRetryPassageLoad: reload,
      passageStates,
      focusThreadId: panelFocus,
      onFocusThread: setFocusedThreadId,
      draft,
      onDraftConsumed,
      onThreadCreated: reload,
      onGoToPassage,
      onClose,
    },
  };
}
