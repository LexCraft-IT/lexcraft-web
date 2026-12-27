import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../store/useAppStore';
import { showText } from '../../../store/textsOnScreen';
import type { DecisionIdentity } from '../../../types/decisions';
import { decisionKey } from '../../../utils/decisionLinks';
import { useAskedNote } from '../../../hooks/useAskedNote';
import { parseWireNormaKey } from '../../../utils/storeApiMappers';
import { Toast } from '../../ui/Toast';
import { UnmatchedAnchors } from './UnmatchedAnchors';

/**
 * A decision found without its text still holds the reader's notes and highlights: every one is
 * listed under the notice, none dropped (spec §8.4). Free notes are listed too, as no panel is
 * drawn for them here.
 */
export function DecisionAnchorsWithoutText({ identity }: { identity: DecisionIdentity }) {
  const key = decisionKey(identity);
  const { annotations, highlights, removeAnnotation, removeHighlight, loadAnnotationsForArticle, loadHighlightsForArticle } =
    useAppStore(useShallow((s) => ({
      annotations: s.annotations,
      highlights: s.highlights,
      removeAnnotation: s.removeAnnotation,
      removeHighlight: s.removeHighlight,
      loadAnnotationsForArticle: s.loadAnnotationsForArticle,
      loadHighlightsForArticle: s.loadHighlightsForArticle,
    })));
  useEffect(() => {
    loadHighlightsForArticle(key, '');
    loadAnnotationsForArticle(key, '');
  }, [key, loadHighlightsForArticle, loadAnnotationsForArticle]);
  // Its highlights are on screen here: one removed is taken back by Ctrl+Z (⌘Z), as in a reader (A4).
  useEffect(() => showText(key), [key]);
  const notes = useMemo(() => annotations.filter((a) => a.normaKey === key && a.articleId === ''), [annotations, key]);
  const marks = useMemo(() => highlights.filter((h) => h.normaKey === key && h.articleId === ''), [highlights, key]);
  // A note asked for from ⌘K or the Cronologia (G-877): the list that holds it in view, and which one it is.
  const listRef = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState<string | null>(null);
  useAskedNote({
    enabled: false,
    notes,
    highlights: marks,
    articleId: '',
    plain: '',
    contentRef: listRef,
    isHere: (wireKey) => parseWireNormaKey(wireKey).normaKey === key,
    showHighlights: () => {},
    openNotes: () => {},
    say: (message) => {
      listRef.current?.scrollIntoView({ block: 'nearest' });
      setSaid(message);
    },
  });
  return (
    <div ref={listRef}>
      <UnmatchedAnchors
        highlights={marks}
        annotations={notes}
        reason="no_text"
        onRemoveHighlight={removeHighlight}
        onRemoveAnnotation={removeAnnotation}
      />
      {said && <Toast message={said} type="info" duration={6000} isVisible onClose={() => setSaid(null)} />}
    </div>
  );
}
