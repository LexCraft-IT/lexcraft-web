import { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback, useId } from 'react';
import { useActHeadSlots } from '../practice/actHeadSlots';
import { useWindowPanel } from '../practice/windowPanel';
import { createPortal } from 'react-dom';
import { revealAnnotation } from '../../../utils/revealAnnotation';
import { showNoteCard, useAskedNote } from '../../../hooks/useAskedNote';
import { usePanelClosed, useVariante } from '../../../spike/variante';
import { InTab } from '../../../spike/inTab';
import { useIsDesktop, useMediaQuery } from '../../../hooks/useIsDesktop';
import { MARGIN_BESIDE_QUERY } from '../../../constants/readingPage';
import { MarginVoice } from './MarginVoice';
import { useMarginVoices } from './useMarginVoices';
import { useMarginShortcut } from './useMarginShortcut';
import { useMoreBelow } from '../../../hooks/useMoreBelow';
import { crossActReferences, crossActReferencesOfLinks } from '../../../utils/crossActReferences';
import { caseLawLeftOpen, rememberCaseLawOpen } from './caseLaw/caseLawOpen';
import { cn } from '../../../lib/utils';
import type { ArticleData } from '../../../types';
import { CaseLawSection } from './CaseLawSection';
import { scrollParentOf } from '../../../utils/scrollParent';
import { ChevronLeft, Clock, ExternalLink, Search } from 'lucide-react';
import { Button } from '../../ui/Button';
import { AskMerltEntry } from './AskMerltEntry';
import { useAppStore } from '../../../store/useAppStore';
import { useHostDossier, useReadingSearch } from '../practice/readingHost';
import { addToThisDossier, articleItemIds } from '../practice/inDossier';
import { DossierNoteList } from '../dossier/DossierNoteList';
import { removeItemsWithUndo } from '../dossier/removeItemsWithUndo';
import { useEntryProposals } from '../../../hooks/useEntryProposals';
import { useGlossPassage } from '../../../hooks/useGlossPassage';
import { articleNumberLabel } from '../../../utils/articleParts';
import { isGloss } from '../../../utils/aiReview';
import { GLOSS_WORDS } from '../../../constants/glossWords';
import { MoveProposalBar } from './MoveProposalBar';
import { LostGlossesList, LostProposalsList } from './LostProposalsList';
import { useShallow } from 'zustand/react/shallow';
import { AddToDossierPopover } from '../dossier/AddToDossierPopover';
import { ArticleCardsRow, type ArticleCardsHandle } from '../studia/ArticleCardsRow';
import { cardsUrnOf, offersNewCard } from '../studia/articleCardsOffer';
import { useFeaturePresence } from '../../../hooks/useSurface';
import { Toast } from '../../ui/Toast';
import { CopyModal, type CopyOptions } from '../../ui/CopyModal';
import { AdvancedExportModal } from '../../ui/AdvancedExportModal';
import { CitationPreviewPopup } from '../../ui/CitationPreviewPopup';
import { DecisionPreviewDialog } from '../decisions/DecisionPreviewDialog';
import { useDecisionLinks } from '../../../hooks/useDecisionLinks';
import { useCitationPreview } from '../../../hooks/useCitationPreview';
import { useCitationLinks } from '../../../hooks/useCitationLinks';
import { useWholeWordSelection } from '../../../hooks/useWholeWordSelection';
import { useCitationSpans } from '../../../hooks/useCitationSpans';
import { citationMarks } from '../../../utils/citationSpans';
import { wrapCitationsBeforeNotes, wrapCitationsInHtml, type ParsedCitationData } from '../../../utils/citationMatcher';
import { wrapDecisionCitationsInHtml } from '../../../utils/decisionCitationMatcher';
import { openCompareWithArticle, getCompareState } from '../../../hooks/useCompare';
import { useComposingMark } from '../../../hooks/useComposingMark';
import { useAnnotationActions } from '../../../hooks/useAnnotationActions';
import { useInlineNoteAnchors } from '../../../hooks/useInlineNoteAnchors';
import { useNoteOpener, useSignTarget } from '../../../hooks/useSignTarget';
import { useArticleMarkers } from '../../../hooks/useArticleMarkers';
import { ReadingToolbar } from './ReadingToolbar';
import type { MenuItem } from '../../ui/MenuButton';
import { VersionStatusChip } from './VersionStatusChip';
import { namedAnnex } from '../../../utils/sources';
import { NotesPeekPanel } from './NotesPeekPanel';
import { HighlightsActionsPicker } from './HighlightsActionsPicker';
import { ArticleBody } from './ArticleBody';
import { TextSlot } from './TextSlot';
import { CaseLawPreview } from './caseLaw/CaseLawPreview';
import { CorteCostMassimeVoice } from './caseLaw/CorteCostMassimeVoice';
import { massimeRole } from '../../../utils/corteCostMassimeCache';
import { closeFindWindow, openFindWindow } from '../../../utils/findWindowControl';
import { useFindWindowScopedTo } from '../../../hooks/useFindWindowScopedTo';
import { quickNormParamsOf } from '../../../utils/quickNormParams';
import { ArticleDiscussionPanel } from './ArticleDiscussionPanel';
import { UpdateNotePopover } from './UpdateNotePopover';
import { BlockAnnotationsSheet } from './BlockAnnotationsSheet';
import { AnnotationMargin, type AnnotationMarginHandle } from './AnnotationMargin';
import { LooseHighlightsList } from './LooseHighlightsList';
import { useArticleTextInteractions } from '../../../hooks/useArticleTextInteractions';
import { getRubricText, getUpdateNoteParagraphs, isNotice, parseArticleStructure } from '../../../utils/articleStructure';
import { PluginSlot } from '../../../plugins/PluginSlot';
import { MERLT_EVENT_TYPES, publishMerltEvent } from '../../../features/merlt/merltEventBus';
import { useMerltFeatures } from '../../../features/merlt/useMerltFeatures';
import { useDevMode } from '../../../features/devMode/useDevMode';
import { sendNerFeedback } from '../../../services/merltService';
import { MissedCitationReporter } from '../../../features/merlt/ner/MissedCitationReporter';
import { buildMissedNerPayload, MISSED_SELECTION_MAX } from '../../../features/merlt/ner/missedCitation';
import type { NerReference } from '../../../features/merlt/ner/NerReferenceEditor';
import { blockStarts, describeBlock, groupAnnotationsByBlock, highlightsWithoutSign, isProposal as isProposalMark, type LocatedThread } from '../../../utils/articleAnnotations';
import type { Annotation, DossierItem, Highlight } from '../../../types';
import { buildItemKey, uniqueArticleIdFromNorma } from '../../../utils/normaKeys';
import { isOnArticle } from '../../../utils/ownNoteTarget';
import { citeNorm, shortNorm } from '../../../utils/sources';
import { downloadTxt, highlightsTxt, notesTxt, slugify } from '../../../utils/annotationExport';
import { addressAsksGlosses, articleGlossesPath, buildSearchDeepLink, searchParamsOfArticle, VOICE_PARAM } from '../../../utils/deepLinks';
import { notificationService } from '../../../services/notificationService';
import { isAuthenticated } from '../../../services/authService';
import { useInDesktopApp } from '../../../hooks/useInDesktopApp';
import { useDiscussionWiring } from '../../../hooks/useDiscussionWiring';
import { useGlossMargin } from './useGlossMargin';
import { useRegisterFindRoot } from '../../../hooks/useRegisterFindRoot';
import { plainText } from '../../../utils/threadPassages';
import { PassageThreadsStatus } from './PassageThreadsStatus';
import { ArticlePartNotice } from './ArticlePartNotice';
import { IncompleteTextNotice } from './IncompleteTextNotice';
import { VersionBanner } from './VersionBanner';
import { withStruckDown } from '../../../utils/sourceStatus';
import { TextAtDateDialog } from './TextAtDateDialog';
import { formatNormCitation, unversionedCitation, withCitation } from '../../../utils/citation';
import { copyNormLink, linkPinDay, normLink, normLinkToast } from '../../../utils/normattivaLink';
import { formatDateForDisplay, todayInRome } from '../../../utils/dateUtils';
import { euDatesLines } from '../../../utils/euActDates';
import {
    READ_ONLY_REASON,
    buildTextAtDateParams,
    describeVersion,
    isEuropeanAct,
    requestIsHistorical,
    versionKey,
    versionTabSuffix,
    type BannerAction,
    type TextAtDateChoice,
} from '../../../utils/versionDisplay';

// What a past text is shown with in place of the reader's marks (stable, so the
// memoised rendering does not run again for a fresh empty array).
const NO_HIGHLIGHTS: Highlight[] = [];
const NO_ANNOTATIONS: Annotation[] = [];
const NO_THREADS: LocatedThread[] = [];
type NoteItem = Extract<DossierItem, { type: 'note' }>;
const NO_NOTES: NoteItem[] = [];

interface ArticleTabContentProps {
    data: ArticleData;
    onCrossReferenceNavigate?: (articleNumber: string, normaData: ArticleData['norma_data']) => void;
    onOpenStudyMode?: () => void;
    /**
     * Where this article sits in the workspace, so a citation jump can record
     * the way back. Surfaces outside the workspace (the dossier reader) leave
     * it undefined and simply do not push — there is no tab to return to.
     * A practice's row adds its `articleKey` (`practiceArticleKey`), so going back to a past text
     * reveals that row, not the text in force (carry-over ruling 12).
     */
    readingOrigin?: { tabId: string; blockId: string; articleKey?: string };
    /**
     * The host this article is read in when it has no act to come back to (a preview): a decision
     * opened from its «Giurisprudenza» opens beside that host, with no way-back entry.
     * `readingOrigin` wins when both are given.
     */
    tabId?: string;
    /**
     * The id the find window knows this reading place by, when it is not the place's own: a light
     * window beside a practice's table reads under its own id (its way back and its focus) and is
     * found under its practice's, so «Questa pratica» searches it (spec §6.6). Only the find
     * window's registration, pressed state and opener read it; the text root is untouched.
     */
    findHostId?: string;
    /**
     * `row` (default): the article as the table's row shows it. `beside`: in a light
     * window (spec §4.1): the compact reading bar, and none of Studio,
     * the Studia row, «Chiedi a MERL-T» or the graph rail. Only the siblings of the text root change.
     */
    variant?: 'row' | 'beside';
    /**
     * In a dossier's «Lettura» (LC58): the dossier entry this text is read as. What an application proposed on it is
     * drawn and acted on here (D7b), as in the dossier's own reader; never in the reader's copies or exports.
     */
    dossierItemId?: string;
    /** The row around the text offers the add itself (LC61): the bar's «Alla pratica» would be a second command. */
    dossierCommandInRow?: boolean;
    /** The commands of the row the article is read in (beside, off the table): entries of the bar's «Altre azioni» (R5). */
    rowItems?: MenuItem[];
}

/** How many references and update notes a voice of the margin lists before «Tutti»: the column stays a glance. */
const VOICE_LIST = 7;

/** The state line of the frontispiece: what text this is (the version its bar draws there). */
const STATE_LINE = '-m-[3px] flex min-w-0 flex-wrap items-center p-[3px] text-sm text-slate-600 empty:hidden dark:text-slate-400';
/** The rubrica's block, after which the state line stands. */
const rubricaBlock = (root: HTMLElement) => root.querySelector('.vlx-rubrica');

