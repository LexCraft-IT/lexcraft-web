import { useContext } from 'react';
import { Eye, EyeOff, Download, Highlighter, MoreHorizontal } from 'lucide-react';
import { MenuButton } from '../../ui/MenuButton';
import { InTab } from '../../../spike/inTab';
import { Button } from '../../ui/Button';
import { ReaderSpace } from './ReaderSpace';

export interface HighlightsActionsPickerProps {
    isOpen: boolean;
    /** Total number of highlights for the current article (used to disable actions when 0). */
    highlightsCount: number;
    /** True when highlights are currently rendered as transparent in the article body. */
    highlightsHidden: boolean;
    onClose: () => void;
    onToggleVisibility: () => void;
    onExportTxt: () => void;
}

/**
 * «Evidenziazioni» under the reading toolbar (LC139, L-73; it was a bar floating over the text): show or hide the
 * `.highlight-mark` spans, and export the highlights to a .txt file. Creation of new highlights stays in the
 * SelectionPopup. Esc and «Chiudi» close it and the focus goes back to the toolbar's button.
 */
export function HighlightsActionsPicker({
    isOpen,
    highlightsCount,
    highlightsHidden,
    onClose,
    onToggleVisibility,
    onExportTxt,
}: HighlightsActionsPickerProps) {
    const empty = highlightsCount === 0;
    const inTab = useContext(InTab);
    // Luca 27-11: in the B panel no two buttons over the list: what the tab says, and its actions in a «⋯».
    if (inTab) {
        return (
            <div className="flex items-center gap-2">
                <p className={empty ? 'flex-1 py-6 text-center text-sm italic text-slate-500 dark:text-slate-400' : 'flex-1 text-sm text-slate-600 dark:text-slate-400'}>
                    {empty ? 'Nessuna evidenziazione su questo articolo.' : highlightsCount === 1 ? '1 evidenziazione' : `${highlightsCount} evidenziazioni`}
                </p>
                {!empty && (
                    <MenuButton
                        label="Altre azioni sulle evidenziazioni"
                        triggerClassName="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        items={[
                            { label: highlightsHidden ? 'Mostra nel testo' : 'Nascondi nel testo', icon: highlightsHidden ? Eye : EyeOff, onSelect: () => onToggleVisibility() },
                            { label: 'Esporta in .txt', icon: Download, onSelect: () => onExportTxt() },
                        ]}
                    >
                        <MoreHorizontal size={16} aria-hidden />
                    </MenuButton>
                )}
            </div>
        );
    }
    return (
        <ReaderSpace
            open={isOpen}
            onClose={onClose}
            title="Evidenziazioni"
            line={empty ? 'Nessuna evidenziazione' : undefined}
            icon={<Highlighter size={16} aria-hidden className="shrink-0" />}
            className="max-w-md"
        >
            <div className="flex flex-wrap gap-2">
                <Button variant="secondary" disabled={empty} onClick={onToggleVisibility}>
                    {highlightsHidden ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
                    {highlightsHidden ? 'Mostra' : 'Nascondi'}
                </Button>
                <Button variant="secondary" disabled={empty} onClick={() => { onExportTxt(); onClose(); }}>
                    <Download size={16} aria-hidden />
                    Esporta in .txt
                </Button>
            </div>
        </ReaderSpace>
    );
}
