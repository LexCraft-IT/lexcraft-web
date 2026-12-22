import { useContext, useEffect, useState, useMemo, useRef } from 'react';
import { StickyNote, X, BookOpen, Download, MoreHorizontal } from 'lucide-react';
import { MenuButton } from '../../ui/MenuButton';
import type { Annotation } from '../../../types';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Textarea } from '../../ui/Textarea';
import { NoteCard } from './NoteCard';
import { ReaderSpace } from './ReaderSpace';
import { useNoteEditing } from '../../../hooks/useNoteEditing';
import { InTab } from '../../../spike/inTab';
import { cn } from '../../../lib/utils';

export interface NotesPeekPanelProps {
    isOpen: boolean;
    annotations: Annotation[];
    articleLabel: string;
    noteAnchor: { anchorText: string; startOffset: number; scopedArticleId: string } | null;
    onClose: () => void;
    onAddNote: (text: string) => void;
    onUpdateNote: (id: string, text: string) => void;
    onRemoveNote: (id: string) => void;
    onClearAnchor: () => void;
    onOpenStudyMode?: () => void;
    onExportTxt: () => void;
    /** What the list says when there are no notes (default: the article's sentence). */
    emptyText?: string;
    /** Spike (scrivania): a note started from the text (a selection, the note tool) is written here: the field takes the caret. */
    focusOnAnchor?: boolean;
    /** Spike (scrivania): «Vai al passo» on a note anchored to the text (the block's space has it today): shows its words. */
    onGoToNote?: (id: string) => void;
}

/**
 * «Note» under the reading toolbar (LC139, L-73; it was a popover on a computer and a sheet on a phone): the notes on
 * the article or the decision, edited and removed in place, and a new one. The focus lands on the space, never in the
 * field; Esc and «Chiudi» close it and the focus goes back to the toolbar's button.
 */
export function NotesPeekPanel({ isOpen, onClose, articleLabel, annotations, ...rest }: NotesPeekPanelProps) {
    // Spike (scrivania): in a tab the tab itself says how many notes there are.
    const inTab = useContext(InTab);
    return (
        <ReaderSpace
            open={isOpen}
            onClose={onClose}
            title={`Note su ${articleLabel}`}
            line={!inTab && annotations.length > 0 ? `${annotations.length} ${annotations.length === 1 ? 'nota' : 'note'}` : undefined}
            icon={<StickyNote size={16} aria-hidden className="shrink-0 text-amber-500" />}
            className="max-w-xl"
        >
            <PeekBody onClose={onClose} annotations={annotations} {...rest} />
        </ReaderSpace>
    );
}

type BodyProps = Omit<NotesPeekPanelProps, 'isOpen' | 'articleLabel'>;

