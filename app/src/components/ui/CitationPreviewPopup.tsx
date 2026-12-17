/**
 * CitationPreviewPopup - the preview of a norm a text cites: the cited article's first lines.
 */

import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from './Button';
import type { ArticleData } from '../../types';
import type { ParsedCitationData } from '../../utils/citationMatcher';
import { formatCitationLabel } from '../../utils/citationMatcher';
import { PreviewFrame } from './PreviewFrame';
import { ProblemNotice } from '../../features/problems/ProblemNotice';
import type { SourceProblem } from '../../utils/sourceProblem';

interface CitationPreviewPopupProps {
  isVisible: boolean;
  isLoading: boolean;
  /** Why the cited article did not come: said in the body, with no «Apri accanto» (T172, F18). */
  error: SourceProblem | null;
  citation: ParsedCitationData | null;
  article: ArticleData | null;
  position: { top: number; left: number };
  onClose: () => void;
  /**
   * «Apri accanto»: opens the citation shown. Given, the preview is a non-modal dialog opened by a click on the
   * citation (the owners' walkthrough, 12 December 2026: nothing opens on hover); a press outside, the X or Esc close
   * it and the focus goes back to the citation, unless «Apri accanto» handed it on.
   */
  onOpen?: () => void;
  /** The citation the preview was opened from: a press on it is not a press outside. */
  anchor?: HTMLElement | null;
  /** The dialog follows its citation when the text scrolls or the window changes size. */
  onReposition?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

const CONTEXT_ACT_LINE = 'Il testo non nomina l’atto: è quello che stai leggendo.';

/**
 * What the preview says of a citation whose act the text does not write beside its article: one line per rule of the
 * core's contract (`deduced_rules`), and for an old link with `fromContext` and no rule the line it always had. A rule
 * this app does not know yet says only that the act was deduced.
 */
const DEDUCED_LINES: Record<string, string> = {
  context_act: CONTEXT_ACT_LINE,
  ivi: 'Il testo rinvia all’atto citato poco prima (“ivi”).',
  same_act: 'Il testo non ripete l’atto: è quello citato poco prima.',
  same_article: 'L’articolo è già citato prima nel testo, con il suo atto.',
  definition: 'L’atto è quello che il testo ha definito prima.',
  single_act: 'L’atto è l’unico di quel tipo citato prima nel testo.',
};
const UNKNOWN_RULE_LINE = 'L’atto non è scritto accanto all’articolo: è dedotto dal testo.';

function deducedLine(citation: ParsedCitationData | null): string | null {
  if (!citation?.fromContext && !citation?.deducedRule) return null;
  if (!citation.deducedRule) return CONTEXT_ACT_LINE;
  return DEDUCED_LINES[citation.deducedRule] ?? UNKNOWN_RULE_LINE;
}

/**
 * The cited article's first lines by the citation. Without `onOpen` a pure tooltip (LC142, L-74); with it, the dialog a
 * click opens, with «Apri accanto».
 */
export function CitationPreviewPopup({
  isVisible,
  isLoading,
  error,
  citation,
  article,
  position,
  onClose,
  onOpen,
  anchor = null,
  onReposition,
  onMouseEnter,
  onMouseLeave,
}: CitationPreviewPopupProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(true);
  const shown = isVisible && Boolean(citation);
  const isDialog = Boolean(onOpen);
  const deducedNote = deducedLine(citation);

  // A dialog: the focus to «Apri accanto» as it shows, a press outside it (and off its citation) closes it.
  useEffect(() => {
    if (!isDialog || !shown) return undefined;
    returnFocus.current = true;
    openRef.current?.focus({ preventScroll: true });
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (frameRef.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    const follow = () => onReposition?.();
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
      if (returnFocus.current && anchor?.isConnected) anchor.focus({ preventScroll: true });
    };
  }, [isDialog, shown, anchor, onClose, onReposition]);

  // The article did not come: there is nothing to open beside, so «Apri accanto» goes and the focus it had moves to the
  // dialog's «Chiudi».
  useEffect(() => {
    if (!isDialog || !shown || !error) return;
    frameRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Chiudi"]')?.focus({ preventScroll: true });
  }, [isDialog, shown, error]);

  const getPreviewText = () => {
    if (!article?.article_text) return null;

    // Rimuovi tag HTML ma mantieni i paragrafi
    const plainText = article.article_text
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return plainText;
  };

  return (
    <PreviewFrame
      visible={isVisible && Boolean(citation)}
      position={position}
      title={citation ? formatCitationLabel(citation) : null}
      onClose={onClose}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      dialog={isDialog && citation ? { label: `Anteprima di ${formatCitationLabel(citation)}`, frameRef } : undefined}
      footer={onOpen && !error ? (
        <Button
          ref={openRef}
          type="button"
          size="sm"
          onClick={() => {
            returnFocus.current = false;
            onOpen();
          }}
        >
          Apri accanto
        </Button>
      ) : undefined}
    >
      {deducedNote && (
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{deducedNote}</p>
      )}

      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-8 text-slate-500 dark:text-slate-400">
          <Loader2 size={18} className="animate-spin" />
          <span className="text-sm">Caricamento...</span>
        </div>
      )}

      {error && <ProblemNotice problem={error} className="py-2" />}

      {!isLoading && !error && article && (
        <div className="space-y-3">
          {/* Article preview - scrollable without truncation */}
          <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-6 whitespace-pre-wrap">
            {getPreviewText() || (
              <span className="text-slate-400 italic">Nessun contenuto disponibile</span>
            )}
          </div>

          {/* Source info */}
          {article.url && (
            <div className="text-xs text-slate-400 dark:text-slate-500 truncate">
              Fonte: Normattiva
            </div>
          )}
        </div>
      )}

      {!isLoading && !error && !article && (
        <div className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
          Articolo non trovato
        </div>
      )}
    </PreviewFrame>
  );
}
