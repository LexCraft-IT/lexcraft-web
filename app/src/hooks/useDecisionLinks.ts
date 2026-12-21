import { useCallback, useMemo, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { DecisionReference } from '../types/decisions';
import type { DecisionLinksOptions } from './useCitationLinks';
import { useDecisionPreview } from './useDecisionPreview';

/**
 * What a reading surface needs for the decisions its text cites: `links` for `useCitationLinks` (`decisions`) and
 * `dialogProps` for `DecisionPreviewDialog`. A click on a cited decision shows its preview by the citation (never on
 * hover: the owners' walkthrough, 12 December 2026); its «Apri accanto» opens the decision beside `besideId` (the
 * practice, window or phone reader the text is read in: `openDecision`'s `fromLink` rule, the asker never replaced),
 * its way back recorded by `useCitationLinks`. `onOpened` follows: a surface off the search page (the dossier) goes
 * there, where the decision is drawn.
 */
export function useDecisionLinks({ besideId, onOpened }: { besideId?: string; onOpened?: () => void }) {
  const openDecision = useAppStore((s) => s.openDecision);
  const preview = useDecisionPreview();
  const { openPreview, hidePreview } = preview;
  const anchorRef = useRef<HTMLElement | null>(null);
  // What the shown preview's «Apri accanto» does (from `useCitationLinks`: the way back, then `onOpen`).
  const pendingOpen = useRef<(() => void) | null>(null);

  const onOpen = useCallback(
    (reference: DecisionReference) => {
      openDecision(reference, { fromLink: true, besideId });
      onOpened?.();
    },
    [openDecision, besideId, onOpened],
  );

  const showPreview = useCallback<DecisionLinksOptions['showPreview']>((element, reference, path, open) => {
    anchorRef.current = element;
    pendingOpen.current = open;
    openPreview(element, reference, path);
  }, [openPreview]);

  const links = useMemo<DecisionLinksOptions>(
    () => ({ onOpen, showPreview, hidePreview }),
    [onOpen, showPreview, hidePreview],
  );

  const openShown = useCallback(() => pendingOpen.current?.(), []);
  const dialogProps = { preview, anchorRef, onOpen: openShown };

  return { links, dialogProps };
}