function PeekBody({
    annotations,
    noteAnchor,
    onClose,
    onAddNote,
    onUpdateNote,
    onRemoveNote,
    onClearAnchor,
    onOpenStudyMode,
    onExportTxt,
    emptyText = 'Nessuna nota su questo articolo.',
    focusOnAnchor = false,
    onGoToNote,
}: BodyProps) {
    const inTab = useContext(InTab);
    const { editingId, editingText, setEditingText, startEdit, commitEdit, cancelEdit } = useNoteEditing(annotations, onUpdateNote);
    const [composerText, setComposerText] = useState('');
    // «Scrivi una nota» in the margin: the field for a note on no passage, until it is saved or left empty.
    const [freeNote, setFreeNote] = useState(false);
    // A button pressed that goes (a note removed) or turns off («Salva», the field emptied) would drop the focus to the
    // page, where Esc no longer reaches the space: it goes to the list, or stays in the field.
    const listRef = useRef<HTMLDivElement>(null);
    const composerRef = useRef<HTMLTextAreaElement>(null);
    const removeNote = (id: string) => {
        onRemoveNote(id);
        listRef.current?.focus();
    };
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'own' | 'imported'>('all');
    useEffect(() => {
        if (focusOnAnchor && noteAnchor) composerRef.current?.focus({ preventScroll: true });
    }, [focusOnAnchor, noteAnchor]);

    const visibleNotes = useMemo(() => {
        if (ownerFilter === 'own') return annotations.filter((n) => !n.sourceSuggestionId);
        if (ownerFilter === 'imported') return annotations.filter((n) => !!n.sourceSuggestionId);
        return annotations;
    }, [annotations, ownerFilter]);

    const submitComposer = () => {
        const trimmed = composerText.trim();
        if (!trimmed) return;
        onAddNote(trimmed);
        setComposerText('');
        // A free note saved: the field closes (in the margin); a note on a passage closes with its anchor. Either way
        // the focus goes to the list, never to the page (Esc would no longer reach the space).
        setFreeNote(false);
        // Outside the margin the field stays: the focus with it, at once («Salva» turns off with the field emptied).
        if (!inTab) composerRef.current?.focus();
        else requestAnimationFrame(() => (composerRef.current?.isConnected ? composerRef.current : listRef.current)?.focus());
    };

    const { anchoredNotes, freeNotes } = groupByAnchor(visibleNotes);

    const hasImported = annotations.some((n) => !!n.sourceSuggestionId);

    const studyButton = onOpenStudyMode && (
        <Button variant="quiet" size="sm" className={inTab ? undefined : 'w-full'} onClick={() => { onOpenStudyMode(); onClose(); }}>
            <BookOpen size={14} aria-hidden /> Apri in Modalità Studio
        </Button>
    );
    // Luca 26-11: in the B panel the export and Study Mode are a «⋯» beside «Salva», not two buttons under the notes.
    const notesMenu = (
        <MenuButton
                        label="Altre azioni sulle note"
                        triggerClassName="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        items={[
                            { label: 'Esporta in .txt', icon: Download, onSelect: () => onExportTxt(), disabled: annotations.length === 0 },
                            ...(onOpenStudyMode ? [{ label: 'Apri in Modalità Studio', icon: BookOpen, onSelect: () => { onOpenStudyMode(); onClose(); } }] : []),
                        ]}
                    >
                        <MoreHorizontal size={16} aria-hidden />
                    </MenuButton>
    );
    const head = (
            <div data-spike-notes-head="" className="mb-2 flex flex-wrap items-center gap-1">
                {hasImported && (['all', 'own', 'imported'] as const).map((key) => (
                    <Button key={key} size="sm" variant={ownerFilter === key ? 'primary' : 'quiet'} aria-pressed={ownerFilter === key} onClick={() => setOwnerFilter(key)}>
                        {key === 'all' ? 'Tutte' : key === 'own' ? 'Mie' : 'Importate'}
                    </Button>
                ))}
                {!inTab && (
                    <Button size="sm" variant="quiet" className="ml-auto" onClick={onExportTxt} disabled={annotations.length === 0}>
                        <Download size={14} aria-hidden />
                        Esporta in .txt
                    </Button>
                )}
            </div>
    );
    const list = (
            <div ref={listRef} tabIndex={-1} data-spike-notes-list="" className="max-h-[50vh] space-y-3 overflow-y-auto py-1 outline-none">
                {visibleNotes.length === 0 && !(inTab && annotations.length === 0) && (
                    <p className="text-sm text-slate-500 dark:text-slate-400 italic text-center py-6">
                        {annotations.length === 0
                            ? emptyText
                            : 'Nessuna nota corrisponde al filtro selezionato.'}
                    </p>
                )}

                {anchoredNotes.length > 0 && (
                    <NoteGroup
                        label="Ancorate al testo"
                        notes={anchoredNotes}
                        onGoTo={onGoToNote}
                        editingId={editingId}
                        editingText={editingText}
                        onStartEdit={startEdit}
                        onChangeEdit={setEditingText}
                        onCommitEdit={commitEdit}
                        onCancelEdit={cancelEdit}
                        onRemove={removeNote}
                    />
                )}

                {freeNotes.length > 0 && (
                    <NoteGroup
                        label="Libere"
                        notes={freeNotes}
                        editingId={editingId}
                        editingText={editingText}
                        onStartEdit={startEdit}
                        onChangeEdit={setEditingText}
                        onCommitEdit={commitEdit}
                        onCancelEdit={cancelEdit}
                        onRemove={removeNote}
                    />
                )}
            </div>
    );
    const composer = (
            <div
                data-spike-notes-composer=""
                className={cn(
                    // A note on words of the text has a surface of its own, as the margin's card (`NoteDraftCard`): the words and
                    // their heading are not taken for the text beside it. A free note keeps the plain composer.
                    noteAnchor && 'space-y-2 rounded-lg border border-amber-300 bg-card p-3 shadow-sm dark:border-amber-700 dark:bg-slate-900',
                    !noteAnchor && (inTab ? 'space-y-2' : 'mt-2 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800'),
                )}
            >
                {noteAnchor && (
                    <div>
                        <div className="flex items-center gap-2">
                            <StickyNote size={14} aria-hidden className="shrink-0 text-amber-500" />
                            <h4 className="flex-1 text-sm font-semibold text-slate-900 dark:text-slate-50">Nuova nota sul passo</h4>
                            <IconButton size="sm" variant="quiet" onClick={onClearAnchor} title="Rimuovi ancoraggio" aria-label="Rimuovi ancoraggio" icon={<X aria-hidden />} />
                        </div>
                        {/* The words, in the app's type and not the text's serif italic; marked in the text too while this is open. */}
                        <p className="mt-1 line-clamp-3 border-l-2 border-amber-400 pl-2 text-[13px] text-slate-700 dark:text-slate-300">
                            &ldquo;{noteAnchor.anchorText}&rdquo;
                        </p>
                    </div>
                )}

                <div className={inTab ? 'space-y-2' : 'flex items-end gap-2'}>
                    <div className="min-w-0 flex-1">
                    <Textarea
                        ref={composerRef}
                        aria-label={noteAnchor ? 'Nota ancorata' : 'Nuova nota'}
                        value={composerText}
                        onChange={(e) => setComposerText(e.target.value)}
                        // «Scrivi una nota» left empty: the field closes again.
                        onBlur={() => { if (!composerText.trim()) setFreeNote(false); }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                e.preventDefault();
                                submitComposer();
                            }
                        }}
                        placeholder={noteAnchor ? 'Scrivi la nota ancorata…' : 'Aggiungi una nota…'}
                        rows={2}
                        className="resize-none"
                    />
                    </div>
                    {inTab ? (
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400">⌘↵ per salvare</span>
                            <span className="ml-auto">{notesMenu}</span>
                            <Button variant="primary" size="sm" onClick={submitComposer} disabled={!composerText.trim()}>
                                Salva
                            </Button>
                        </div>
                    ) : (
                        <Button variant="primary" onClick={submitComposer} disabled={!composerText.trim()}>
                            Salva
                        </Button>
                    )}
                </div>

                {!inTab && studyButton}
            </div>
    );
    // In the margin (R4) the field comes first, where the eye is when the voice is read; with no note yet, the line
    // that says how one is written stands before it, in the margin's own voice (no emptiness drawn large).
    // In the margin (R4) the field opens when asked — a selection or «Nota» (an anchor), «Scrivi una nota» — never empty
    // by default (Guglielmo, 16 Dec); a note half written keeps it.
    const composerShown = !inTab || noteAnchor !== null || freeNote || composerText.trim() !== '';
    return inTab
        ? <>
            {annotations.length === 0 && <p data-notes-empty="" className="mb-2">{emptyText}</p>}
            {composerShown ? composer : (
                <Button type="button" variant="link" size="sm" data-notes-write="" onClick={() => { setFreeNote(true); requestAnimationFrame(() => composerRef.current?.focus({ preventScroll: true })); }} className="mb-1">
                    Scrivi una nota
                </Button>
            )}
            {hasImported && head}{list}
        </>
        : <>{head}{list}{composer}</>;
}

