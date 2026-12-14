import { useContext, useRef, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { useActHeadSlots } from '../practice/actHeadSlots';
import { StatusLineEnd } from './statusLineEnd';
import type { ArticleData } from '../../../types';
import { ExternalLink, Zap, FolderPlus, Copy, Link2, MessageCircle, Share2, Download, MoreHorizontal, Clock, Bookmark, BookmarkCheck, BookOpen, GitCompare, Search, StickyNote, Highlighter, Settings, PanelRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Z_INDEX } from '../../../constants/zIndex';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { buttonClassName } from '../../ui/buttonStyles';
import type { VersionChip } from '../../../utils/versionDisplay';
import { MenuButton, type MenuItem } from '../../ui/MenuButton';
import { VersionStatusChip } from './VersionStatusChip';
import { NotesHighlightsButtons } from './NotesHighlightsButtons';
import { HighlighterButton } from './HighlighterButton';
import { NoteToolButton } from './NoteToolButton';
import { highlightColorItems } from './highlightColorItems';
import { useAppStore } from '../../../store/useAppStore';
import { useHighlightColorMeanings } from '../../../hooks/useHighlightColorMeanings';
import { useHighlighterInk } from '../../../hooks/useHighlighterInk';
import { namedAnnex } from '../../../utils/sources';
import { EUROPEAN_LINK_NOTE, normLinkActionLabel } from '../../../utils/normattivaLink';
import { isEuropeanAct } from '../../../utils/versionDisplay';
import { useOpenSettings } from '../settings/settingsRoute';
import { useSurface } from '../../../hooks/useSurface';
import { DOSSIER_WORDS } from '../../../constants/dossierWords';

export interface ReadingToolbarProps {
    normaData: ArticleData['norma_data'];
    /** What the source says about the version on screen; null shows nothing (no "Vigente" by default). */
    versionChip: VersionChip | null;
    /**
     * Set on a past text: quick-norm, notes, highlights, discussions and Study Mode are
     * switched off, with this as the reason.
     */
    lockedReason?: string;
    /**
     * Set when the text may not be copied, exported or saved (the article did not exist on the
     * day, or the version does not contain it): copy, dossier and "Esporta..." are switched off
     * with this as the reason.
     */
    copyLockedReason?: string;
    url?: string;
    articleText: string;
    isNotesPeekOpen: boolean;
    notesButtonRef?: Ref<HTMLButtonElement | null>;
    notesCount: number;
    dossierButtonRef?: Ref<HTMLButtonElement | null>;
    isHighlightsPeekOpen: boolean;
    highlightsButtonRef?: Ref<HTMLButtonElement | null>;
    highlightsCount: number;
    isDiscussionOpen: boolean;
    /** The discussions on the article (LC74): «Glosse 3» on its button; none, the word alone. */
    discussionCount?: number;
    isPinnedQuick: boolean;
    /** The article is among the bookmarks. */
    isBookmarked?: boolean;
    /** «Aggiungi ai segnalibri» in «⋯»; absent, no entry. */
    onToggleBookmark?: () => void;
    onToggleNotes: () => void;
    onToggleHighlightsPeek: () => void;
    onToggleDiscussion: () => void;
    onToggleQuickNorm: () => void;
    onMobileCopy: () => Promise<void> | void;
    onOpenStudyMode?: () => void;
    onOpenCopyModal: () => void;
    onOpenDossier: () => void;
    /** The dossier command's words; default «Al dossier» (a popover to choose one). «Aggiungi a questo dossier» in a
     *  dossier's «Lettura» (LC55). */
    dossierLabel?: string;
    /** Whether the space it opens is open (LC125): its `aria-expanded`; undefined when it adds at once (a host dossier). */
    dossierExpanded?: boolean;
    /** The id of that space: its `aria-controls`. */
    dossierControls?: string;
    /** No dossier command in the bar (LC61): the row offers it, or the article is already in the hosting dossier. */
    hideDossier?: boolean;
    onShareLink: () => void;
    /** «Copia link Normattiva» (the source's address, for a filing's hyperlinks); absent when the norm holds none. */
    onCopyLink?: () => void;
    onOpenAdvancedExport: () => void;
    onOpenVersionInput: () => void;
    onCompare: () => void;
    /**
     * The compact form of a light window beside a practice's table (spec §4.1, T12): notes and
     * highlights in words, «Glosse» on its own, and behind «⋯» the magnifier and copy, nothing else (the
     * phone row has no notes or highlights buttons to begin with). The status and the annex stay:
     * they say which text this is. The tools the table's row keeps (quick norm, dossier, Study Mode,
     * the source link, sharing, export, a date, a comparison) are the row's.
     */
    compact?: boolean;
    /**
     * The text has its «A margine» (R4, G-811): «Note», «Evidenziazioni» and «Glosse» are its voices, not buttons here,
     * and the bar is the six tools of R5 (G-812) — the highlighter, the note and the gloss with their word, the dossier,
     * «Altre azioni», and the margin's own switch (`margin`).
     */
    marginInTabs?: boolean;
    /** The commands of the row the article is read in (beside, off the table), entries of «Altre azioni» after its own. */
    rowItems?: MenuItem[];
    /** «A margine» stands beside the text and can be closed: its switch, the bar's last tool. Absent, no switch (the
     *  voices are under the text, or in a place the reader does not close). */
    margin?: { shown: boolean; onToggle: () => void };
    /**
     * «Cerca nel testo»: the magnifier (desktop row and phone row), which opens the floating find window on this tab.
     * Absent when there is no text to search.
     */
    find?: {
        /** The window is open and scoped to this tab. */
        isOpen: boolean;
        /** Told which of the two buttons was on screen, for the window to give focus back to. */
        onToggle: (button: HTMLElement | null, wasPressed: boolean) => void;
    };
}

/** A tool's pressed and open states, on `Button`'s quiet look; square on a phone, where only the icon shows. */
const TOOL_STATES = cn(
    // A switched-off tool keeps the pointer, so its tooltip still says why (`Button` drops it when disabled).
    'vlx-hover-tile min-w-11 gap-1.5 px-2.5 md:min-w-0 disabled:pointer-events-auto',
    'aria-expanded:bg-ink-300/70 aria-expanded:text-slate-900 aria-pressed:bg-ink-300/70 aria-pressed:text-slate-900',
    'dark:aria-pressed:bg-ink-700/60 dark:aria-pressed:text-white dark:aria-expanded:bg-ink-700/60 dark:aria-expanded:text-white',
);
/** The article's visible actions (R3): quiet, neutral, the word with the icon; 36 px on a computer, 44 on a phone. */
const TOOL = cn(buttonClassName('quiet'), TOOL_STATES);

export function ReadingToolbar({
    normaData,
    versionChip,
    lockedReason,
    copyLockedReason,
    url,
    isNotesPeekOpen,
    notesButtonRef,
    notesCount,
    dossierButtonRef,
    isHighlightsPeekOpen,
    highlightsButtonRef,
    highlightsCount,
    isDiscussionOpen,
    discussionCount = 0,
    isPinnedQuick,
    isBookmarked = false,
    onToggleBookmark,
    onToggleNotes,
    onToggleHighlightsPeek,
    onToggleDiscussion,
    onToggleQuickNorm,
    onMobileCopy,
    onOpenStudyMode,
    onOpenCopyModal,
    onOpenDossier,
    dossierLabel,
    dossierExpanded,
    dossierControls,
    hideDossier,
    onShareLink,
    onCopyLink,
    onOpenAdvancedExport,
    onOpenVersionInput,
    onCompare,
    compact = false,
    marginInTabs = false,
    rowItems,
    margin,
    find,
}: ReadingToolbarProps) {
    // The act's head, when the bar is drawn in it (the «lettura pulita»: `actHeadSlots`).
    const slots = useActHeadSlots();
    // Both rows are mounted and one is hidden by CSS: the find window returns the focus to the «⋯» on screen.
    const desktopMoreRef = useRef<HTMLDivElement>(null);
    const phoneMoreRef = useRef<HTMLDivElement>(null);
    const toggleFind = () => {
        if (!find) return;
        const desktop = desktopMoreRef.current?.querySelector('button') ?? null;
        const shown = desktop && desktop.getClientRects().length > 0 ? desktop : phoneMoreRef.current?.querySelector('button') ?? null;
        find.onToggle(shown, find.isOpen);
    };
    // A switched-off tool keeps its name and gains the reason in its tooltip (a menu's entry, under its name).
    const tip = (name: string, reason?: string) => (reason ? `${name}: ${reason}` : name);
    const lock = (reason?: string) => (reason ? { disabled: true } : {});
    // Exporting writes the article out like a copy does, and the export header
    // carries no version: anything that may not be copied, or is a reading, stays in.
    const exportLockedReason = copyLockedReason ?? lockedReason;

    /** The tools behind «⋯» (R3: the reading's own in words, the rest here), the phone's adding what its row does not show. */
    // The highlighter's ink (H1, A4): its own menu beside «Evidenziazioni» on a computer; on a phone, where the row has
    // room for the tool's toggle alone, the inks close the «⋯», and the gear's way to their meanings after them.
    const ink = useHighlighterInk();
    const setHighlighterInk = useAppStore((s) => s.setHighlighterInk);
    const openSettings = useOpenSettings();
    const noteToolOn = useAppStore((s) => s.readingTool === 'note');
    const statusEnd = useContext(StatusLineEnd);
    const meanings = useHighlightColorMeanings();
    // On the web a source goes to a dossier di studio; the practices are the app's (G-775). Unknown, the web's way.
    const { to: dossierWord, addArticle: dossierHint } = DOSSIER_WORDS[useSurface() ?? 'web'];
    const moreItems = (phone: boolean): MenuItem[] => [
        ...(onToggleBookmark && !compact ? [{
            label: isBookmarked ? 'Togli dai segnalibri' : 'Aggiungi ai segnalibri',
            icon: isBookmarked ? BookmarkCheck : Bookmark,
            onSelect: onToggleBookmark,
            disabled: Boolean(lockedReason),
            description: lockedReason,
        }] : []),
        ...(compact ? [] : [{
            label: isPinnedQuick ? 'Togli dalle norme rapide' : 'Aggiungi alle norme rapide',
            icon: Zap,
            onSelect: onToggleQuickNorm,
            disabled: Boolean(lockedReason),
            description: lockedReason,
        }]),
        ...(find ? [{ label: find.isOpen ? 'Chiudi la ricerca nel testo' : 'Cerca nel testo', icon: Search, onSelect: toggleFind }] : []),
        {
            label: 'Copia',
            icon: Copy,
            onSelect: () => (phone ? void onMobileCopy() : onOpenCopyModal()),
            disabled: Boolean(copyLockedReason),
            description: copyLockedReason,
        },
        ...(onCopyLink ? [{
            label: normLinkActionLabel(normaData),
            icon: Link2,
            onSelect: onCopyLink,
            disabled: Boolean(copyLockedReason),
            description: copyLockedReason ?? (isEuropeanAct(normaData.tipo_atto) ? EUROPEAN_LINK_NOTE : undefined),
        }] : []),
        ...(compact ? [] : [
            ...(phone ? [
                // The phone's row has no «Note» and «Evidenziazioni» (LC139): their spaces open from here.
                { label: isNotesPeekOpen ? 'Chiudi le note' : 'Note', icon: StickyNote, onSelect: onToggleNotes, disabled: Boolean(lockedReason), description: lockedReason },
                { label: isHighlightsPeekOpen ? 'Chiudi le evidenziazioni' : 'Evidenziazioni', icon: Highlighter, onSelect: onToggleHighlightsPeek, disabled: Boolean(lockedReason), description: lockedReason },
                { label: 'Modalità studio', icon: BookOpen, onSelect: () => onOpenStudyMode?.(), disabled: Boolean(lockedReason) || !onOpenStudyMode, description: lockedReason },
                ...(url ? [{ label: 'Apri la fonte', icon: ExternalLink, onSelect: () => { window.open(url, '_blank', 'noopener,noreferrer'); } }] : []),
            ] : []),
            { label: 'Condividi link', icon: Share2, onSelect: onShareLink, separatorBefore: true },
            { label: 'Esporta…', icon: Download, onSelect: onOpenAdvancedExport, disabled: Boolean(exportLockedReason), description: exportLockedReason },
            { label: 'Testo alla data…', icon: Clock, onSelect: onOpenVersionInput },
            { label: 'Confronta con…', icon: GitCompare, onSelect: onCompare },
            // With «A margine» the bar has no «Evidenziazioni» (R5): its space (show or hide them, export) opens from here.
            ...(marginInTabs && !phone ? [{ label: isHighlightsPeekOpen ? 'Chiudi le evidenziazioni' : 'Evidenziazioni', icon: Highlighter, onSelect: onToggleHighlightsPeek, disabled: Boolean(lockedReason), description: lockedReason }] : []),
            // Luca 26-11: with the B panel, the meanings' gear leaves the bar for «⋯» (a setting, not a tool).
            ...(marginInTabs && !phone && !lockedReason ? [{ label: 'Significati dei colori…', icon: Settings, onSelect: () => openSettings('colori') }] : []),
        ]),
        // The highlighter's ink (H1, A4), last: a setting, under its own title. Not on a text that takes none.
        ...(phone && !lockedReason
            ? highlightColorItems(ink, meanings, setHighlighterInk, {
                section: true,
                onChangeMeanings: () => openSettings('colori'),
            })
            : []),
    ];

    /**
     * «Glosse» (LC74): a button of its own before «⋯», pressed while the margin is open, with the count when there is
     * one. On a phone the icon and the count, the whole name for a screen reader.
     */
    const glossesButton = (phone = false) => (
        <Button
            type="button"
            variant="quiet"
            data-glosses-button=""
            onClick={onToggleDiscussion}
            aria-pressed={isDiscussionOpen}
            aria-label={discussionCount > 0 ? `Glosse, ${discussionCount}` : phone ? 'Glosse' : undefined}
            title={tip('Glosse sull’articolo', lockedReason)}
            className={TOOL_STATES}
            icon={<MessageCircle size={phone ? 18 : 16} aria-hidden />}
            {...lock(lockedReason)}
        >
            {!phone && 'Glosse'}
            {discussionCount > 0 && <span aria-hidden className="tabular-nums">{discussionCount}</span>}
        </Button>
    );

    // The annex as the source convention names it: never a code's own (the codice civile is Allegato 2 of its decree).
    const annex = namedAnnex(normaData);
    /** «Al dossier»: its word on a computer; on a phone the icon, so the status and the tools keep one row. */
    const dossierButton = (ref?: Ref<HTMLButtonElement | null>, phone = false) => (
        <Button
            ref={ref}
            type="button"
            variant="quiet"
            onClick={onOpenDossier}
            aria-expanded={dossierExpanded}
            aria-controls={dossierControls}
            className={TOOL_STATES}
            icon={<FolderPlus size={phone ? 18 : 16} aria-hidden />}
            aria-label={phone || marginInTabs ? (dossierLabel ?? dossierWord) : undefined}
            title={tip(dossierLabel ?? dossierHint, copyLockedReason)}
            data-spike-dossier={phone ? undefined : ''}
            {...lock(copyLockedReason)}
        >
            {/* Beside «A margine» the word shows where the bar has room for words (`beside`); its name says it always. */}
            {!phone && <span data-spike-dossier-word="" data-tool-word={marginInTabs ? '' : undefined} aria-hidden={marginInTabs || undefined} className={marginInTabs ? 'hidden beside:inline' : undefined}>{dossierLabel ?? dossierWord}</span>}
        </Button>
    );

    const status = (
        <div className={cn('flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-slate-600 dark:text-slate-400', statusEnd ? 'flex-initial' : 'flex-1 md:flex-initial')}>
            {versionChip && <VersionStatusChip chip={versionChip} onClick={onOpenVersionInput} />}
            {annex && (
                // On a phone the annex has its own line under the status, so no dot ever leads a line or goes missing.
                <span className="basis-full md:basis-auto">
                    {versionChip && <span aria-hidden className="mr-2 hidden text-slate-400 md:inline dark:text-slate-600">·</span>}
                    Allegato {annex}
                </span>
            )}
        </div>
    );

    return (
        // One line beside the text (R3: no box of its own), opaque while it is pinned over the text it heads, on the
        // ground it stands on: the page's paper in a practice's row, the window's (and the phone's reader's) when compact.
        <div
            data-pinned-head
            data-spike-toolbar="article"
            className={cn(
                'glass-toolbar sticky top-[var(--reading-toolbar-top,0px)] mb-3 flex items-center justify-between gap-x-1 gap-y-1 py-1 backdrop-blur-md md:flex-wrap md:gap-x-2',
                // With the selector the rule is the status line's, over the tools: one rule, not two (LC70).
                statusEnd ? 'flex-wrap' : 'border-b',
                compact
                    ? 'border-slate-100 bg-white/95 dark:border-slate-700 dark:bg-slate-800/95'
                    : 'border-slate-200 bg-slate-50/95 dark:border-slate-800 dark:bg-slate-950/95',
                Z_INDEX.sticky,
            )}
        >
            {/* Which text this is, in words: the status, then the annex. */}
            {/* On a phone it takes what the tools leave (and wraps inside); from `md` its own width, so the tools wrap. */}
            {statusEnd ? (
                // The status and the selector on one line, centred on it; on a phone too narrow for both, the selector
                // goes under the status, to the right. The rule under both, the tools under it (LC70).
                <div data-status-line className="flex basis-full flex-wrap items-center gap-x-2 border-b pb-1 [border-color:inherit]">
                    {status}
                    <div className="ml-auto flex shrink-0 items-center gap-2">{statusEnd}</div>
                </div>
            ) : marginInTabs && slots ? (slots.headStatus ? createPortal(status, slots.headStatus) : null)
              : slots?.status ? createPortal(status, slots.status) : status}

            {/* A phone: the dossier and «⋯», 44 px each. */}
            {/* Close together, the last one's 44 px reaching into the page's right margin (`-mr-3`): the status keeps one line
                at 320 px («In vigore dal 1° gennaio 2005», R3b). Not in the compact bar (the phone's full-screen reader, a
                window): there the card's padding is the edge, and its overflow would cut the focus ring. */}
            <div className={cn('ml-auto flex flex-shrink-0 items-center md:hidden', !compact && '-mr-3')}>
                {/* The highlighter's toggle (A4); its inks are at the end of «⋯». */}
                {!lockedReason && <HighlighterButton toggleOnly triggerClassName={TOOL} />}
                {/* The note tool has no room here; turned on elsewhere (a decision's bar, Study Mode), its toggle shows,
                    so it can be turned off where there is no Esc (A4 §6). */}
                {!lockedReason && noteToolOn && <NoteToolButton triggerClassName={TOOL} />}
                {!compact && !hideDossier && dossierButton(undefined, true)}
                {glossesButton(true)}
                <div ref={phoneMoreRef} className="contents">
                    {/* Its list is long (the colours close it): capped under the bar, it scrolls on its own. */}
                    <MenuButton
                        label="Altre azioni sull’articolo"
                        triggerClassName={TOOL}
                        items={moreItems(true)}
                        menuClassName="max-h-[calc(100dvh-12rem)] overflow-y-auto overscroll-contain"
                    >
                        <MoreHorizontal size={18} aria-hidden />
                    </MenuButton>
                </div>
            </div>

            {/* In the «lettura pulita» the version and the tools are drawn in the act's head (Luca 28-11): one line. */}
            {(() => {
                // A computer: the tools in words («Note», «Evidenziazioni», «Colore», «Al dossier»), then «⋯». With
                // «A margine», the six of R5: «Evidenzia», «Nota», «Glossa» | the dossier, «Altre azioni» | the margin.
                const rule = <span aria-hidden data-tool-rule="" className="mx-1.5 h-[18px] w-px flex-none bg-slate-300 dark:bg-slate-700" />;
                const tools = (
                <div data-spike-tools="" data-reading-tools={marginInTabs ? 'six' : undefined} className={cn('hidden flex-shrink-0 items-center md:flex', marginInTabs ? 'gap-0.5' : 'gap-1')}>
                    {!marginInTabs && <NotesHighlightsButtons
                        labelled
                        notesCount={notesCount}
                        highlightsCount={highlightsCount}
                        isNotesOpen={isNotesPeekOpen}
                        isHighlightsOpen={isHighlightsPeekOpen}
                        notesButtonRef={notesButtonRef}
                        highlightsButtonRef={highlightsButtonRef}
                        onToggleNotes={onToggleNotes}
                        onToggleHighlights={onToggleHighlightsPeek}
                        lockedReason={lockedReason}
                    />}
                    {/* The two pens in one group. Beside «A margine» they say their word and, on a text that takes no
                        mark, stay in their place, off, and say why (F22: they used to go without a word). */}
                    <span data-spike-pens="" className="contents">
                        {(marginInTabs || !lockedReason) && (
                            <HighlighterButton triggerClassName={TOOL} meaningsGear={!marginInTabs} labelled={marginInTabs} lockedReason={marginInTabs ? lockedReason : undefined} />
                        )}
                        {/* The note tool (A4 §6): a personal note, or a gloss with colleagues. */}
                        {(marginInTabs || !lockedReason) && (
                            <NoteToolButton gloss triggerClassName={TOOL} labelled={marginInTabs} lockedReason={marginInTabs ? lockedReason : undefined} />
                        )}
                    </span>
                    {marginInTabs && rule}
                    {!compact && !hideDossier && dossierButton(dossierButtonRef)}
                    {!marginInTabs && glossesButton()}
                    <div ref={desktopMoreRef} data-spike-more="" className="contents">
                        {/* After the article's own: its row's commands, then its act's (`actHeadSlots`). */}
                        <MenuButton label="Altre azioni sull’articolo" triggerClassName={TOOL} items={[...moreItems(false), ...(rowItems ?? []), ...(slots?.actItems ?? [])]}>
                            <MoreHorizontal size={18} aria-hidden />
                        </MenuButton>
                    </div>
                    {margin && (
                        <>
                            {rule}
                            <IconButton
                                size="sm"
                                data-margin-switch=""
                                onClick={margin.onToggle}
                                aria-pressed={margin.shown}
                                aria-label="A margine"
                                aria-keyshortcuts="Meta+. Control+."
                                title={margin.shown ? 'Nascondi «A margine» (⌘.)' : 'Mostra «A margine» (⌘.)'}
                                className="aria-pressed:bg-ink-300/70 aria-pressed:text-slate-900 dark:aria-pressed:bg-ink-700/60 dark:aria-pressed:text-white"
                                icon={<PanelRight aria-hidden />}
                            />
                        </>
                    )}
                </div>
                );
                return slots?.tools ? createPortal(tools, slots.tools) : tools;
            })()}
        </div>
    );
}
