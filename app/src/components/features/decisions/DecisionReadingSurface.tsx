import { useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store/useAppStore';
import { useReadingSearch } from '../practice/readingHost';
import { useCitationPreview } from '../../../hooks/useCitationPreview';
import { useCitationLinks } from '../../../hooks/useCitationLinks';
import { useWholeWordSelection } from '../../../hooks/useWholeWordSelection';
import { useDecisionLinks } from '../../../hooks/useDecisionLinks';
import { useMoreBelow } from '../../../hooks/useMoreBelow';
import { CitationPreviewPopup } from '../../ui/CitationPreviewPopup';
import { DecisionPreviewDialog } from './DecisionPreviewDialog';
import { Toast, type ToastProps } from '../../ui/Toast';
import { ArticleBody } from '../search/ArticleBody';
import { closeFindWindow, openFindWindow } from '../../../utils/findWindowControl';
import { useFindWindowScopedTo } from '../../../hooks/useFindWindowScopedTo';
import { NotesPeekPanel } from '../search/NotesPeekPanel';
import { HighlightsActionsPicker } from '../search/HighlightsActionsPicker';
import { BlockAnnotationsSheet } from '../search/BlockAnnotationsSheet';
import { ArticleDiscussionPanel } from '../search/ArticleDiscussionPanel';
import { PassageThreadsStatus } from '../search/PassageThreadsStatus';
import { DecisionReadingToolbar } from './DecisionReadingToolbar';
import { UnmatchedAnchors } from './UnmatchedAnchors';
import { LostGlossesList, LostProposalsList } from '../search/LostProposalsList';
import { MoveProposalBar } from '../search/MoveProposalBar';
import { AnnotationMargin, type AnnotationMarginHandle } from '../search/AnnotationMargin';
import { useEntryProposals } from '../../../hooks/useEntryProposals';
import { useGlossPassage } from '../../../hooks/useGlossPassage';
import { isGloss } from '../../../utils/aiReview';
import { GLOSS_WORDS } from '../../../constants/glossWords';
import { useComposingMark } from '../../../hooks/useComposingMark';
import { useAnnotationActions } from '../../../hooks/useAnnotationActions';
import { useInlineNoteAnchors } from '../../../hooks/useInlineNoteAnchors';
import { useNoteOpener, useSignTarget } from '../../../hooks/useSignTarget';
import { useArticleTextInteractions } from '../../../hooks/useArticleTextInteractions';
import { useRegisterFindRoot } from '../../../hooks/useRegisterFindRoot';
import { blockStarts, describeBlock, groupAnnotationsByBlock, isProposal as isProposalMark } from '../../../utils/articleAnnotations';
import { useDiscussionWiring } from '../../../hooks/useDiscussionWiring';
import { takeGlossa } from '../../../utils/pendingGlossa';
import { CardFormDialog } from '../studia/CardFormDialog';
import { isStudiaEnabled } from '../../../features/studia/featureFlag';
import { useFeaturePresence } from '../../../hooks/useSurface';
import type { DecisionAttributes, DecisionIdentity, DecisionText } from '../../../types/decisions';
import { useDecisionCitationSpans } from '../../../hooks/useDecisionCitationSpans';
import { decisionCitationMarks, type DecisionBlockKey } from '../../../utils/decisionCitationSpans';
import { wrapCitationsInHtml, type ParsedCitationData } from '../../../utils/citationMatcher';
import { wrapDecisionCitationsInHtml } from '../../../utils/decisionCitationMatcher';
import { cardCitation, decisionKey, decisionPath, formatDecisionCitation, formatDecisionShort } from '../../../utils/decisionLinks';
import { decisionProjection, decisionStructure, layoutDecision, renderDecisionHtml, unmatchedAnchors } from '../../../utils/decisionRender';
import { downloadTxt, highlightsTxt, notesTxt, slugify } from '../../../utils/annotationExport';
import { selectionAsRead } from '../../../utils/decisionText';
import type { ReadingBackEntry } from '../../../utils/readingBackStack';
import { keyPassages } from '../../../utils/decisionKeyPassages';
import { KeyPassagePopover } from './KeyPassagePopover';
import { KeyPassagesMenu } from './KeyPassagesMenu';
import { revealAnnotation } from '../../../utils/revealAnnotation';
import { KeyPassagesList } from './KeyPassagesList';
import { DecisionCardContext } from './decisionCardContext';
import { MarginVoice } from '../search/MarginVoice';
import { useMarginVoices } from '../search/useMarginVoices';
import { InTab } from '../../../spike/inTab';
import { showNoteCard, useAskedNote } from '../../../hooks/useAskedNote';
import { usePanelClosed } from '../../../spike/variante';
import { useWideEnough } from '../../../hooks/useWideEnough';
import { useMarginShortcut } from '../search/useMarginShortcut';
import { scrollToMiddle } from '../../../utils/scrollParent';
import { parseWireNormaKey } from '../../../utils/storeApiMappers';

// A decision's anchors are stored under its key with no article: the wire key is `<key>::art::`.
const NO_ARTICLE = '';

/** A host that holds norms of its own (the dossier, D7d): the norms the text cites are its to open. */
export interface CitedNorms {
  /** Whether the host holds the norm: the preview's button then says «Apri tra le norme», else «Apri nel Corpus». */
  holds: (citation: ParsedCitationData) => boolean;
  /** A click on a cited norm, with the link clicked; the preview's button, with none. */
  open: (citation: ParsedCitationData, link: HTMLElement | null) => void;
  /** The preview's button for a norm the host does not hold; «Apri in Ricerca» when absent (the dossier's «Fonti»). */
  elsewhere?: string;
}

type DecisionFingerprints = Partial<Record<DecisionBlockKey, string>>;

export interface DecisionReadingSurfaceProps {
  identity: DecisionIdentity;
  testo: DecisionText;
  /**
   * The fingerprints of the blocks the core served with the text (`FoundDecision.testo_sha256`): with them citex's links
   * take the place of the parser's, once every block has its answer (T204).
   */
  testoSha256?: DecisionFingerprints;
  attributi: DecisionAttributes;
  /**
   * The host this decision is read in: a practice (its row) or a window. With it, a norm opened from
   * a citation is placed beside that host and the way back names it; without it the norm opens
   * through the ordinary search and nothing is recorded.
   */
  hostTabId?: string;
  /**
   * The place inside the host the way back returns to; the host itself when absent. A decision read
   * in a row of a practice's table names its entry, so going back reveals that row.
   */
  hostBlockId?: string;
  /**
   * The id the find window knows this decision's reading place by, when it is not `hostTabId`: a
   * light window reads under its own id (its way back) and is found under its practice's (spec
   * §6.6). Only the find window's registration, pressed state and opener read it.
   */
  findHostId?: string;
  /**
   * A norm or a decision the text cites was sent to the workspace (a search, a decision's window): a host off the
   * search page (the dossier) goes there, where it is drawn. Without it nothing moves, as in the workspace, which is
   * that page.
   */
  onLeave?: () => void;
  /**
   * The cited norms go to the host instead of a search (the dossier, D7d): it opens one it holds where it is, and
   * offers the rest. The text and its links are the same either way (gotcha 23).
   */
  citedNorms?: CitedNorms;
  /**
   * The dossier entry it is read in (D7b): what an application proposed on that entry is drawn and acted on here, and
   * only here; never in the decision's downloads.
   */
  dossierItemId?: string;
}

/**
 * A decision's text on the reading surface: the same structured rendering as an article's
 * (`renderDecisionHtml` inside `ArticleBody`), with the norms it cites as links that open beside
 * it. Self-contained: it takes the decision as props and reaches only the store's search and
 * way-back actions, so any host can mount it.
 */
/** From this width the decision's margin stands beside its text (`@container spike-decision (min-width: 61rem)`). */
const DECISION_MARGIN_BESIDE_REM = 61;

export function DecisionReadingSurface({ identity, testo, testoSha256, attributi, hostTabId, hostBlockId, findHostId, onLeave, citedNorms, dossierItemId }: DecisionReadingSurfaceProps) {
  const {
    triggerSearch, annotations, highlights, removeAnnotation, updateAnnotation,
    removeHighlight, loadAnnotationsForArticle, loadHighlightsForArticle, showKeyPassages, updateSettings, highlightColor, addHighlight,
  } = useAppStore(useShallow((s) => ({
    showKeyPassages: s.settings.showKeyPassages,
    highlightColor: s.settings.highlightColor,
    updateSettings: s.updateSettings,
    triggerSearch: s.triggerSearch,
    annotations: s.annotations,
    highlights: s.highlights,
    removeAnnotation: s.removeAnnotation,
    updateAnnotation: s.updateAnnotation,
    removeHighlight: s.removeHighlight,
    addHighlight: s.addHighlight,
    loadAnnotationsForArticle: s.loadAnnotationsForArticle,
    loadHighlightsForArticle: s.loadHighlightsForArticle,
  })));
  const contentRef = useRef<HTMLDivElement>(null);
  const preview = useCitationPreview();
  const { showPreview, hidePreview } = preview;

  const key = decisionKey(identity);
  const sezione = attributi.sezione;
  const label = formatDecisionShort({ ...identity, sezione });

  // The reader's marks are fetched once per decision, as an article's are.
  useEffect(() => {
    loadHighlightsForArticle(key, NO_ARTICLE);
    loadAnnotationsForArticle(key, NO_ARTICLE);
  }, [key, loadHighlightsForArticle, loadAnnotationsForArticle]);

  const decisionNotes = useMemo(
    () => annotations.filter((a) => a.normaKey === key && a.articleId === NO_ARTICLE),
    [annotations, key],
  );
  const decisionHighlights = useMemo(
    () => highlights.filter((h) => h.normaKey === key && h.articleId === NO_ARTICLE),
    [highlights, key],
  );

  // What an application proposed on the dossier entry (D7b): drawn with the reader's marks, never in their downloads.
  // Its glosses (D8) are counted on the signs and shown beside the text, never drawn in it.
  const {
    highlights: proposalHighlights, glosses, glossAnchors, actions: proposalActions, moving, saveMove, cancelMove,
  } = useEntryProposals(dossierItemId, key, NO_ARTICLE);
  const shownHighlights = useMemo(
    () => (proposalHighlights.length ? [...decisionHighlights, ...proposalHighlights] : decisionHighlights),
    [decisionHighlights, proposalHighlights],
  );

  const plain = useMemo(() => decisionProjection(testo), [testo]);
  const structure = useMemo(() => decisionStructure(testo), [testo]);
  // The parts the text shows (Epigrafe, Motivazione, Dispositivo): the bar's jumps (R6).
  const parts = useMemo(() => layoutDecision(testo).filter((b) => b.paragraphs.length > 0).map((b) => b.label), [testo]);

  // Discussions: this surface is mounted for a decision whose identity was found, so it always
  // takes them. The anchor is one stable object (the panel reloads when its fields change).
  const discussionAnchor = useMemo(() => ({ normaKey: key, articleId: NO_ARTICLE, articleLabel: label }), [key, label]);
  const discussion = useDiscussionWiring({
    anchor: discussionAnchor,
    // The projection has no newline, so its fingerprint is the SHA-256 of the projection itself.
    text: plain,
    plain,
    enabled: plain !== '',
    contentRef,
    onInvalidSelection: () => setToast({ message: 'Non è possibile aprire una glossa su questa selezione', type: 'error' }),
  });
  const { locatedThreads, textHash, focusedThreadId } = discussion;

  // A bare «art. 5» with no act named stays text: a decision has no act of its own to default to.
  // The decisions it cites are linked after the norms; inside a Cassazione decision a section written
  // without its court reads as the Cassazione's, inside a Corte costituzionale decision «sentenza n. … del …»
  // as the Court's own, and the decision's own name links nowhere.
  const selfPath = decisionPath(identity);
  const within = identity.corte === 'cassazione' || identity.corte === 'corte_costituzionale' ? identity.corte : undefined;
  // The key passages (spec 2026-10-13-decision-key-passages-design): computed from the text, always
  // drawn and hidden by a class, so the switch does not redraw the text; never stored.
  const passages = useMemo(() => keyPassages(testo, identity.corte), [testo, identity.corte]);
  // The norms the text cites as citex read them, when every block has its answer (T204); the parser's links stand until
  // then, and whenever it does not (no fingerprints, a block not ready), exactly as before.
  const citationAnswers = useDecisionCitationSpans(testoSha256);
  const citations = useMemo(
    () => decisionCitationMarks(testo, testoSha256, citationAnswers, plain),
    [testo, testoSha256, citationAnswers, plain],
  );
  const droppedSpans = citations?.dropped ?? 0;
  useEffect(() => {
    if (droppedSpans > 0) console.warn('[citations] spans whose text is not at their offsets, dropped:', droppedSpans);
  }, [droppedSpans]);
  const html = useMemo(
    () => {
      const drawn = renderDecisionHtml({
        testo, highlights: shownHighlights, annotations: decisionNotes, signs: true,
        threads: locatedThreads, focusedThreadId, keyPassages: passages, glosses: glossAnchors,
        citations: citations?.marks,
      });
      // With citex's marks every norm link is drawn already (the parser filled what it missed): no second pass.
      return wrapDecisionCitationsInHtml(citations ? drawn : wrapCitationsInHtml(drawn), { within, selfPath });
    },
    [testo, shownHighlights, decisionNotes, locatedThreads, focusedThreadId, within, selfPath, passages, glossAnchors, citations],
  );

  // What each paragraph's sign counts, for the popover it opens (the renderer derives the signs
  // from the same structure through the same module).
  const blockGroups = useMemo(
    () => groupAnnotationsByBlock(plain, structure, shownHighlights, decisionNotes, locatedThreads, glossAnchors),
    [plain, structure, shownHighlights, decisionNotes, locatedThreads, glossAnchors],
  );
  const { openBlock, blockAll, closeBlock, openBlockAt } = useArticleTextInteractions(contentRef, key, { contentKey: html });
  const openGroup = openBlock === null ? undefined : blockGroups[openBlock];
  // A gloss whose words are in no paragraph (the text changed): listed under the text with its actions.
  const lostGlosses = useMemo(() => {
    if (glosses.length === 0) return glosses;
    const shown = new Set(blockGroups.flatMap((g) => g.glosses.map((a) => a.id)));
    return glosses.filter((g) => !shown.has(g.id));
  }, [glosses, blockGroups]);
  const marginRef = useRef<AnnotationMarginHandle>(null);
  const [marginShown, setMarginShown] = useState(false);
  // The sign (A4 §6): the paragraph's first card beside the text, else its sheet.
  const sheetOpen = useSignTarget({ openBlock, blockAll, group: openGroup, marginShown, marginRef, closeBlock, openBlockAt });

  // What no longer lands is listed under the text (a free note has no anchor: the panel holds it).
  // An application's proposal that no longer lands has a list of its own, with its note and its actions (D7b).
  const lost = useMemo(
    () => unmatchedAnchors(testo, decisionHighlights, decisionNotes),
    [testo, decisionHighlights, decisionNotes],
  );
  const lostProposals = useMemo(
    () => unmatchedAnchors(testo, proposalHighlights, []).highlights.filter(isProposalMark),
    [testo, proposalHighlights],
  );

  // «Note» and «Evidenziazioni» open under the toolbar (LC139, L-73), one at a time.
  const [space, setSpace] = useState<'passages' | 'notes' | 'highlights' | null>(null);
  // Spike (scrivania), variant B: the decision's card comes from `DecisionView`; with it, what belongs to the text
  // (the card, the key passages, notes, highlights, glosses) is a panel beside it, behind tabs.
  const card = useContext(DecisionCardContext);
  const panel = card !== null;
  // «A margine» as a column of voices, as the article's (R4, R6): each open or closed, remembered for the session. Closed
  // but the Estremi, as under an article's text: in a window the column stands over the text, which must stay in sight.
  const voices = useMarginVoices(false);
  const toggleVoice = voices.toggle;
  // «A margine» closed and opened again (Guglielmo, 17/12: «si possa nascondere il box … per poter leggere meglio»).
  // Beside the text (a reader of 61rem and more, `scrivania.css`) it is the one switch of every margin, remembered; in a
  // narrower reader the column would stand over the text: there it starts closed, and its button opens it.
  const [reader, setReader] = useState<HTMLDivElement | null>(null);
  // Measured where the stylesheet measures it: the decision's container (`[data-spike-decision]`), else the reader.
  const fullText = useAppStore((s) => s.settings.textWidth === 'full');
  const besideText = useWideEnough(reader?.closest('[data-spike-decision]') ?? reader, DECISION_MARGIN_BESIDE_REM);
  const [marginClosed, setMarginClosed] = usePanelClosed();
  const [narrowOpen, setNarrowOpen] = useState(false);
  const columnShown = besideText ? !marginClosed : narrowOpen;
  const toggleColumn = () => {
    // Closed with the focus inside it (a note being written, which stays): the focus goes to the switch, never the page.
    const inside = columnShown && !!reader?.querySelector('aside[data-spike-decpanel]')?.contains(document.activeElement);
    if (besideText) setMarginClosed(!marginClosed);
    else setNarrowOpen((open) => !open);
    if (inside) reader?.querySelector<HTMLElement>('[data-margin-switch]')?.focus({ preventScroll: true });
  };
  // ⌘. only where the column stands beside the text, the one switch of every margin: in a narrow reader the column is
  // this reader's own, and the key stays with the article's (`useMarginShortcut`).
  useMarginShortcut(panel && besideText, toggleColumn);
  // A voice asked for from the text (a note being written, a gloss, «Evidenziazioni») opens the column it is in.
  const showColumn = useRef(() => {});
  useEffect(() => {
    showColumn.current = () => {
      if (besideText) {
        if (marginClosed) setMarginClosed(false);
      } else setNarrowOpen(true);
    };
  });
  const panelRef = useRef<HTMLElement>(null);
  // Beside the text the panel scrolls on its own with no bar: a fade at its foot says there is more.
  const [panelColumn, setPanelColumn] = useState<HTMLElement | null>(null);
  useMoreBelow(panelColumn);
  const setPanel = useCallback((el: HTMLElement | null) => {
    panelRef.current = el;
    setPanelColumn(el);
  }, []);
  const [glossCount, setGlossCount] = useState(0);
  const isNotesOpen = space === 'notes';
  const isHighlightsOpen = space === 'highlights';
  const [highlightsHidden, setHighlightsHidden] = useState(false);
  const findButtonRef = useRef<HTMLButtonElement>(null);
  const textRootRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastProps['type']; duration?: number } | null>(null);
  const { shownId: shownGlossId, show: showGloss, hide: hideGloss } = useGlossPassage(textRootRef, plain, glossAnchors, html);
  const showGlossPassage = useCallback(
    (id: string, show: boolean) => (show ? showGloss(id) : hideGloss(id)),
    [showGloss, hideGloss],
  );

  // The find window's target for this decision (spec §13.1): one text, keyed by its own
  // `decisionKey`, the key the scope computes for a decision tab. No `hostTabId` (a host with no
  // tab) registers nothing.
  const findHost = findHostId ?? hostTabId;
  useRegisterFindRoot(findHost, key, label, textRootRef);
  const isFindOpen = useFindWindowScopedTo(findHost, key);

  useEffect(() => {
    contentRef.current?.classList.toggle('highlights-hidden', highlightsHidden);
  }, [highlightsHidden]);

  useEffect(() => {
    contentRef.current?.classList.toggle('key-passages-hidden', !showKeyPassages);
  }, [showKeyPassages]);

  // The passage whose popover is open, with the text it was opened on: a redraw (a highlight made
  // of it) replaces the element it sits by, so the popover goes with it.
  const [openPassage, setOpenPassage] = useState<{ index: number; el: HTMLElement; html: string } | null>(null);
  const shownPassage = openPassage && openPassage.html === html && openPassage.el.isConnected && showKeyPassages ? openPassage : null;
  useEffect(() => {
    const root = contentRef.current;
    if (!root || !showKeyPassages) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      // a link, a note's words, a sign or a reference keep their own click; words under a highlight are the
      // reader's, unless the highlights are hidden (then the passage shows again, and answers again)
      if (!target || target.closest('a, button, .citation-hover, .decision-cite, .note-anchor, .vlx-sign, .vlx-ref')) return;
      if (target.closest('.highlight-mark') && !root.classList.contains('highlights-hidden')) return;
      const piece = target.closest<HTMLElement>('[data-key-passage]');
      if (!piece || !root.contains(piece)) return;
      // the end of a selection is not a click on the passage
      if (window.getSelection()?.isCollapsed === false) return;
      setOpenPassage({ index: Number(piece.dataset.keyIndex), el: piece, html });
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [showKeyPassages, html]);

  const goToPassage = (index: number) => {
    const piece = contentRef.current?.querySelector<HTMLElement>(`[data-key-index="${index}"]`);
    if (!piece) return;
    // at once, not smoothly: the popover opens on the passage already in view, and the keyboard's focus goes to it; the
    // scroller the text reads in alone (in the dossier's two columns the norms' column and the page stay put, D7d)
    scrollToMiddle(piece);
    const pieces = contentRef.current?.querySelectorAll<HTMLElement>(`[data-key-index="${index}"]`) ?? [];
    pieces.forEach((p) => p.classList.add('vlx-flash'));
    window.setTimeout(() => pieces.forEach((p) => p.classList.remove('vlx-flash')), 1600);
    setOpenPassage({ index, el: piece, html });
  };
  const hideKeyPassages = () => {
    updateSettings({ showKeyPassages: false });
    setToast({ message: panel ? 'Passaggi chiave nascosti: li riaccendi da «Passaggi chiave», a margine' : 'Passaggi chiave nascosti: li riaccendi da «Passaggi chiave» nella barra', type: 'info' });
  };

  // A cited norm goes to whoever hosts the reading (LC52 c2); without a host, the store's search.
  const search = useReadingSearch(triggerSearch);

  const origin = useMemo<ReadingBackEntry | undefined>(
    () => hostTabId ? { tabId: hostTabId, blockId: hostBlockId ?? hostTabId, articleId: '', label } : undefined,
    [hostTabId, hostBlockId, label],
  );

  const openCitation = useCallback((citation: ParsedCitationData, link: HTMLElement | null = null) => {
    if (citedNorms) return citedNorms.open(citation, link);
    search({
      act_type: citation.act_type,
      act_number: citation.act_number || '',
      date: citation.date || '',
      article: citation.article,
      version: 'vigente',
      ...(hostTabId ? { besideId: hostTabId } : {}),
    });
    onLeave?.();
  }, [search, hostTabId, onLeave, citedNorms]);

  const decisionLinks = useDecisionLinks({ besideId: hostTabId, onOpened: onLeave });
  const citationLinks = useCitationLinks(contentRef, { onOpen: openCitation, origin, showPreview, hidePreview, decisions: decisionLinks.links });
  // A selection with the pointer takes whole words and whole citations, as the highlighter does (12/12).
  useWholeWordSelection(contentRef);

  const showToast = (message: string, type: ToastProps['type']) => setToast({ message, type });
  const {
    noteAnchor, composerRect, clearAnchor, handlePopupHighlight, handlePopupAddNote, handleAddNote, closeComposer, commitComposer,
  } = useAnnotationActions({
    key, articleId: NO_ARTICLE, plain, breaks: () => blockStarts(plain, structure), showToast,
  });
  // A note's wavy words: its card beside the text, else its paragraph's sheet (A4 §6, no popover).
  const openNoteBeside = useNoteOpener(marginRef, openBlockAt);
  useInlineNoteAnchors(contentRef, decisionNotes, openNoteBeside);

  const exportSlug = slugify(key) || 'decisione';
  const exportNotes = () => {
    if (decisionNotes.length === 0) return setToast({ message: 'Nessuna nota da esportare', type: 'info' });
    downloadTxt(notesTxt(formatDecisionCitation(identity, attributi), decisionNotes), `note-${exportSlug}`);
    setToast({ message: `Esportate ${decisionNotes.length} note`, type: 'success' });
  };
  const exportHighlights = () => {
    if (decisionHighlights.length === 0) return setToast({ message: 'Nessuna evidenziazione da esportare', type: 'info' });
    downloadTxt(highlightsTxt(formatDecisionCitation(identity, attributi), decisionHighlights), `evidenziazioni-${exportSlug}`);
    setToast({ message: `Esportate ${decisionHighlights.length} evidenziazioni`, type: 'success' });
  };

  // The selection popup's "Copia" reads the selection as the text reads (no «ordinanzadel»).
  const copySelection = useCallback(async (shown: string) => {
    const root = contentRef.current;
    const text = (root && selectionAsRead(root)) || shown;
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('copying the selection failed', error);
    }
  }, []);

  const passagesProps = {
    passages,
    plain,
    shown: showKeyPassages,
    onToggleShown: () => (showKeyPassages ? hideKeyPassages() : updateSettings({ showKeyPassages: true })),
    onGoTo: goToPassage,
  };
  // A gloss opened from the text (a sign, «Glossa») opens the glosses' voice, which comes into view (the voice does not
  // move the page itself): only when it opens.
  const discussionOpen = discussion.open;
  // A gloss asked for while the discussion is already open (a sign, «Glossa» on a selection): its column opens too.
  const openThread: typeof discussion.openThread = (...args) => {
    if (panel) showColumn.current();
    return discussion.openThread(...args);
  };
  const popupDiscuss: typeof discussion.popupDiscuss = (...args) => {
    if (panel) showColumn.current();
    return discussion.popupDiscuss(...args);
  };
  // «Crea scheda» on the selected words (T212, PR 5): a Learn card with the words as its answer and this decision among
  // its decisions, cited in words the server reads back to this decision (`cardCitation`). Only where Learn is.
  const learnHere = useFeaturePresence()('learn') === 'full' && isStudiaEnabled();
  const [cardForm, setCardForm] = useState<{ open: boolean; passage?: string }>({ open: false });
  const cardDecision = cardCitation(identity);
  // «Condividi il passaggio» (T212): the short composer, in the same column as «Discuti».
  const popupShare: typeof discussion.popupShare = (...args) => {
    if (panel) showColumn.current();
    return discussion.popupShare(...args);
  };
  // A glossa the address asked for (`?glossa=`, the Forum's «Passaggi delle sentenze»): opened once it is this
  // decision's and lands in the text, its words brought into view.
  const { locatedThreads: landed } = discussion;
  const openAsked = useEffectEvent((id: string) => {
    openThread(id);
    discussion.panelProps.onGoToPassage(id);
  });
  useEffect(() => {
    const id = takeGlossa((asked) => landed.some((located) => located.thread.id === asked));
    if (id) openAsked(id);
  }, [landed]);
  useEffect(() => {
    if (!panel || !discussionOpen) return;
    showColumn.current();
    requestAnimationFrame(() => panelRef.current?.querySelector('[data-margin-voice="glosses"]')?.scrollIntoView({ block: 'nearest' }));
  }, [panel, discussionOpen]);
  // A space asked for from the text or the bar (a note being written, «Evidenziazioni») opens its voice.
  useEffect(() => {
    if (!panel || !space) return;
    toggleVoice(space, true);
    showColumn.current();
  }, [panel, space, toggleVoice]);
  // A note asked for from ⌘K or the Cronologia (G-877), as in an article's reader.
  useAskedNote({
    enabled: true,
    notes: decisionNotes,
    highlights: decisionHighlights,
    articleId: NO_ARTICLE,
    plain,
    contentRef,
    textRef: textRootRef,
    isHere: (wireKey) => parseWireNormaKey(wireKey).normaKey === key,
    showHighlights: () => setHighlightsHidden(false),
    openNotes: (id) => {
      setSpace('notes');
      if (panel) {
        toggleVoice('notes', true);
        showColumn.current();
      }
      showNoteCard(() => reader, id);
    },
    say: (message) => setToast({ message, type: 'info', duration: 6000 }),
  });
  // The words a note or a gloss is being written on stay marked while its editor is on screen (the selection is gone): the
  // gloss's while the discussion is open, the note's while «Note» is shown or the margin's composer is open.
  const gloss = discussion.open && (!panel || columnShown) ? discussion.panelProps.draft?.passage : undefined;
  const noteShown = panel ? voices.isOpen('notes') && columnShown : isNotesOpen || composerRect != null;
  useComposingMark(
    textRootRef,
    plain,
    noteAnchor && noteShown ? { start: noteAnchor.startOffset, text: noteAnchor.anchorText } : gloss ? { start: gloss.start, text: gloss.quote } : null,
    html,
  );
  const notesSpace = (
      <NotesPeekPanel
        isOpen={panel || isNotesOpen}
        annotations={decisionNotes}
        articleLabel={label}
        noteAnchor={noteAnchor}
        onClose={() => setSpace((s) => (s === 'notes' ? null : s))}
        onAddNote={handleAddNote}
        onUpdateNote={updateAnnotation}
        onRemoveNote={removeAnnotation}
        onClearAnchor={clearAnchor}
        onExportTxt={exportNotes}
        emptyText="Nessuna nota su questa decisione."
        focusOnAnchor={panel}
        onGoToNote={panel ? (id) => { if (contentRef.current) revealAnnotation(contentRef.current, { kind: 'note', id }); } : undefined}
      />
  );
  const highlightsSpace = (
      <HighlightsActionsPicker
        isOpen={panel || isHighlightsOpen}
        highlightsCount={decisionHighlights.length}
        highlightsHidden={highlightsHidden}
        onClose={() => setSpace((s) => (s === 'highlights' ? null : s))}
        onToggleVisibility={() => setHighlightsHidden((v) => !v)}
        onExportTxt={exportHighlights}
      />
  );
  const glossesSpace = (
      <ArticleDiscussionPanel
        anchor={discussionAnchor}
        label={label}
        heading="Glosse sulla decisione"
        textChangedNotice="Il testo della decisione è cambiato da quando è stata aperta questa glossa."
        detachedPassageNotice="Il passo citato non è più nel testo della decisione."
        textUnavailableNotice="Il passo citato non è mostrato: il testo della decisione non è disponibile."
        withholdDetachedPassage
        {...discussion.panelProps}
        {...(panel ? {
          // In the tab: in the page, no portal and no veil (L-73); it loads at once, so the tab has its count.
          layout: 'margin' as const,
          inTab: true,
          onCountChange: setGlossCount,
          litThreadId: discussion.focusedThreadId,
          emptyNotice: 'Ancora nessuna glossa su questa decisione',
        } : {})}
      />
  );

  return (
    <div
      ref={setReader}
      data-spike-decreader={panel ? '' : undefined}
      data-margin-closed={panel && !columnShown ? '' : undefined}
      onCopy={(event) => {
        const text = contentRef.current && selectionAsRead(contentRef.current);
        if (!text) return;
        event.clipboardData.setData('text/plain', text);
        event.preventDefault();
      }}
    >
      {panel && (
        <InTab.Provider value>
          <aside ref={setPanel} data-spike-decpanel="" aria-label="A margine della decisione" hidden={!columnShown}>
            {/* The same voices for every court, in the order of a norm's margin: «Passaggi chiave» too where none was
                found, saying so (collaudo F25). The glosses' voice is the discussion: open, it is open. */}
            <MarginVoice id="card" title="Estremi" open={!voices.isOpen('card-closed')} onToggle={(open) => toggleVoice('card-closed', !open)}>
              {card}
            </MarginVoice>
            <MarginVoice id="passages" title="Passaggi chiave" count={passages.length} open={voices.isOpen('passages')} onToggle={(open) => toggleVoice('passages', open)}>
              <KeyPassagesList {...passagesProps} />
            </MarginVoice>
            <MarginVoice id="notes" title="Le tue note" count={decisionNotes.length} open={voices.isOpen('notes')} onToggle={(open) => toggleVoice('notes', open)}>
              {notesSpace}
            </MarginVoice>
            <MarginVoice id="glosses" title="Glosse" count={glossCount} open={discussion.open} onToggle={(open) => (open ? discussion.open || discussion.toggle() : discussion.panelProps.onClose())}>
              {glossesSpace}
            </MarginVoice>
            <MarginVoice id="highlights" title="Evidenziazioni" count={decisionHighlights.length} open={voices.isOpen('highlights')} onToggle={(open) => toggleVoice('highlights', open)}>
              {highlightsSpace}
            </MarginVoice>
          </aside>
        </InTab.Provider>
      )}
      <div data-spike-dectext="">
        <DecisionReadingToolbar
          notesCount={decisionNotes.length}
          highlightsCount={decisionHighlights.length}
          isNotesOpen={isNotesOpen}
          isHighlightsOpen={isHighlightsOpen}
          onToggleNotes={() => setSpace((s) => (s === 'notes' ? null : 'notes'))}
          onToggleHighlights={() => setSpace((s) => (s === 'highlights' ? null : 'highlights'))}
          isDiscussionOpen={discussion.open}
          onToggleDiscussion={discussion.toggle}
          isFindOpen={isFindOpen}
          // No host, no find window: nothing of this text is registered for it to search (the dossier).
          onToggleFind={findHost ? (wasPressed, opener) => (wasPressed ? closeFindWindow() : openFindWindow({ tabId: findHost, targetKey: key, returnFocus: opener ?? findButtonRef.current })) : undefined}
          findButtonRef={findButtonRef}
          keyPassages={panel ? undefined : <KeyPassagesMenu {...passagesProps} />}
          marginInTabs={panel}
          parts={panel ? parts : undefined}
          margin={panel ? { shown: columnShown, onToggle: toggleColumn, shortcut: besideText } : undefined}
        />
        {shownPassage && passages[shownPassage.index] && (
          <KeyPassagePopover
            kind={passages[shownPassage.index].kind}
            anchorEl={shownPassage.el}
            // the passage becomes a highlight of the reader's, through the ordinary action, in the colour chosen (H1):
            // a highlight made, never the highlighter's rules (A4), which would take away one already there
            onMakeOwn={() => {
              const p = passages[shownPassage.index];
              const words = plain.slice(p.start, p.end);
              if (decisionHighlights.some((h) => h.startOffset === p.start && h.text.toLowerCase() === words.toLowerCase())) {
                showToast('Questa occorrenza è già evidenziata', 'info');
                return;
              }
              // No notification, as every highlight made (A4): Ctrl+Z (⌘Z) takes it back.
              addHighlight(key, NO_ARTICLE, words, '', highlightColor, p.start);
            }}
            onHideAll={hideKeyPassages}
            onClose={() => setOpenPassage(null)}
          />
        )}
        {!panel && notesSpace}
        {!panel && highlightsSpace}
        <AnnotationMargin
          ref={marginRef}
          plain={plain}
          textRootRef={textRootRef}
          contentKey={html}
          notes={decisionNotes}
          onUpdateNote={updateAnnotation}
          onRemoveNote={removeAnnotation}
          // A note being written (A4 §6): beside the text where it has room, else in a sheet from the bottom.
          draft={!panel && composerRect && noteAnchor ? { text: noteAnchor.anchorText, startOffset: noteAnchor.startOffset } : null}
          onSaveDraft={commitComposer}
          onCancelDraft={closeComposer}
          threads={locatedThreads}
          onOpenThread={openThread}
          textHash={textHash}
          glosses={glosses}
          glossActions={proposalActions}
          shownGlossId={shownGlossId}
          onShowGlossPassage={showGlossPassage}
          // «A margine» holds the notes: beside the text always, over it only where the text takes the whole box.
          column={!(panel && (besideText || fullText))}
          onWideChange={setMarginShown}
        >
          <ArticleBody
            contentRef={contentRef}
            textRootRef={textRootRef}
            itemKey={key}
            processedContent={html}
            className="vlx-art vlx-decision"
            onPopupHighlight={handlePopupHighlight}
            // A note being written keeps its words: a new selection refocuses it (the note tool takes every one).
            onPopupAddNote={(text, startOffset, rect) => {
              if (marginRef.current?.keepDraft()) return;
              handlePopupAddNote(text, startOffset, rect);
              // With the margin, the note is written in its «Le tue note», opened and brought into view.
              if (panel) {
                if (discussion.open) discussion.panelProps.onClose();
                toggleVoice('notes', true);
                showColumn.current();
                requestAnimationFrame(() => panelRef.current?.querySelector('[data-margin-voice="notes"]')?.scrollIntoView({ block: 'nearest' }));
              }
            }}
            onPopupCopy={copySelection}
            onPopupDiscuss={popupDiscuss}
            onPopupShare={popupShare}
            onPopupCreateCard={learnHere ? (text) => setCardForm({ open: true, passage: text }) : undefined}
            selectionPopup={!moving}
          />
        </AnnotationMargin>
        {moving && (
          <MoveProposalBar
            key={moving.id}
            textRootRef={textRootRef}
            proposalId={moving.id}
            startOffset={moving.startOffset}
            text={moving.text}
            onSave={saveMove}
            onCancel={cancelMove}
            label={isGloss(moving) ? GLOSS_WORDS.moveTitle : undefined}
            focusAfter={isGloss(moving) ? () => marginRef.current?.focus([`gloss:${moving.id}`]) ?? false : undefined}
          />
        )}
        {learnHere && (
          <CardFormDialog
            open={cardForm.open}
            onClose={() => setCardForm((before) => ({ ...before, open: false }))}
            mode={{ kind: 'create', passage: cardForm.passage, decision: cardDecision ?? undefined }}
            onSaved={() => undefined}
          />
        )}
        {!discussion.open && (
          <PassageThreadsStatus error={discussion.error} loading={discussion.loading} onRetry={discussion.reload} />
        )}
        <UnmatchedAnchors
          highlights={lost.highlights}
          annotations={lost.annotations}
          reason="changed"
          onRemoveHighlight={removeHighlight}
          onRemoveAnnotation={removeAnnotation}
        />
        {proposalActions && <LostProposalsList proposals={lostProposals} actions={proposalActions} />}
        {proposalActions && <LostGlossesList glosses={lostGlosses} actions={proposalActions} />}
        <BlockAnnotationsSheet
          containerRef={contentRef}
          blockIndex={sheetOpen && openGroup ? openBlock : null}
          blockLabel={(index) => describeBlock(plain, structure.blocks[index])}
          groups={blockGroups}
          textHash={textHash}
          onOpenThread={openThread}
          onClose={closeBlock}
          onUpdateNote={updateAnnotation}
          onRemoveNote={removeAnnotation}
          onRemoveHighlight={removeHighlight}
          proposalActions={proposalActions}
          glosses={glosses}
          shownGlossId={shownGlossId}
          onShowGlossPassage={showGlossPassage}
        />
      </div>
      {!panel && glossesSpace}
      {toast && <Toast message={toast.message} type={toast.type} duration={toast.duration} isVisible onClose={() => setToast(null)} />}
      <DecisionPreviewDialog {...decisionLinks.dialogProps} openLabel={onLeave ? 'Apri la sentenza' : 'Apri accanto'} />
      <CitationPreviewPopup
        isVisible={preview.isVisible}
        isLoading={preview.isLoading}
        error={preview.error}
        citation={preview.citation}
        article={preview.article}
        position={preview.position}
        onClose={hidePreview}
        onOpen={citationLinks.openShown}
        anchor={preview.targetElement}
        onReposition={preview.updatePosition}
      />
    </div>
  );
}