// ───────────────────────── SUBCOMPONENTS ─────────────────────────

interface NoteGroupProps {
    label: string;
    notes: Annotation[];
    editingId: string | null;
    editingText: string;
    onStartEdit: (note: Annotation) => void;
    onChangeEdit: (text: string) => void;
    onCommitEdit: () => void;
    onCancelEdit: () => void;
    onRemove: (id: string) => void;
    onGoTo?: (id: string) => void;
}

function NoteGroup({ label, notes, editingId, editingText, onStartEdit, onChangeEdit, onCommitEdit, onCancelEdit, onRemove, onGoTo }: NoteGroupProps) {
    return (
        <div className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {label}
            </h4>
            {notes.map(note => (
                <NoteCard
                    key={note.id}
                    note={note}
                    isEditing={editingId === note.id}
                    editingText={editingText}
                    onStartEdit={() => onStartEdit(note)}
                    onChangeEdit={onChangeEdit}
                    onCommitEdit={onCommitEdit}
                    onCancelEdit={onCancelEdit}
                    onRemove={() => onRemove(note.id)}
                    onGoTo={onGoTo ? () => onGoTo(note.id) : undefined}
                />
            ))}
        </div>
    );
}

// ───────────────────────── HELPERS ─────────────────────────

function groupByAnchor(annotations: Annotation[]): { anchoredNotes: Annotation[]; freeNotes: Annotation[] } {
    const anchoredNotes: Annotation[] = [];
    const freeNotes: Annotation[] = [];
    for (const n of annotations) {
        if (n.anchorText) anchoredNotes.push(n);
        else freeNotes.push(n);
    }
    return { anchoredNotes, freeNotes };
}

