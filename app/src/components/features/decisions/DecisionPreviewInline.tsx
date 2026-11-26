// Spike (branch spike/scrivania-layout, never merged), variant B: a decision's preview opened from a row of case law,
// in the page under the row (L-73: nothing over the content; the plan «Niente sopra il contenuto», F1), with the way
// to open it beside and the link to its source (the owner's requirement of 23-11).
import { ExternalLink, PanelRightOpen } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DecisionPreviewContent } from '../../ui/DecisionPreviewPopup';
import { formatDecisionShort, httpsUrl } from '../../../utils/decisionLinks';
import type { useDecisionPreview } from '../../../hooks/useDecisionPreview';

interface DecisionPreviewInlineProps {
  preview: ReturnType<typeof useDecisionPreview>;
  /** What «Apri accanto» does: the row's own way of opening the decision. */
  onOpen: () => void;
  openLabel: string;
  /** Closed with Esc or «Chiudi»: the focus goes back to the decision's name. */
  onClose: () => void;
}

export function DecisionPreviewInline({ preview, onOpen, openLabel, onClose }: DecisionPreviewInlineProps) {
  const { isLoading, error, reference, answer, hidePreview } = preview;
  if (!reference) return null;
  const sourceUrl = answer?.esito === 'trovata' ? httpsUrl(answer.fonte.url) : null;
  return (
    <div
      data-spike-preview=""
      role="region"
      aria-label={`Anteprima di ${formatDecisionShort(reference)}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        onClose();
      }}
    >
      <DecisionPreviewContent isLoading={isLoading} error={error} reference={reference} answer={answer} />
      <div data-spike-preview-actions="">
        <Button type="button" size="sm" icon={<PanelRightOpen size={14} aria-hidden />} onClick={() => { hidePreview(); onOpen(); }}>
          {openLabel}
        </Button>
        {sourceUrl && (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} aria-hidden /> Apri sulla fonte
          </a>
        )}
        <Button type="button" variant="quiet" size="sm" onClick={onClose}>Chiudi</Button>
      </div>
    </div>
  );
}