export function ArticleTabContent({ data, onCrossReferenceNavigate, onOpenStudyMode, readingOrigin, tabId, findHostId, variant = 'row', dossierItemId, dossierCommandInRow, rowItems }: ArticleTabContentProps) {
    const isBeside = variant === 'beside';
    // «A margine» beside the text scrolls on its own with no bar: a fade at its foot says there is more.
    const [marginColumn, setMarginColumn] = useState<HTMLElement | null>(null);
    useMoreBelow(marginColumn);
    const { article_text, norma_data, url, versionInfo } = data;
    // Flattened to scalars so the citation listener effect below depends on
    // stable values: an inline `readingOrigin` object would change identity on
    // every render and re-attach the listeners each time.
    const originTabId = readingOrigin?.tabId;
    const originBlockId = readingOrigin?.blockId;
    const originArticleKey = readingOrigin?.articleKey;
    // Subscribe only to the store slices this component actually reads.
    // Action references are already stable across store lifetimes; the
    // useShallow on the whole picked object means a change to unrelated
    // state (bookmarks, dossiers…) no longer re-renders us.
    const {
        annotations,
        removeAnnotation,
        updateAnnotation,
        loadAnnotationsForArticle,
        highlights,
        removeHighlight,
        loadHighlightsForArticle,
        triggerSearch,
        addQuickNorm,
        removeQuickNormByParams,
        isQuickNorm,
        bookmarks,
        addBookmark,
        removeBookmark,
    } = useAppStore(useShallow(s => ({
        annotations: s.annotations,
        removeAnnotation: s.removeAnnotation,
        updateAnnotation: s.updateAnnotation,
        loadAnnotationsForArticle: s.loadAnnotationsForArticle,
        highlights: s.highlights,
        removeHighlight: s.removeHighlight,
        loadHighlightsForArticle: s.loadHighlightsForArticle,
        triggerSearch: s.triggerSearch,
        addQuickNorm: s.addQuickNorm,
        removeQuickNormByParams: s.removeQuickNormByParams,
        isQuickNorm: s.isQuickNorm,
        bookmarks: s.bookmarks,
        addBookmark: s.addBookmark,
        removeBookmark: s.removeBookmark,
    })));

    // The search gestures go to whoever hosts the reading (LC52 c2); without a host, the store's search.
    const search = useReadingSearch(triggerSearch);
    // In a dossier's «Lettura» (LC55) the dossier command adds to that dossier, without the popover's choice.
    const hostDossier = useHostDossier();
    const practiceNotesId = useId();
    // The dossier's notes about this article, whichever copy of it they are about (LC58, §14).
    const practiceNotes = useAppStore(useShallow((s) => {
        const dossier = hostDossier ? s.dossiers.find((d) => d.id === hostDossier.id) : undefined;
        if (!dossier) return NO_NOTES;
        const ids = new Set(articleItemIds(dossier, norma_data));
        return dossier.items.filter((i): i is NoteItem => i.type === 'note' && !!i.aboutItemId && ids.has(i.aboutItemId));
    }));

    // Already in the hosting dossier (LC61): the bar offers no «Aggiungi a questa pratica»; «Togli» is in the act's «⋯».
    const inHostDossier = useAppStore((s) => {
        const dossier = hostDossier ? s.dossiers.find((d) => d.id === hostDossier.id) : undefined;
        return articleItemIds(dossier, norma_data).length > 0;
    });

    // The spaces under the toolbar (LC125, LC139, L-73): one open at a time, another one taking its place.
    const [space, setSpace] = useState<'dossier' | 'notes' | 'highlights' | 'copy' | 'export' | 'date' | null>(null);
    const openSpace = (name: NonNullable<typeof space>) => setSpace(name);
    const toggleSpace = (name: NonNullable<typeof space>) => setSpace((s) => (s === name ? null : name));
    const closeSpace = (name: NonNullable<typeof space>) => setSpace((s) => (s === name ? null : s));
    const dossierSpaceId = useId();
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info'; link?: { text: string; to: string }; long?: boolean } | null>(null);
    // Local visibility toggle: when true, the article body keeps the markup
    // (so highlights aren't lost) but renders `.highlight-mark` transparent
    // via the `.highlights-hidden` class scoped to contentRef. Per-article,
    // not persisted across sessions.
    const [highlightsHidden, setHighlightsHidden] = useState(false);
    const contentRef = useRef<HTMLDivElement>(null);
    // The find window searches ArticleBody's text root only: not the case law below it.
    const textRootRef = useRef<HTMLDivElement>(null);
    // The cards row owns the card form; the selection popup opens it through this.
    const cardsRowRef = useRef<ArticleCardsHandle>(null);
    // Loop β #2 "missed" surface: a selection the user flagged as a legal
    // reference the citation detector did not link. Offset is in the same
    // marker projection as highlights; the rect was captured before the
    // selection was cleared.
    const [missedCitation, setMissedCitation] = useState<{
        text: string;
        startOffset: number;
        rect: { x: number; y: number; width: number; height: number };
    } | null>(null);
    // Citation preview hook - destructure to get stable function references
    const citationPreviewState = useCitationPreview();
    const { showPreview, hidePreview } = citationPreviewState;

    // Full-consent contributors in the development mode get the inline NER feedback bar on the
    // citation preview popup (surface=article_xref, Loop β #2): a citation report, like the
    // selection popup's. Gated strictly on canContribute (level === 'full'); never widen this.
    // qaAskable drives the in-article "Chiedi su questo articolo" entry (Slice 3 §3.5): shown
    // from `basic`; at `none` nothing (the consent is asked once, by the consent screen).
    const { canContribute, qaAskable, merltEnabled } = useMerltFeatures();
    // The MERL-T surfaces on an article (the graph rail, «Chiedi su questo articolo», the citation
    // reports) are drawn in the development mode only. It hides, never grants: the consent gates
    // above still decide. The tracker, the Massimario's panel and the implicit citation feedback
    // are collection and content for every reader, and stay as they are.
    const devMode = useDevMode();

    const itemKey = useMemo(() => buildItemKey(norma_data), [norma_data]);
    // The find window's target for this article (spec §13.1): the host this surface reads in,
    // `readingOrigin` winning like everywhere else it is given, so the root lands under the host and
    // key the scope computes from the store. No host (a
    // preview outside the practices, such as the palette's result card) registers nothing.
    const findTargetKey = useMemo(() => `${itemKey}|${versionKey(norma_data)}`, [itemKey, norma_data]);
    const findHost = findHostId ?? originTabId ?? tabId;
    useRegisterFindRoot(findHost, findTargetKey, shortNorm(norma_data), textRootRef);
    // Exact (R3): «Cerca nel testo» is a menu entry, and on a practice the window covers with no text pointed at it
    // points the window here; only on this very text does it say «Chiudi».
    const isFindOpen = useFindWindowScopedTo(findHost, findTargetKey, true);
    const isSavedArticle = useMemo(
        () => bookmarks.some(bookmark => bookmark.normaKey === itemKey),
        [bookmarks, itemKey],
    );

    const uniqueArticleId = useMemo(() => uniqueArticleIdFromNorma(norma_data), [norma_data]);

    // What the source says about the text that came back, and what that switches
    // off. A past text is a reading: notes, highlights and discussions are keyed
    // by article, not by version, so they would attach to the wrong words.
    const display = useMemo(
        () => withStruckDown(describeVersion(data.validity, norma_data, data.upcoming), data.illegittimita_costituzionale, data.validity),
        [data.validity, norma_data, data.upcoming, data.illegittimita_costituzionale],
    );
    const euLines = useMemo(() => (data.eu_dates ? euDatesLines(data.eu_dates, todayInRome()) : []), [data.eu_dates]);
    const readOnly = display.readOnly;
    // The study cards anchor to the text in force only.
    const cardsHistorical = readOnly || !!versionInfo?.isHistorical;
    // Where a decision opened from the article's case law walks back to
    const decisionBackEntry = useMemo(() => originTabId && originBlockId ? {
        tabId: originTabId,
        blockId: originBlockId,
        articleId: uniqueArticleIdFromNorma(norma_data),
        ...(originArticleKey ? { articleKey: originArticleKey } : {}),
        label: shortNorm(norma_data),
    } : undefined, [originTabId, originBlockId, originArticleKey, norma_data]);
    const requestedDate = norma_data.data_versione?.trim() || undefined;
    // "art. 1284 c.c., nel testo in vigore …" for a past text; null for the text in force.
    const citationNow = () => (display.canCite
        ? formatNormCitation({
            norma: norma_data,
            validity: display.citeAs ?? data.validity,
            requestedDate,
            original: !requestedDate && requestIsHistorical(norma_data),
            consultedAt: todayInRome(),
        })
        : null);

    const inApp = useInDesktopApp();
    const discussionAnchor = useMemo(() => ({
        normaKey: itemKey,
        articleId: uniqueArticleId,
        articleLabel: articleNumberLabel(norma_data),
        version: norma_data.versione || norma_data.data_versione,
    }), [itemKey, uniqueArticleId, norma_data]);

    const plainArticle = useMemo(() => plainText(article_text || ''), [article_text]);
    const discussion = useDiscussionWiring({
        anchor: { normaKey: discussionAnchor.normaKey, articleId: discussionAnchor.articleId },
        text: article_text || '',
        plain: plainArticle,
        enabled: Boolean(discussionAnchor.articleId) && Boolean(article_text) && !readOnly,
        contentRef,
        onInvalidSelection: () => showToast('Non è possibile aprire una glossa su questa selezione', 'error'),
    });
    const { locatedThreads, textHash, focusedThreadId } = discussion;

    // Memo the four filters: without this, the full annotations/highlights
    // arrays being new-ref on every store mutation (even unrelated articles)
    // would re-run the marker pipeline and force ArticleBody to re-render.
    const itemAnnotations = useMemo(
        () => annotations.filter(a => a.normaKey === itemKey && a.articleId === uniqueArticleId),
        [annotations, itemKey, uniqueArticleId],
    );
    const articleHighlights = useMemo(
        () => highlights.filter(h => h.normaKey === itemKey && h.articleId === uniqueArticleId),
        [highlights, itemKey, uniqueArticleId],
    );

    // Panel list (notes + highlights summary) includes the article's sub-sections (the
    // `<article>/<section>` ids the Brocardi sections were marked under, D-078), so users see
    // everything they've saved for this article in one place.
    const allPanelAnnotations = useMemo(() => {
        const subSectionPrefix = `${uniqueArticleId}/`;
        return annotations.filter(a =>
            a.normaKey === itemKey &&
            (a.articleId === uniqueArticleId || a.articleId.startsWith(subSectionPrefix))
        );
    }, [annotations, itemKey, uniqueArticleId]);
    const allPanelHighlights = useMemo(() => {
        const subSectionPrefix = `${uniqueArticleId}/`;
        return highlights.filter(h =>
            h.normaKey === itemKey &&
            (h.articleId === uniqueArticleId || h.articleId.startsWith(subSectionPrefix))
        );
    }, [highlights, itemKey, uniqueArticleId]);

    const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success', link?: { text: string; to: string }) => {
        setToastMessage({ text, type, link });
    };

    // The reader's marks, as every surface that renders them does them (hooks/useAnnotationActions).
    // The MERL-T events are the article's own.
    const {
        noteAnchor, composerRect, clearAnchor,
        handlePopupHighlight, handlePopupAddNote, handleAddNote, closeComposer, commitComposer,
    } = useAnnotationActions({
        key: itemKey,
        articleId: uniqueArticleId,
        plain: plainArticle,
        // Read as a gesture comes (the structure is parsed further down, for the text).
        breaks: () => blockStarts(article_text || '', parseArticleStructure(article_text || '')),
        showToast,
        enabled: !readOnly,
        onHighlightAdded: (text, color, startOffset) => publishMerltEvent({
            interaction_type: MERLT_EVENT_TYPES.highlightCreated,
            article_urn: norma_data.urn,
            metadata: { anchor_text: text, color, start_offset: startOffset, text_length: text.length },
        }),
        onNoteSelection: (text, startOffset) => publishMerltEvent({
            interaction_type: MERLT_EVENT_TYPES.textSelected,
            article_urn: norma_data.urn,
            metadata: { source: 'selection_note', start_offset: startOffset, text_length: text.length },
        }),
        onNoteAdded: ({ targetArticleId, anchor, text }) => publishMerltEvent({
            interaction_type: MERLT_EVENT_TYPES.annotationCreated,
            article_urn: norma_data.urn,
            metadata: {
                source: 'annotation',
                scoped_article_id: targetArticleId,
                anchored: Boolean(anchor),
                anchor_text: anchor?.anchorText ?? '',
                start_offset: anchor?.startOffset ?? 0,
                // Never the note's words: MERL-T does not collect them (the owner, 18 October 2026).
                text_length: text.length,
            },
        }),
    });

    // Fetch persisted highlights + annotations from the Node backend when the
    // article first mounts (or when the user switches to a different article
    // inside the same row). The store actions guard against racing
    // against in-flight optimistic inserts by replacing only the entries for
    // this specific (normaKey, articleId) pair.
    useEffect(() => {
        if (!itemKey || !uniqueArticleId) return;
        loadHighlightsForArticle(itemKey, uniqueArticleId);
        loadAnnotationsForArticle(itemKey, uniqueArticleId);
    }, [itemKey, uniqueArticleId, loadHighlightsForArticle, loadAnnotationsForArticle]);

    // Change tracking, for saved (bookmarked) articles only: register the
    // snapshot the reader is showing and let the server say whether the text
    // moved since the last one. Keyed on identity and on the saved flag —
    // bookmarking starts the watch — and the body is read through a ref so a
    // re-render that hands down the same text as a new object does not post
    // it again. The check sends the full text on purpose: an earlier version
    // sent only norma_data, so a changed article was never detected.
    // The watch key (buildItemKey) carries no version segment, so only the
    // current text may be registered: a historical or "originale" view of a
    // bookmarked article would otherwise read as a change and overwrite the
    // stored text with the old one — a false alert on the way in and another
    // on the way back to vigente.
    const isCurrentText = !versionInfo?.isHistorical
        && !readOnly
        && (norma_data.versione ?? 'vigente') === 'vigente'
        && !norma_data.data_versione;
    const latestSnapshotRef = useRef({ norma_data, article_text });
    useEffect(() => {
        latestSnapshotRef.current = { norma_data, article_text };
    });
    useEffect(() => {
        if (!itemKey || !isSavedArticle || !isCurrentText || !isAuthenticated()) return;
        const snapshot = latestSnapshotRef.current;
        notificationService.checkNorma(itemKey, {
            norma_data: snapshot.norma_data,
            article_text: snapshot.article_text || '',
        })
            .then(result => {
                if (result.changed) {
                    setToastMessage({ text: 'Questa norma salvata è cambiata dall’ultima consultazione', type: 'info' });
                }
            })
            .catch(error => console.debug('Norma change check unavailable:', error));
    }, [itemKey, isSavedArticle, isCurrentText]);

    useEffect(() => {
        if (!toastMessage) return;
        const timeout = setTimeout(() => setToastMessage(null), toastMessage.link || toastMessage.long ? 6000 : 3000);
        return () => clearTimeout(timeout);
    }, [toastMessage]);

    // Toggle a `highlights-hidden` class on the article body so CSS can
    // make `.highlight-mark` spans transparent without rebuilding the
    // markup. This way nothing is lost — re-toggling restores the colors.
    useEffect(() => {
        const container = contentRef.current;
        if (!container) return;
        container.classList.toggle('highlights-hidden', highlightsHidden);
    }, [highlightsHidden]);

    const quickNormParams = useMemo(
        () => quickNormParamsOf(norma_data),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the fields it reads, not the object
        [norma_data.tipo_atto, norma_data.numero_atto, norma_data.data, norma_data.numero_articolo, norma_data.allegato],
    );

    const isPinnedQuick = isQuickNorm(quickNormParams);

    const handleToggleQuickNorm = () => {
        if (readOnly) return;
        if (isPinnedQuick) {
            removeQuickNormByParams(quickNormParams);
            publishMerltEvent({
                interaction_type: MERLT_EVENT_TYPES.bookmarkDeleted,
                article_urn: norma_data.urn,
                metadata: { source: 'quick_norm', params: quickNormParams },
            });
            showToast('Rimosso dalle norme rapide', 'info');
            return;
        }
        const label = shortNorm(norma_data);
        addQuickNorm(label, quickNormParams);
        publishMerltEvent({
            interaction_type: MERLT_EVENT_TYPES.bookmarkCreated,
            article_urn: norma_data.urn,
            metadata: { source: 'quick_norm', label, params: quickNormParams },
        });
        showToast('Aggiunto alle norme rapide', 'success');
    };

    const bookmarkBusy = useRef(false);
    const handleToggleBookmark = async () => {
        if (readOnly || bookmarkBusy.current) return;
        bookmarkBusy.current = true;
        const done = isSavedArticle ? await removeBookmark(itemKey) : await addBookmark(norma_data);
        bookmarkBusy.current = false;
        if (!done) showToast(isSavedArticle ? 'Non riesco a togliere il segnalibro. Riprova.' : 'Non riesco a salvare il segnalibro. Riprova.', 'error');
        else if (isSavedArticle) showToast('Tolto dai segnalibri: note ed evidenziazioni restano', 'info');
        else showToast('Aggiunto ai segnalibri', 'success');
    };

    const handleAdvancedCopy = async (options: CopyOptions) => {
        if (!display.canCopyOrSave) {
            showToast(display.copyBlockedReason ?? '', 'info');
            return;
        }
        try {
            let textToCopy = '';

            if (options.includeText) {
                const plainText = (article_text || '').replace(/<[^>]+>/g, '').replace(/\n/g, ' ');
                textToCopy += plainText;
            }

            if (options.includeCitation) {
                // Every copy starts with its citation: a past text's version, or the text in force (D8).
                textToCopy = withCitation(textToCopy, citationNow(), unversionedCitation(norma_data, todayInRome()));
            }

            if (options.includeNotes && !readOnly && allPanelAnnotations.length > 0) {
                textToCopy += `\n\nNote personali:\n${allPanelAnnotations.map((n, i) => `${i + 1}. ${n.text}`).join('\n')}`;
            }

            if (options.includeHighlights && !readOnly && allPanelHighlights.length > 0) {
                textToCopy += `\n\nEvidenziazioni:\n${allPanelHighlights.map((h, i) => `${i + 1}. "${h.text}"`).join('\n')}`;
            }

            await navigator.clipboard.writeText(textToCopy);
            showToast('Contenuto copiato negli appunti', 'success');
        } catch {
            showToast('Errore durante la copia', 'error');
        }
    };

    const handleMobileCopy = async () => {
        if (!display.canCopyOrSave) {
            showToast(display.copyBlockedReason ?? '', 'info');
            return;
        }
        try {
            const plainText = (article_text || '').replace(/<[^>]+>/g, '').replace(/\n/g, ' ');
            await navigator.clipboard.writeText(withCitation(plainText, citationNow(), unversionedCitation(norma_data, todayInRome())));
            showToast('Testo copiato', 'success');
        } catch {
            showToast('Errore durante la copia', 'error');
        }
    };

    const articleSlug = () =>
        slugify(`${norma_data.tipo_atto}-art-${articleNumberLabel(norma_data)}`) || 'articolo';

    const handleExportNotesTxt = () => {
        if (allPanelAnnotations.length === 0) {
            showToast('Nessuna nota da esportare', 'info');
            return;
        }
        downloadTxt(notesTxt(citeNorm(norma_data), allPanelAnnotations), `note-${articleSlug()}`);
        showToast(`Esportate ${allPanelAnnotations.length} note`, 'success');
    };

    const handleExportHighlightsTxt = () => {
        if (allPanelHighlights.length === 0) {
            showToast('Nessuna evidenziazione da esportare', 'info');
            return;
        }
        downloadTxt(highlightsTxt(citeNorm(norma_data), allPanelHighlights), `evidenziazioni-${articleSlug()}`);
        showToast(`Esportate ${allPanelHighlights.length} evidenziazioni`, 'success');
    };

    const handleShareLink = async () => {
        try {
            const shareUrl = buildSearchDeepLink(searchParamsOfArticle(norma_data), uniqueArticleId);
            await navigator.clipboard.writeText(shareUrl);
            showToast('Link copiato negli appunti', 'success');
        } catch {
            showToast('Errore durante la copia del link', 'error');
        }
    };

    // «Copia link Normattiva»: the address the API returned, with its version marker; a past
    // text's link reads as its version, as «Copia citazione» says it.
    const copyLink = async () => {
        if (!display.canCopyOrSave) {
            showToast(display.copyBlockedReason ?? '', 'info');
            return;
        }
        const pinDay = linkPinDay(norma_data, display.citeAs ?? data.validity, todayInRome(), versionInfo?.requestedDate);
        const link = normLink(norma_data, citationNow(), pinDay);
        if (!link) return;
        try {
            await copyNormLink(link);
            showToast(normLinkToast(link), 'success');
        } catch {
            showToast('Errore durante la copia del link', 'error');
        }
    };
    const handleCopyLink = normLink(norma_data, null) ? copyLink : undefined;

    // Handler for SelectionPopup copy action. The popup stays on a text that may
    // not be copied (a reading), so the table is asked here, and the click says why.
    const handlePopupCopy = async (text: string) => {
        if (!display.canCopyOrSave) {
            showToast(display.copyBlockedReason ?? '', 'info');
            return;
        }
        try {
            await navigator.clipboard.writeText(withCitation(text, citationNow(), unversionedCitation(norma_data, todayInRome())));
            showToast('Testo copiato con citazione', 'success');
        } catch {
            showToast('Errore durante la copia', 'error');
        }
    };

    // Loop β #2, surface=article_xref, feedbackType=missed: "Segnala come
    // citazione" from the selection popup. Only wired for full-consent
    // contributors (the prop stays undefined otherwise, so the popup hides the
    // action); SelectionPopup / ArticleBody stay free of MERL-T imports.
    const handlePopupReportCitation = (text: string, startOffset: number, rect: { x: number; y: number; width: number; height: number }) => {
        if (text.length > MISSED_SELECTION_MAX) {
            showToast(`Seleziona solo il riferimento normativo (al massimo ${MISSED_SELECTION_MAX} caratteri).`, 'info');
            return;
        }
        setMissedCitation({ text, startOffset, rect });
    };

    const submitMissedCitation = (reference: NerReference) => {
        if (!missedCitation) return;
        const payload = buildMissedNerPayload({
            articleUrn: norma_data.urn,
            articleText: article_text || '',
            selectedText: missedCitation.text,
            startOffset: missedCitation.startOffset,
            actType: reference.actType,
            article: reference.article,
        });
        setMissedCitation(null);
        void sendNerFeedback(payload)
            .then(() => showToast('Segnalazione inviata. Grazie.', 'success'))
            .catch((err) => {
                console.error('NER missed-citation feedback failed:', err);
                showToast('Segnalazione non registrata. Riprova.', 'error');
            });
    };

    const handleCompare = () => {
        const label = `${shortNorm(norma_data)}${versionTabSuffix({ version: norma_data.versione, versionDate: norma_data.data_versione })}`;
        openCompareWithArticle({
            article: data,
            sourceNorma: {
                tipo_atto: norma_data.tipo_atto,
                numero_atto: norma_data.numero_atto,
                data: norma_data.data,
            },
            label,
        });
        const state = getCompareState();
        if (state.leftArticle && !state.rightArticle) {
            showToast('Articolo aggiunto. Seleziona un altro articolo per completare il confronto.', 'info');
        } else if (state.isOpen && state.leftArticle && state.rightArticle) {
            showToast('Confronto pronto!', 'success');
        }
    };

    const handleTextAtDate = (choice: TextAtDateChoice) => {
        closeSpace('date');
        showToast(
            choice.kind === 'original' ? 'Ricerca del testo originale' : `Ricerca del testo al ${formatDateForDisplay(choice.date)}`,
            'info',
        );
        search(buildTextAtDateParams(norma_data, choice));
    };

    const handleBannerAction = async (action: BannerAction) => {
        switch (action) {
            case 'go_current':
                search(quickNormParams);
                break;
            case 'pick_date':
                openSpace('date');
                break;
            case 'open_next_day':
                if (display.banner?.nextDay) {
                    search(buildTextAtDateParams(norma_data, { kind: 'date', date: display.banner.nextDay }));
                }
                break;
            case 'copy_link':
                await handleCopyLink?.();
                break;
            case 'copy_citation': {
                const citation = citationNow();
                if (!citation) return;
                try {
                    await navigator.clipboard.writeText(citation.long);
                    showToast('Citazione copiata', 'success');
                } catch {
                    showToast('Errore durante la copia', 'error');
                }
                break;
            }
        }
    };

    // The structure (heading, rubric, commi, items, Normattiva's modifications
    // and update notes) is read once per text; the shared useArticleMarkers
    // hook renders it with the highlights and note anchors (the dossier reader
    // and Study Mode use the same pair). Citation wrapping is article-specific
    // and happens after.
    const structure = useMemo(() => parseArticleStructure(article_text || ''), [article_text]);
    // A past text carries none of the reader's marks (see `display`).
    // What an application proposed on the dossier entry (D7b): drawn with the reader's marks, never in their copies or
    // exports (`allPanelHighlights`). Its glosses (D8) are counted on the signs and shown beside the text, never drawn in it.
    const {
        highlights: proposalHighlights, glosses, glossAnchors, actions: proposalActions, moving, saveMove, cancelMove,
    } = useEntryProposals(dossierItemId, itemKey, uniqueArticleId, readOnly);
    const withProposals = useMemo(
        () => (proposalHighlights.length ? [...articleHighlights, ...proposalHighlights] : articleHighlights),
        [articleHighlights, proposalHighlights],
    );
    const shownHighlights = readOnly ? NO_HIGHLIGHTS : withProposals;
    const shownAnnotations = readOnly ? NO_ANNOTATIONS : itemAnnotations;
    const shownThreads = readOnly ? NO_THREADS : locatedThreads;
    // The citations as citex read them (G-626, G-627): the update notes' or, when the core says its fingerprint is of
    // the whole text, the article's own (T204). The parser's links stand until they come, and whenever they do not.
    const citationSpans = useCitationSpans(data.article_text_sha256, norma_data, data.article_text_surface ?? 'note');
    const noteCitations = useMemo(
        () => citationMarks(article_text || '', structure.updates?.start ?? null, citationSpans, norma_data),
        [article_text, structure, citationSpans, norma_data],
    );
    const droppedSpans = noteCitations?.dropped ?? 0;
    useEffect(() => {
        if (droppedSpans > 0) console.warn('[citations] spans whose text is not at their offsets, dropped:', droppedSpans);
    }, [droppedSpans]);
    const markedHtml = useArticleMarkers({
        rawText: article_text || '',
        highlights: shownHighlights,
        annotations: shownAnnotations,
        structure,
        signs: !readOnly,
        threads: shownThreads,
        focusedThreadId: readOnly ? null : focusedThreadId,
        glosses: glossAnchors,
        citations: noteCitations?.marks,
        commi: data.commi,
    });
    // What each block's sign counts, for the popover it opens (the renderer
    // derives the signs from the same inputs, through the same module).
    const blockGroups = useMemo(
        () => groupAnnotationsByBlock(article_text || '', structure, shownHighlights, shownAnnotations, shownThreads, glossAnchors),
        [article_text, structure, shownHighlights, shownAnnotations, shownThreads, glossAnchors],
    );
    // A gloss whose words are in no block, and a proposal whose words no longer land: listed under the text, with their
    // actions (D7b), as in the dossier's reader.
    const lostGlosses = useMemo(() => {
        if (glosses.length === 0) return glosses;
        const shown = new Set(blockGroups.flatMap((g) => g.glosses.map((a) => a.id)));
        return glosses.filter((g) => !shown.has(g.id));
    }, [glosses, blockGroups]);
    const lostProposals = useMemo(
        () => highlightsWithoutSign(proposalHighlights, blockGroups).filter(isProposalMark),
        [proposalHighlights, blockGroups],
    );
    // Highlights no sign can reach — those of a sub-section no longer shown (Brocardi's, D-078),
    // and those whose text changed — keep a list of their own, so they can still be removed.
    const looseHighlights = useMemo(
        () => (readOnly ? NO_HIGHLIGHTS : highlightsWithoutSign(allPanelHighlights, blockGroups)),
        [readOnly, allPanelHighlights, blockGroups],
    );

    // The norms the text cites are linked first; the decisions (Normattiva's update notes cite the
    // Corte costituzionale) take what the norm links leave. With citex's answer for the whole text every norm link is
    // already drawn (the parser fills what citex missed, in `citationMarks`): the parser's own pass does not run.
    const processedContent = useMemo(() => {
        const normLinked = noteCitations?.whole ? markedHtml
            : (noteCitations ? wrapCitationsBeforeNotes : wrapCitationsInHtml)(markedHtml, norma_data);
        return wrapDecisionCitationsInHtml(normLinked);
    }, [markedHtml, norma_data, noteCitations]);

    // "(119)" references open their AGGIORNAMENTO note; the notes at the bottom
    // fold; an annotation sign opens its block's notes and highlights.
    const { updatesOpen, openNote, closeNote, openBlock, blockAll, closeBlock, openBlockAt } = useArticleTextInteractions(contentRef, itemKey, {
        contentKey: processedContent,
        updatesOpenByDefault: display.updateNotesOpen,
    });
    const openGroup = openBlock === null ? undefined : blockGroups[openBlock];
    // The notes and the discussions beside the text, as a word processor's comments (A4 §6): a sign's press goes to its
    // block's first card there, else to the block's sheet; a note's wavy words to its card, else to that sheet.
    const marginRef = useRef<AnnotationMarginHandle>(null);
    const [marginShown, setMarginShown] = useState(false);
    const { shownId: shownGlossId, show: showGloss, hide: hideGloss } = useGlossPassage(textRootRef, plainArticle, glossAnchors, processedContent);
    const showGlossPassage = useCallback(
        (id: string, show: boolean) => (show ? showGloss(id) : hideGloss(id)),
        [showGloss, hideGloss],
    );
    // The glosses at the margin (LC74): beside the text where the card can widen, in the notes' column where that is
    // already there, else under the text. One margin per article, opened on its own.
    const articleRootRef = useRef<HTMLDivElement>(null);
    // «A margine» (R4, G-811): what explains the text — its case law, the norms it cites, glosses, notes, the update
    // notes, the study cards, its version — is one column of voices (`MarginVoice`). In the table's own reader it stands
    // beside the text from 1100 px of window (`MARGIN_BESIDE_QUERY`), where the reader can close it with its switch or
    // ⌘.; below that it comes under the text, its voices closed (G-740). A window beside has no room of its own: the
    // row's shared place (`windowPanel`), drawn there by the active window only. The phone's full-screen reader (a
    // window with no such place) has none, and keeps its spaces under the bar.
    const variante = useVariante();
    const desktop = useIsDesktop();
    const wide = useMediaQuery(MARGIN_BESIDE_QUERY);
    // «Lettura pulita»: the act's one row of commands is this article's first line (`actHeadSlots`), and its sheet is
    // the page that has room for the margin beside the text. A reader in a narrower place (a row of a dossier's
    // «Fonti») keeps the margin under the text. Known at the first draw: a place measured after it would open every
    // voice a moment later, and move the page with them.
    const headSlots = useActHeadSlots();
    const [panelClosed, setPanelClosed] = usePanelClosed();
    const windowPanel = useWindowPanel();
    const panelHost = isBeside && variante === 'b' && desktop ? windowPanel?.host ?? null : null;
    const activeWindow = panelHost !== null && windowPanel?.activeId === (readingOrigin?.tabId ?? tabId);
    // Where the margin is drawn: the «lettura pulita»'s sheet, a phone's reader, a window with the row's shared place.
    // A dossier's reading on a computer keeps its own page (the bar's lists, the glosses beside the words): not yet.
    const marginPanel = variante === 'b' && (isBeside ? panelHost !== null : headSlots !== null || !desktop);
    // Beside the text and the reader's to close: the sheet on a wide window.
    const marginBeside = marginPanel && !isBeside && desktop && wide && headSlots !== null;
    // A window of the table (variant B, a computer): its margin is the row's shared panel, which the same switch closes
    // and opens (Guglielmo, 17/12: the article's margin beside a decision takes room the decision wants).
    const windowMargin = isBeside && variante === 'b' && desktop && windowPanel?.room === true;
    const fullText = useAppStore((s) => s.settings.textWidth === 'full');
    const marginSwitch = marginBeside || windowMargin;
    // In sight beside the text (or in a window's shared place): there a note is written, and a sign's notes are read,
    // in the margin. Under the text the margin is a screen away: the note's editor and the block's sheet stay where
    // the words are, as they were.
    const marginAtSide = marginBeside || (isBeside && marginPanel);
    const voices = useMarginVoices(isBeside || marginBeside);
    const toggleVoice = voices.toggle;
    /** A voice asked for from elsewhere (a sign in the text, a tool, an entry of «⋯»): open, in view, its column there. */
    const revealVoice = useCallback((id: string) => {
        toggleVoice(id, true);
        if (marginSwitch) setPanelClosed(false);
        requestAnimationFrame(() => {
            (panelHost ?? articleRootRef.current)?.querySelector<HTMLElement>(`[data-margin-voice="${id}"]`)?.scrollIntoView({ block: 'nearest' });
        });
        // `setPanelClosed` only sets the shared state: the one of this render is as good as any.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [toggleVoice, marginSwitch, panelHost]);
    /** The column closed and opened again (the bar's switch, ⌘.). Closed with the focus inside it (a note being
     *  written, which stays), the focus goes to the switch: never to the page. */
    const toggleMargin = () => {
        const root = articleRootRef.current;
        // The column is the window's shared panel when it has one, else the aside in the reader.
        const column = panelHost ?? root?.querySelector('aside[data-panel]');
        const inside = !panelClosed && !!column?.contains(document.activeElement);
        setPanelClosed(!panelClosed);
        if (inside) root?.querySelector<HTMLElement>('[data-margin-switch]')?.focus({ preventScroll: true });
    };
    useMarginShortcut(marginSwitch, toggleMargin);
    // «Giurisprudenza»: the voice says what there is and opens the whole index under the text, in the text's column.
    // Opened or closed from either place, it is remembered for the host, as the section remembers itself.
    const [caseLawOpen, setCaseLawOpenState] = useState(() => caseLawLeftOpen(originTabId ?? tabId));
    const setCaseLawOpen = useCallback((open: boolean) => {
        setCaseLawOpenState(open);
        rememberCaseLawOpen(originTabId ?? tabId, open);
    }, [originTabId, tabId]);
    const hostBar = headSlots?.hostBar;
    useLayoutEffect(() => {
        if (!hostBar) return undefined;
        hostBar(true);
        return () => hostBar(false);
    }, [hostBar]);
    // A day the article did not exist on: its notice stands where the text was, and the row that was read may have gone
    // with the command pressed (a practice's row replaced by the answer). The focus the page was left with goes to the
    // notice, never to BODY (LC139).
    const stateRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const active = document.activeElement;
        if (!display.textVisible && (active === null || active === document.body)) stateRef.current?.focus({ preventScroll: true });
    }, [display.textVisible, data]);
    // As the side panel was: an article with an id, not a past text (a notice in place of the text keeps its glosses).
    const glossesEnabled = Boolean(discussionAnchor.articleId) && !readOnly;
    const [glossCount, setGlossCount] = useState(0);
    const [marginContent, setMarginContent] = useState(false);
    const glossMargin = useGlossMargin({ open: discussion.open && glossesEnabled, rootRef: articleRootRef, columnShown: marginShown, marginContent, forceBelow: marginPanel });
    const glossBeside = glossMargin.shown && glossMargin.placement === 'beside';
    const closeGlosses = discussion.panelProps.onClose;
    // Closed from inside (its «Chiudi», Esc): the focus goes back to the button that opened it, the one on screen.
    const closeGlossMargin = useCallback(() => {
        const root = articleRootRef.current;
        const inside = !!root && !!glossMargin.host?.contains(document.activeElement);
        closeGlosses();
        if (!inside || !root) return;
        const button = [...root.querySelectorAll<HTMLElement>('[data-glosses-button]')].find((b) => b.getClientRects().length > 0);
        button?.focus({ preventScroll: true });
    }, [closeGlosses, glossMargin.host]);
    // A sign pressed with the glosses in the notes' column (LC90): the gloss on its passage is chosen there, its words lit,
    // and the focus goes to it; a block with no gloss on a passage opens its sheet.
    const openThread = discussion.openThread;
    const chooseGlossFromText = (keys: readonly string[]) => {
        const id = keys.find((key) => key.startsWith('thread:'))?.slice('thread:'.length);
        if (!id) return false;
        openThread(id);
        requestAnimationFrame(() => document.getElementById(`article-thread-${id}`)?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }));
        return true;
    };
    const sheetOpen = useSignTarget({ openBlock, blockAll, group: openGroup, marginShown, marginRef, closeBlock, openBlockAt });
    const openNoteBeside = useNoteOpener(marginRef, openBlockAt);
    useInlineNoteAnchors(contentRef, itemAnnotations, openNoteBeside);

    // Citation hover and click: a click jumps within the same act or opens a search, recording the
    // way back from this block first.
    const citationOrigin = useMemo(() => (originTabId && originBlockId
        ? {
            tabId: originTabId,
            blockId: originBlockId,
            articleId: uniqueArticleIdFromNorma(norma_data),
            ...(originArticleKey ? { articleKey: originArticleKey } : {}),
            label: shortNorm(norma_data),
        }
        : undefined), [originTabId, originBlockId, originArticleKey, norma_data]);
    const openCitation = useCallback((parsed: ParsedCitationData) => {
        // Navigate within same norma if possible
        if (parsed.act_type === norma_data.tipo_atto && parsed.act_number === norma_data.numero_atto) {
            onCrossReferenceNavigate?.(parsed.article, norma_data);
        } else {
            // Open in new search
            search({
                act_type: parsed.act_type,
                act_number: parsed.act_number || '',
                date: parsed.date || '',
                article: parsed.article,
                version: 'vigente',
            });
        }
    }, [onCrossReferenceNavigate, norma_data, search]);
    const decisionLinks = useDecisionLinks({ besideId: originTabId ?? tabId });
    const citationLinks = useCitationLinks(contentRef, {
        onOpen: onCrossReferenceNavigate ? openCitation : undefined,
        origin: citationOrigin,
        showPreview,
        hidePreview,
        decisions: decisionLinks.links,
    });
    // A selection with the pointer takes whole words and whole citations, as the highlighter does (12/12).
    useWholeWordSelection(contentRef);

    // «Sul tema dell'articolo» searches the Cassazione by the rubric, when the text has one:
    // not a notice the source served in its place (an article that did not exist yet, one repealed or
    // suppressed, an omission), whether or not the source's page said what the text is (`validity`).
    const rubric = useMemo(() => {
        if (!display.textVisible || data.validity?.state === 'abrogated') return null;
        const text = getRubricText(article_text || '', structure);
        return text && !isNotice(text) ? text : null;
    }, [display.textVisible, data.validity?.state, article_text, structure]);

    // A note asked for from ⌘K or the Cronologia (G-877): its passage in view and lit, or «Le tue note» with it.
    useAskedNote({
        enabled: !readOnly && display.textVisible,
        notes: allPanelAnnotations,
        highlights: allPanelHighlights,
        articleId: uniqueArticleId,
        plain: plainArticle,
        contentRef,
        textRef: textRootRef,
        isHere: (wireKey) => isOnArticle(wireKey, norma_data),
        showHighlights: () => setHighlightsHidden(false),
        openNotes: (id) => {
            if (marginPanel) revealVoice('notes');
            else openSpace('notes');
            showNoteCard(() => panelHost ?? articleRootRef.current, id);
        },
        say: (text) => setToastMessage({ text, type: 'info', long: true }),
    });
    // A gloss opened from the text (a sign, «Discuti», the tool) brings its voice: open, in view, the column there.
    const glossesOpen = discussion.open && glossesEnabled;
    useEffect(() => {
        if (glossesOpen && marginPanel) revealVoice('glosses');
    }, [glossesOpen, marginPanel, revealVoice]);
    // An address that asks this article's glosses (`?voce=glosse`, the app's «Vedi tutta la discussione», T188): they
    // open once, when the article is there to read; the reader closes them as any other time.
    const [glossesAsked] = useState(() => typeof window !== 'undefined' && addressAsksGlosses(window.location.search, norma_data));
    const glossesAskedDone = useRef(false);
    const toggleDiscussion = discussion.toggle;
    useEffect(() => {
        if (!glossesAsked || glossesAskedDone.current || !glossesEnabled || !display.textVisible) return;
        glossesAskedDone.current = true;
        if (!discussion.open) toggleDiscussion();
        // Asked once: the address keeps the article, not the request (a reload or «indietro» reopens the reading).
        const url = new URL(window.location.href);
        url.searchParams.delete(VOICE_PARAM);
        window.history.replaceState(window.history.state, '', url);
    }, [glossesAsked, glossesEnabled, display.textVisible, discussion.open, toggleDiscussion]);
    // Luca 27-11: with «A margine», a passage with notes (and no gloss or thread) pressed in the text opens them in
    // the margin's «Le tue note», the first one in view and focused, not in a box over the text that repeats the margin.
    const notesToPanel = Boolean(marginAtSide && sheetOpen && openGroup && openGroup.notes.length > 0
        && openGroup.threads.length === 0 && openGroup.glosses.length === 0);
    const firstNoteId = notesToPanel ? openGroup?.notes[0]?.id : undefined;
    useEffect(() => {
        if (!firstNoteId) return;
        closeBlock();
        revealVoice('notes');
        requestAnimationFrame(() => {
            const card = (panelHost ?? articleRootRef.current)?.querySelector<HTMLElement>(`[data-panel] [data-note-id="${CSS.escape(firstNoteId)}"]`);
            card?.scrollIntoView({ block: 'nearest' });
            card?.focus({ preventScroll: true });
        });
    }, [firstNoteId, closeBlock, panelHost, revealVoice]);
    // A block that holds glosses only (no note, no highlight): its sign does not open a box over the text, it opens the gloss in
    // the margin's «Glosse», the whole discussion expanded and its words lit, with «Apri nella Community» in it. A block that
    // also holds notes or highlights keeps its sheet, which lists everything of it.
    const threadsToPanel = Boolean(marginAtSide && glossesEnabled && sheetOpen && openGroup && openGroup.threads.length > 0
        && openGroup.notes.length === 0 && openGroup.highlights.length === 0 && openGroup.glosses.length === 0);
    const firstThreadId = threadsToPanel ? openGroup?.threads[0]?.id : undefined;
    useEffect(() => {
        if (!firstThreadId) return;
        closeBlock();
        setPanelClosed(false);
        // `openThread` only sets state: the one of the render the sign was pressed in is as good as any.
        openThread(firstThreadId);
        requestAnimationFrame(() => document.getElementById(`article-thread-${firstThreadId}`)?.scrollIntoView({ block: 'nearest' }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    }, [firstThreadId, closeBlock]);
    // In the margin the notes are a voice, drawn even while it is closed (a note half written stays): «on screen» is the
    // voice open and its column there.
    const notesOpen = marginPanel ? voices.isOpen('notes') && !(marginSwitch && panelClosed) : space === 'notes';
    // The highlights' own space (show or hide them, export): under the bar, wherever the reader is.
    const highlightsOpen = space === 'highlights';
    // The words a note or a gloss is being written on stay marked while its editor is on screen (the selection is gone): the
    // gloss's while the discussion is open, the note's while «Note» is shown or the margin's composer is open; a voice
    // closed, a space closed, and the mark goes with the editor it belonged to.
    const gloss = discussion.open ? discussion.panelProps.draft?.passage : undefined;
    const noteShown = notesOpen || (!marginAtSide && composerRect != null);
    useComposingMark(
        textRootRef,
        plainArticle,
        noteAnchor && noteShown ? { start: noteAnchor.startOffset, text: noteAnchor.anchorText } : gloss ? { start: gloss.start, text: gloss.quote } : null,
        processedContent,
    );
    const notesSpace = (
        <NotesPeekPanel
            isOpen={marginPanel || notesOpen}
            emptyText={marginPanel ? 'Nessuna. Seleziona un passo e premi Nota: la vedi solo tu.' : undefined}
            annotations={allPanelAnnotations}
            articleLabel={shortNorm(norma_data)}
            // Under the text the voice writes free notes only: a note on a passage is written where its words are
            // (`AnnotationMargin`'s editor), and one passage never has two editors.
            noteAnchor={marginPanel && !marginAtSide ? null : noteAnchor}
            onClose={() => closeSpace('notes')}
            onAddNote={handleAddNote}
            onUpdateNote={updateAnnotation}
            onRemoveNote={removeAnnotation}
            onClearAnchor={clearAnchor}
            onOpenStudyMode={readOnly || isBeside ? undefined : onOpenStudyMode}
            onExportTxt={handleExportNotesTxt}
            // Beside the text a note started from the text is written in «Le tue note»: its field takes the caret.
            focusOnAnchor={marginAtSide}
            onGoToNote={marginPanel ? (id) => { if (contentRef.current) revealAnnotation(contentRef.current, { kind: 'note', id }); } : undefined}
        />
    );
    const highlightsSpace = (
        <HighlightsActionsPicker
            isOpen={highlightsOpen}
            highlightsCount={allPanelHighlights.length}
            highlightsHidden={highlightsHidden}
            onClose={() => closeSpace('highlights')}
            onToggleVisibility={() => setHighlightsHidden(v => !v)}
            onExportTxt={handleExportHighlightsTxt}
        />
    );
    // «Giurisprudenza»: the Massimario's reviews, the Cassazione asked as it opens and the rubric's topic in it. It stays
    // on a past text. The whole index is under the text, in the text's column: with «A margine» its voice opens it. In a
    // window beside, where the margin is the row's narrow shared place, the index takes the text's place in the window,
    // with the way back to the article (Guglielmo, 17/12: «io voglio poter nascondere questo box!»); the voice keeps the
    // first three, as on the page.
    // In a window the index opens only by a gesture of this reading, never remembered: a window opened again shows its
    // text. Where the text was is kept, and the way back lands the focus on the voice that opened it (never the page).
    const windowIndexHost = marginPanel && isBeside;
    const [windowIndexOpen, setWindowIndexOpen] = useState(false);
    const indexInWindow = windowIndexHost && windowIndexOpen;
    const textScrollTop = useRef<number | null>(null);
    const openIndexInWindow = () => {
        textScrollTop.current = articleRootRef.current ? scrollParentOf(articleRootRef.current)?.scrollTop ?? null : null;
        setWindowIndexOpen(true);
        requestAnimationFrame(() => {
            // Only the window scrolls (gotcha 34: `scrollIntoView` moves the row and the page too).
            const block = articleRootRef.current?.querySelector<HTMLElement>('[data-caselaw-window]');
            const scroller = block ? scrollParentOf(block) : null;
            if (block && scroller) scroller.scrollTop += block.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
            articleRootRef.current?.querySelector<HTMLElement>('[data-caselaw-window] [data-spike-caselaw] button')?.focus({ preventScroll: true });
        });
    };
    const closeIndexInWindow = (then?: () => void) => {
        setWindowIndexOpen(false);
        requestAnimationFrame(() => {
            const scroller = articleRootRef.current ? scrollParentOf(articleRootRef.current) : null;
            if (scroller && textScrollTop.current !== null) scroller.scrollTop = textScrollTop.current;
            if (then) {
                then();
                return;
            }
            // The voice's command in the shared panel, opened if the reader had closed it; the panel closed: the window.
            if (panelHost && !panelClosed && !voices.isOpen('caselaw')) toggleVoice('caselaw', true);
            requestAnimationFrame(() => {
                const action = panelHost && !panelClosed ? panelHost.querySelector<HTMLElement>('[data-margin-voice="caselaw"] [data-voice-action]') : null;
                (action ?? articleRootRef.current?.closest<HTMLElement>('[data-window-id]') ?? articleRootRef.current)?.focus({ preventScroll: true });
            });
        });
    };
    const caseLaw = (
        <CaseLawSection
            norma={norma_data}
            topic={rubric}
            articleUrn={norma_data.urn}
            tabId={originTabId ?? tabId}
            backEntry={decisionBackEntry}
            open={marginPanel ? (isBeside ? windowIndexOpen : caseLawOpen) : undefined}
            onOpenChange={(open) => {
                if (windowIndexHost) {
                    if (open) openIndexInWindow();
                    else closeIndexInWindow();
                    return;
                }
                setCaseLawOpen(open);
                // Closed from its own heading, the section is no longer drawn: the focus goes to the voice that opens
                // it, never to the page.
                if (!open && marginPanel) {
                    // The column closed by the reader: its switch. Else the voice's own command, the voice opened if
                    // the reader had closed it meanwhile (as a rule it is open: the command that opened the index is in it).
                    const hidden = marginBeside && panelClosed;
                    if (!hidden && !voices.isOpen('caselaw')) toggleVoice('caselaw', true);
                    const target = hidden ? '[data-margin-switch]' : '[data-margin-voice="caselaw"] [data-voice-action]';
                    requestAnimationFrame(() => articleRootRef.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true }));
                }
            }}
        />
    );
    const openCaseLaw = () => {
        if (windowIndexHost) {
            openIndexInWindow();
            return;
        }
        setCaseLawOpen(true);
        requestAnimationFrame(() => articleRootRef.current?.querySelector<HTMLElement>('[data-spike-caselaw] button')?.focus());
    };
    // «Rinvii ad altri atti»: the norms of other acts the text cites, read with the matcher that draws its links.
    // With citex's answer for the whole text the links are the marks': the list is made of them, so each entry finds its link.
    const references = useMemo(
        () => (noteCitations?.whole
            ? crossActReferencesOfLinks(noteCitations.links, norma_data, structure.updates?.start ?? null)
            : crossActReferences(markedHtml, norma_data)),
        [markedHtml, norma_data, noteCitations, structure],
    );
    const [allReferences, setAllReferences] = useState(false);
    /** The reference's first link in the text: in view, and lit for a moment (`vlx-flash`, as «Vai al passo»). */
    const scrollToReference = (key: string) => {
        const link = contentRef.current?.querySelector<HTMLElement>(`.citation-hover[data-cache-key="${CSS.escape(key)}"]`);
        if (!link) return;
        link.scrollIntoView({ block: 'center' });
        link.classList.add('vlx-flash');
        window.setTimeout(() => link.classList.remove('vlx-flash'), 1600);
    };
    // The index in the text's place: the text back first.
    const goToReference = (key: string) => (indexInWindow ? closeIndexInWindow(() => scrollToReference(key)) : scrollToReference(key));
    // «Aggiornamenti»: Normattiva's notes, each by its call and its first words; whole, they are at the foot of the text.
    const updateNotes = useMemo(() => Object.keys(structure.notes).map((id) => ({
        id,
        words: getUpdateNoteParagraphs(article_text || '', structure.notes[id]).join(' ').replace(/\s+/g, ' ').trim(),
    })), [structure, article_text]);
    const scrollToUpdateNote = (id: string) => {
        const root = contentRef.current;
        // Folded, the notes open by their own command (`useArticleTextInteractions` holds the fold).
        if (!updatesOpen) root?.querySelector<HTMLElement>('.vlx-updates-toggle')?.click();
        requestAnimationFrame(() => {
            root?.querySelector<HTMLElement>(`.vlx-update-head[data-note-head="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
        });
    };
    const goToUpdateNote = (id: string) => (indexInWindow ? closeIndexInWindow(() => scrollToUpdateNote(id)) : scrollToUpdateNote(id));

    // «Testo alla data»: a space under the bar; beside the text it is the content of the panel's «Vigenza» (`ReaderSpace` in a tab).
    const textAtDate = (
        <TextAtDateDialog
            isOpen={space === 'date'}
            onClose={() => closeSpace('date')}
            onConfirm={handleTextAtDate}
            euAct={isEuropeanAct(norma_data.tipo_atto)}
            today={todayInRome()}
            initialDate={requestedDate}
        />
    );
    const sourceLink = url ? (
        // 44 px to tap on a phone (M1), the words as they were: the row's padding goes into the link there. With «A margine»
        // it is in its «Vigenza» (Luca 28-11).
        <div data-spike-source="" className={cn('mt-4 border-t border-slate-100 md:pt-3 dark:border-slate-800', marginPanel && 'mt-2 border-t-0 md:pt-0')}>
            <a
                href={url}
                target="_blank"
                rel="noreferrer"
                // In the margin's «Vigenza» at the size and on the edge of the lines above it (collaudo F28).
                className={cn('inline-flex min-h-[44px] items-center text-primary-600 dark:text-primary-400 hover:underline md:min-h-0',
                    marginPanel ? 'gap-1.5 text-sm' : 'gap-1 text-xs font-medium')}
            >
                <ExternalLink size={marginPanel ? 14 : 12} aria-hidden />
                {/* The source may be EUR-Lex too (Luca 27-11): the link says the source, not which site. */}
                Visualizza fonte ufficiale
            </a>
        </div>
    ) : null;
    // Learn is the web's (G-776): in the app the margin has no study cards.
    const learnHere = useFeaturePresence()('learn') === 'full';
    const cardsRow = (!isBeside || panelHost !== null) && (
        <ArticleCardsRow
            ref={cardsRowRef}
            norma={norma_data}
            articleText={article_text || ''}
            structure={structure}
            historical={cardsHistorical}
        />
    );

    // «A margine»: the voices, one under the other. Each says how much it holds; empty, how it is filled.
    const voice = (id: string) => ({ id, open: voices.isOpen(id), onToggle: (open: boolean) => toggleVoice(id, open) });
    const VOICE_LINK = 'text-left font-serif text-base leading-5 text-slate-900 underline decoration-slate-300 underline-offset-[3px] hover:decoration-current dark:text-slate-50 dark:decoration-slate-700';
    const margin = marginPanel && (
        <InTab.Provider value>
            <aside
                ref={setMarginColumn}
                data-panel=""
                data-margin={isBeside ? 'window' : marginBeside ? 'beside' : 'below'}
                aria-label="A margine dell’articolo"
                // Closed by the reader, it is drawn again by the bar's switch: its voices keep what they hold.
                hidden={marginBeside && panelClosed}
                className={cn(
                    'min-w-0 font-sans',
                    // Pinned under the bar and scrolling on its own: the text stays in sight while a voice is read. Its scroll
                    // draws no bar (Guglielmo on 1.83.0); while more lies under its foot, the last lines fade (`useMoreBelow`).
                    marginBeside && 'sticky top-14 max-h-[calc(100dvh-9.5rem)] overflow-y-auto overscroll-contain scroll-pb-12 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[more-below]:[mask-image:linear-gradient(to_bottom,black_calc(100%-3rem),transparent)] animate-in fade-in duration-(--dur-panel)',
                    !marginBeside && !isBeside && 'mt-7 border-t border-slate-300 dark:border-slate-700',
                )}
            >
                <MarginVoice {...voice('caselaw')} title="Giurisprudenza">
                    {(isBeside ? windowIndexOpen : caseLawOpen) ? (
                        <>
                            <p>{isBeside ? 'L’indice è aperto nella finestra, al posto del testo.' : 'L’indice è aperto sotto il testo, con i filtri.'}</p>
                            <Button type="button" variant="link" onClick={() => (windowIndexHost ? closeIndexInWindow() : setCaseLawOpen(false))} className="mt-1.5">Chiudi l’indice</Button>
                        </>
                    ) : (() => {
                        const searchFirst = (
                            <>
                                <p>
                                    {isEuropeanAct(norma_data.tipo_atto)
                                        ? 'Le decisioni della Corte di giustizia dell’Unione europea che citano l’articolo.'
                                        : 'Le massime della Corte costituzionale, le decisioni della Cassazione che citano l’articolo e le rassegne del Massimario.'}
                                </p>
                                <Button type="button" variant="secondary" size="sm" data-voice-action="" onClick={openCaseLaw} icon={<Search size={14} aria-hidden />} className="mt-2.5">
                                    Cerca le decisioni
                                </Button>
                            </>
                        );
                        // R3 (G-810): the first three decisions of the Cassazione after a second of reading, beside
                        // the text and on a past text alike; an act of the Union keeps the command (its courts' list
                        // is another search).
                        // the voice open and in sight: a closed column asks nothing
                        const active = voices.isOpen('caselaw') && !((marginBeside || isBeside) && panelClosed);
                        return isEuropeanAct(norma_data.tipo_atto) ? searchFirst : (
                            <>
                                <CaseLawPreview
                                    norma={norma_data}
                                    articleKey={norma_data.urn ?? itemKey}
                                    active={active}
                                    besideId={originTabId ?? tabId}
                                    backEntry={decisionBackEntry}
                                    onOpenAll={openCaseLaw}
                                    fallback={searchFirst}
                                />
                                {norma_data.urn && (
                                    <CorteCostMassimeVoice articleUrn={norma_data.urn} ruolo={massimeRole(norma_data.tipo_atto)} active={active} onOpen={openCaseLaw} />
                                )}
                            </>
                        );
                    })()}
                </MarginVoice>
                {references.length > 0 && (
                    <MarginVoice {...voice('references')} title="Rinvii ad altri atti" count={references.length}>
                        <ul>
                            {(allReferences ? references : references.slice(0, VOICE_LIST)).map((reference) => (
                                <li key={reference.key} className="flex items-baseline gap-2 py-1">
                                    {/* bare-button: a norm the text cites, a line of the list: it goes to its words in the text. */}
                                    <button type="button" onClick={() => goToReference(reference.key)} title="Vai al passo che lo cita" className={cn('min-w-0', VOICE_LINK)}>
                                        {reference.label}
                                    </button>
                                    {reference.count > 1 && (
                                        <span className="ml-auto whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400">{reference.count} volte</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                        {references.length > VOICE_LIST && !allReferences && (
                            <Button type="button" variant="link" onClick={() => setAllReferences(true)} className="mt-1.5">Tutti i {references.length}</Button>
                        )}
                    </MarginVoice>
                )}
                {glossesEnabled ? (
                    <MarginVoice {...voice('glosses')} title="Glosse" count={inApp && !glossCount ? undefined : glossCount}>
                        {/* Closed, the discussions say how they open; open, they are drawn here (`ArticleDiscussionPanel`). */}
                        {/* In the desktop app nobody has asked how many there are until the panel opens (G-679, D4): never «Nessuna». */}
                        {!glossesOpen && (glossCount > 0 || inApp
                            ? <Button type="button" variant="link" onClick={discussion.toggle}>Leggi le glosse</Button>
                            : <p>Nessuna. Seleziona un passo e premi <strong className="font-semibold text-slate-900 dark:text-slate-50">Glossa</strong>: è pubblica, nel Forum.</p>)}
                        <div ref={glossMargin.setBelowSlot} data-spike-gloss-slot="" />
                    </MarginVoice>
                ) : readOnly && (
                    <MarginVoice {...voice('glosses')} title="Glosse e note">
                        <p>Su un testo storico non si scrive: glosse e note stanno sul testo attuale.</p>
                    </MarginVoice>
                )}
                {!readOnly && (
                    <MarginVoice {...voice('notes')} title="Le tue note" count={allPanelAnnotations.length}>
                        {notesSpace}
                    </MarginVoice>
                )}
                {updateNotes.length > 0 && (
                    <MarginVoice {...voice('updates')} title="Aggiornamenti" count={updateNotes.length}>
                        <ul>
                            {updateNotes.slice(0, VOICE_LIST).map((note) => (
                                <li key={note.id} className="flex items-baseline gap-2 py-1">
                                    {/* bare-button: an update note's call, a line of the list: it goes to the note at the foot of the text. */}
                                    <button type="button" onClick={() => goToUpdateNote(note.id)} title="Vai alla nota" className={cn('shrink-0 tabular-nums', VOICE_LINK)}>
                                        {note.id}
                                    </button>
                                    {/* Two whole lines: the act that changed it, read without opening the note (Guglielmo, 16 Dec). */}
                                    <span className="line-clamp-2 min-w-0 italic" title={note.words}>{note.words}</span>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Le note di Normattiva, per intero in fondo al testo.</p>
                    </MarginVoice>
                )}
                {cardsRow && learnHere && cardsUrnOf(norma_data) !== undefined && (
                    <MarginVoice {...voice('cards')} title="Schede di studio">
                        {cardsRow}
                    </MarginVoice>
                )}
                <MarginVoice {...voice('vigenza')} title="Vigenza">
                    <div data-spike-vigenza="" className="flex flex-col items-start gap-2">
                        {display.chip ? <VersionStatusChip chip={display.chip} onClick={() => openSpace('date')} />
                            // An EU act: its dates as EUR-Lex lists them (CELLAR, collaudo F20), not a text's window.
                            : euLines.length > 0 ? (
                                <ul data-eu-dates="" aria-label="Date dell’atto (EUR-Lex)" className="space-y-1">
                                    {euLines.map((line) => <li key={line} className="flex items-start gap-1.5"><Clock size={14} aria-hidden className="mt-0.5 shrink-0" />{line}</li>)}
                                </ul>
                            )
                            : <p>La fonte non indica la vigenza di questo testo.</p>}
                        {namedAnnex(norma_data) && <p>Allegato {namedAnnex(norma_data)}</p>}
                        {space !== 'date' && (
                            // On the status's edge, as the source's link under it (collaudo F28): one column, one size.
                            <Button type="button" variant="quiet" onClick={() => openSpace('date')} icon={<Clock size={14} aria-hidden />} className="gap-1.5 px-0 font-normal hover:bg-transparent hover:underline">
                                Testo alla data…
                            </Button>
                        )}
                    </div>
                    {textAtDate}
                    {sourceLink}
                </MarginVoice>
            </aside>
        </InTab.Provider>
    );

    return (
        <div
            ref={articleRootRef}
            data-article-root=""
            // «A margine» closed by the reader (`usePanelClosed`): the bar's switch and ⌘. bring it back.
            data-panel-closed={marginBeside && panelClosed ? '' : undefined}
            data-glosses-beside={glossBeside ? '' : undefined}
            className={cn('relative', glossBeside && 'flex items-start gap-6')}
        >
            {/* The article; beside its margin, at the width it had closed: the text does not move (LC74). */}
            <div className="min-w-0" style={glossBeside && glossMargin.textWidth !== null ? { width: glossMargin.textWidth, flex: 'none' } : undefined}>
            <ReadingToolbar
                normaData={norma_data}
                versionChip={display.chip}
                lockedReason={readOnly ? READ_ONLY_REASON : undefined}
                copyLockedReason={display.copyBlockedReason}
                url={url}
                articleText={article_text || ''}
                isNotesPeekOpen={!marginPanel && space === 'notes'}
                notesCount={readOnly ? 0 : allPanelAnnotations.length}
                isHighlightsPeekOpen={space === 'highlights'}
                highlightsCount={readOnly ? 0 : allPanelHighlights.length}
                isDiscussionOpen={discussion.open}
                discussionCount={glossesEnabled ? glossCount : 0}
                // With «A margine» the notes are its voice: a phone's «⋯» goes there.
                onToggleNotes={marginPanel ? () => revealVoice('notes') : () => toggleSpace('notes')}
                onToggleHighlightsPeek={() => toggleSpace('highlights')}
                onToggleDiscussion={discussion.toggle}
                isPinnedQuick={isPinnedQuick}
                onToggleQuickNorm={handleToggleQuickNorm}
                isBookmarked={isSavedArticle}
                onToggleBookmark={() => void handleToggleBookmark()}
                onMobileCopy={handleMobileCopy}
                onOpenStudyMode={isBeside ? undefined : onOpenStudyMode}
                compact={isBeside}
                marginInTabs={marginPanel}
                rowItems={rowItems}
                margin={marginSwitch ? { shown: !panelClosed, onToggle: toggleMargin } : undefined}
                onOpenCopyModal={() => openSpace('copy')}
                onOpenDossier={hostDossier
                    ? () => addToThisDossier(hostDossier.id, { norma: norma_data }, showToast)
                    : () => openSpace('dossier')}
                dossierLabel={hostDossier ? 'Aggiungi a questa pratica' : undefined}
                dossierExpanded={hostDossier ? undefined : space === 'dossier'}
                dossierControls={hostDossier ? undefined : dossierSpaceId}
                hideDossier={dossierCommandInRow || inHostDossier}
                onShareLink={handleShareLink}
                onCopyLink={handleCopyLink}
                onOpenAdvancedExport={() => openSpace('export')}
                // «Testo alla data…» opens in the margin's «Vigenza», where the text's version is said.
                onOpenVersionInput={() => { openSpace('date'); if (marginPanel) revealVoice('vigenza'); }}
                onCompare={handleCompare}
                find={display.textVisible ? {
                    isOpen: isFindOpen,
                    onToggle: (button, wasPressed) => (wasPressed
                        ? closeFindWindow()
                        : openFindWindow({ tabId: findHost, targetKey: findTargetKey, returnFocus: button })),
                } : undefined}
            />

            {headSlots?.bar}

            {/* «Aggiungi alla pratica» and the toolbar's other spaces open under it, where the reader is reading (LC125, LC139, L-73). */}
            <AddToDossierPopover
                id={dossierSpaceId}
                isOpen={space === 'dossier'}
                onClose={() => closeSpace('dossier')}
                norma={norma_data}
                onAdded={(dossierId, title) => showToast(`Aggiunto a «${title}»`, 'success', { text: `«${title}»`, to: `/pratiche?dossier=${encodeURIComponent(dossierId)}` })}
                onDuplicate={(title) => showToast(`Già presente in «${title}»`, 'info')}
            />

            <CopyModal
                isOpen={space === 'copy'}
                onClose={() => closeSpace('copy')}
                onCopy={handleAdvancedCopy}
                hasNotes={!readOnly && allPanelAnnotations.length > 0}
                hasHighlights={!readOnly && allPanelHighlights.length > 0}
            />

            <AdvancedExportModal
                inPage
                isOpen={space === 'export'}
                onClose={() => closeSpace('export')}
                articleData={data}
                annotations={readOnly ? NO_ANNOTATIONS : allPanelAnnotations}
                highlights={readOnly ? NO_HIGHLIGHTS : allPanelHighlights}
            />

            {!marginPanel && textAtDate}

            {!marginPanel && notesSpace}
            {highlightsSpace}

            {devMode && canContribute && missedCitation && (
                <MissedCitationReporter
                    anchorRect={missedCitation.rect}
                    selectedText={missedCitation.text}
                    onSubmit={submitMissedCitation}
                    onClose={() => setMissedCitation(null)}
                />
            )}

            {/* The page (R4): the text's column and, beside it on a wide window, «A margine»; narrower, the margin comes
                after the column, under the text. The text keeps its measure whether the margin is there or closed. */}
            <div
                data-reading-page=""
                // «A margine» closed: the text takes the room it left (`index.css`, Guglielmo 17/12 and 22/12).
                data-margin-closed={marginSwitch && panelClosed ? '' : undefined}
                // «A margine» open beside it: the text grows into the room up to the margin, to the wide measure (`index.css`, T213),
                // and the margin stands next to it, 17rem at least: past the measure it takes the room left, to the page's edge (G-841).
                data-margin-beside={marginBeside && !panelClosed ? '' : undefined}
                // A window with the row's shared panel at its right: nothing stands beside its text in the window, so it has the
                // wide measure (`index.css`; the panel takes the rest of the row, `bancoPanelWidth`).
                data-margin-panel={panelHost !== null && !panelClosed ? '' : undefined}
                className={cn(marginBeside && !panelClosed && 'grid grid-cols-[minmax(0,var(--container-reading-wide))_minmax(17rem,1fr)] items-start gap-x-11')}
            >
            <div data-reading-column="" hidden={indexInWindow} className="min-w-0">
            {/* The frontispiece (R1, G-808): the act over the rubrica, then what text this is — the version its bar
                draws here (`headStatus`) — under the rubrica when there is one (below); first on the page, over a historical text's notice too, and drawn on a day the
                article did not exist, when the notice takes the text's place. Only for the article that hosts the act's bar: the page's own words, out of
                the text's root, so no character of the source moves (rule 23). */}
            {headSlots && headSlots.bar && (
                <header data-article-front="" className="mb-3 max-w-reading space-y-1">
                    <p data-article-act className="flex flex-wrap gap-x-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <span>{headSlots.front.act}</span>
                        {headSlots.front.identity && <span className="font-medium normal-case tracking-normal">{headSlots.front.identity}</span>}
                    </p>
                    {/* Without a rubrica the state line stays here; with one, it stands under it (below). */}
                    {!rubric && <div ref={headSlots.setHeadStatus} data-article-state="" className={STATE_LINE} />}
                </header>
            )}
            {/* The state line under the rubrica (R1, G-808): a place of the page's own inside the text, between two blocks
                (`TextSlot`, `data-reader-slot`: out of the offsets, the find and the copy), never a character of it. */}
            {headSlots && headSlots.bar && rubric && (
                <TextSlot rootRef={textRootRef} after={rubricaBlock} className="mb-5 select-none border-t border-slate-200 pt-2 font-sans text-base not-italic leading-normal [font-variant-numeric:normal] [text-wrap:wrap] dark:border-slate-800">
                    <div ref={headSlots.setHeadStatus} data-article-state="" className={STATE_LINE} />
                </TextSlot>
            )}

            {display.banner && (
                <div ref={stateRef} tabIndex={-1} className="outline-none">
                    <VersionBanner
                        // No address of the source, no «Copia link Normattiva».
                        banner={handleCopyLink ? display.banner : { ...display.banner, actions: display.banner.actions.filter((a) => a !== 'copy_link') }}
                        onAction={handleBannerAction}
                        variant={display.textVisible ? 'banner' : 'state'}
                        rulingLinks={{ besideId: originTabId ?? tabId, backEntry: decisionBackEntry }}
                    />
                </div>
            )}

            {display.textVisible && <IncompleteTextNotice article={data} />}

            {display.textVisible && (
                <ArticlePartNotice
                    article={data}
                    onOpenPart={onCrossReferenceNavigate ? (id) => onCrossReferenceNavigate(id, norma_data) : undefined}
                />
            )}


            {display.textVisible && (
                <AnnotationMargin
                    ref={marginRef}
                    plain={plainArticle}
                    textRootRef={textRootRef}
                    contentKey={processedContent}
                    notes={shownAnnotations}
                    onUpdateNote={updateAnnotation}
                    onRemoveNote={removeAnnotation}
                    // A note being written: beside the text where it has room, else in a sheet from the bottom.
                    // With the margin beside the text a new note is written in its «Le tue note», never in a sheet over the page.
                    draft={!marginAtSide && composerRect && noteAnchor ? { text: noteAnchor.anchorText, startOffset: noteAnchor.startOffset } : null}
                    onSaveDraft={commitComposer}
                    onCancelDraft={closeComposer}
                    threads={shownThreads}
                    onOpenThread={discussion.openThread}
                    textHash={textHash}
                    // «A margine» holds the notes: beside the text always, under it only where the text takes the whole box.
                    column={!marginAtSide && !marginSwitch && !(marginPanel && fullText)}
                    onWideChange={setMarginShown}
                    onContentChange={setMarginContent}
                    onAsideFocus={chooseGlossFromText}
                    glosses={glosses}
                    glossActions={proposalActions}
                    shownGlossId={shownGlossId}
                    onShowGlossPassage={showGlossPassage}
                    aside={glossMargin.shown && glossMargin.placement === 'column' ? <div ref={glossMargin.setColumnSlot} /> : undefined}
                >
                    <ArticleBody
                        contentRef={contentRef}
                        textRootRef={textRootRef}
                        itemKey={itemKey}
                        processedContent={processedContent}
                        onPopupHighlight={handlePopupHighlight}
                        // A note being written keeps its words: a new selection refocuses it (the note tool takes every one).
                        onPopupAddNote={(text, startOffset, rect) => {
                            if (marginRef.current?.keepDraft()) return;
                            handlePopupAddNote(text, startOffset, rect);
                            if (marginAtSide) revealVoice('notes');
                        }}
                        onPopupCopy={handlePopupCopy}
                        onPopupDiscuss={readOnly ? undefined : discussion.popupDiscuss}
                        onPopupReportCitation={devMode && canContribute && !readOnly ? handlePopupReportCitation : undefined}
                        onPopupCreateCard={(!isBeside || panelHost !== null) && (learnHere || !marginPanel) && offersNewCard(norma_data, cardsHistorical)
                            ? (text) => cardsRowRef.current?.createFromPassage(text)
                            : undefined}
                        updatesOpen={updatesOpen}
                        copyOnly={readOnly}
                        selectionPopup={!moving}
                    />
                </AnnotationMargin>
            )}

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

            {!discussion.open && (
                <PassageThreadsStatus error={discussion.error} loading={discussion.loading} onRetry={discussion.reload} />
            )}

            {/* The glosses under the text, where there is no room beside it; closed, the margin's empty home. */}
            {!marginPanel && (
                <div
                    ref={glossMargin.setBelowSlot}
                    className={cn(glossMargin.shown && glossMargin.placement === 'below' && 'mt-4 border-t border-slate-100 pt-4 dark:border-slate-800')}
                />
            )}

            <LooseHighlightsList highlights={looseHighlights} articleId={uniqueArticleId} onRemove={removeHighlight} />
            {proposalActions && <LostProposalsList proposals={lostProposals} actions={proposalActions} />}
            {proposalActions && <LostGlossesList glosses={lostGlosses} actions={proposalActions} />}

            {/* §14: the article shows the dossier's notes about it, under its text (LC58), as «Fonti» lists them. */}
            {hostDossier && practiceNotes.length > 0 && (
                <section aria-labelledby={practiceNotesId} className="mt-4 space-y-1.5">
                    <h4 id={practiceNotesId} className="text-sm font-semibold text-slate-800 dark:text-slate-200">Note della pratica</h4>
                    <DossierNoteList
                        notes={practiceNotes}
                        onRemoveNote={(note) => removeItemsWithUndo(hostDossier.id, [note.id], 'Elemento rimosso', hostDossier.onTrashChanged)}
                    />
                </section>
            )}

            {openNote && structure.notes[openNote.id] && (
                <UpdateNotePopover
                    noteId={openNote.id}
                    paragraphs={getUpdateNoteParagraphs(article_text || '', structure.notes[openNote.id])}
                    anchorEl={openNote.anchorEl}
                    onClose={closeNote}
                    rulingLinks={{ besideId: originTabId ?? tabId, backEntry: decisionBackEntry }}
                />
            )}

            <BlockAnnotationsSheet
                containerRef={contentRef}
                blockIndex={sheetOpen && openGroup && !notesToPanel && !threadsToPanel ? openBlock : null}
                blockLabel={(index) => describeBlock(article_text || '', structure.blocks[index])}
                groups={blockGroups}
                textHash={textHash}
                onOpenThread={discussion.openThread}
                onClose={closeBlock}
                onUpdateNote={updateAnnotation}
                onRemoveNote={removeAnnotation}
                onRemoveHighlight={removeHighlight}
                proposalActions={proposalActions}
                glosses={glosses}
                shownGlossId={shownGlossId}
                onShowGlossPassage={showGlossPassage}
            />

            {glossesEnabled && glossMargin.host && createPortal(
                <ArticleDiscussionPanel
                    layout="margin"
                    anchor={discussionAnchor}
                    label={`Art. ${discussionAnchor.articleLabel ?? discussionAnchor.articleId}`}
                    articleUrn={norma_data.urn}
                    // G-804: the same article read on the web, where its whole discussion is.
                    webPath={articleGlossesPath(norma_data)}
                    {...discussion.panelProps}
                    isOpen={glossMargin.shown}
                    onClose={closeGlossMargin}
                    onCountChange={setGlossCount}
                    // Beside the text, the glosses on a passage at the height of their words (LC90); under it, a list.
                    align={glossMargin.placement === 'below' ? undefined : { textRootRef, located: shownThreads, contentKey: processedContent }}
                    litThreadId={discussion.focusedThreadId}
                    inTab={marginPanel}
                />,
                glossMargin.host,
            )}

            {/* It asks about the article by its URN: on a past text the answer would describe the current one. */}
            {devMode && !readOnly && !isBeside && (
                <AskMerltEntry
                    merltEnabled={merltEnabled}
                    qaAskable={qaAskable}
                    articleUrn={norma_data.urn}
                    articleNumber={norma_data.numero_articolo}
                    actType={norma_data.tipo_atto}
                    actNumber={norma_data.numero_atto}
                    actDate={norma_data.data}
                    actRealType={norma_data.tipo_atto_reale}
                    annex={norma_data.allegato}
                />
            )}

            {/* What follows the text: without «A margine», the study cards and the source too. */}
            <div data-spike-context="">
            {!marginPanel && cardsRow}

            <PluginSlot
                slot="article_content_after"
                props={{
                    articleUrn: data.norma_data.urn,
                    containerRef: contentRef,
                    validity: data.validity,
                    isHistorical: readOnly,
                }}
            />

            {devMode && !isBeside && (
                <PluginSlot
                    slot="article_sidebar"
                    props={{ articleUrn: data.norma_data.urn }}
                />
            )}

            {!(marginPanel && isBeside) && caseLaw}

            {!marginPanel && sourceLink}
            </div>
            </div>
            {marginPanel && isBeside && (
                // The index in the window, in the text's place (the text stays mounted, hidden; its place kept).
                <div data-caselaw-window="" hidden={!indexInWindow} className="min-w-0">
                    <Button type="button" variant="quiet" size="sm" onClick={() => closeIndexInWindow()} icon={<ChevronLeft size={16} aria-hidden />} className="-ml-2">
                        Torna all’articolo
                    </Button>
                    {caseLaw}
                </div>
            )}
            {/* In the reader's own page, after the text's column (beside it, or under it); a window draws it in the
                row's shared place, the active one only. */}
            {!isBeside && margin}
            </div>
            {isBeside && activeWindow && margin && panelHost && createPortal(margin, panelHost)}

            {toastMessage && (
                <Toast
                    message={toastMessage.text}
                    link={toastMessage.link}
                    duration={toastMessage.link || toastMessage.long ? 6000 : 3000}
                    type={toastMessage.type}
                    isVisible={!!toastMessage}
                    onClose={() => setToastMessage(null)}
                />
            )}

            <DecisionPreviewDialog {...decisionLinks.dialogProps} openLabel="Apri accanto" />

            {/* Citation Preview Popup */}
            <CitationPreviewPopup
                isVisible={citationPreviewState.isVisible}
                isLoading={citationPreviewState.isLoading}
                error={citationPreviewState.error}
                citation={citationPreviewState.citation}
                article={citationPreviewState.article}
                position={citationPreviewState.position}
                onClose={hidePreview}
                onOpen={onCrossReferenceNavigate ? citationLinks.openShown : undefined}
                anchor={citationPreviewState.targetElement}
                onReposition={citationPreviewState.updatePosition}
            />
            </div>

            {/* The margin beside the text: its slot is there before it opens, hidden, so the opening finds it. */}
            {glossMargin.placement === 'beside' && (
                <div ref={glossMargin.setBesideSlot} hidden={!glossBeside} data-gloss-slot="" className="w-[21.25rem] shrink-0" />
            )}
        </div>
    );
}
