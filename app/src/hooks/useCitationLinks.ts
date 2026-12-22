import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { useAppStore } from '../store/useAppStore';
import { deserializeCitation, type ParsedCitationData } from '../utils/citationMatcher';
import { decisionReferenceOfPath } from '../utils/decisionCitationMatcher';
import type { DecisionReference } from '../types/decisions';
import type { ReadingBackEntry } from '../utils/readingBackStack';

/**
 * What the `.decision-cite` spans (`wrapDecisionCitationsInHtml`) do: a click shows the decision's preview, whose
 * «Apri accanto» runs `open` (the way back recorded, then `onOpen`); ⌘/Ctrl-click opens it at once.
 */
export interface DecisionLinksOptions {
  onOpen: (reference: DecisionReference) => void;
  /** The preview, at once, by the citation; `open` is what its «Apri accanto» does. */
  showPreview: (element: HTMLElement, reference: DecisionReference, path: string, open: () => void) => void;
  hidePreview: () => void;
}

export interface CitationLinksOptions {
  /** What opening a citation does (a same-act jump, a search...), with the link clicked. No handler, no open action. */
  onOpen?: (parsed: ParsedCitationData, link: HTMLElement) => void;
  /** Where the reader stands: recorded on the way-back stack before `onOpen` runs. */
  origin?: ReadingBackEntry;
  /** The norm preview, at once, by the citation: a surface that links only decisions leaves these out. */
  showPreview?: (element: HTMLElement, parsed: ParsedCitationData, cacheKey: string) => void;
  hidePreview?: () => void;
  /** The decision links; none, and the spans do nothing. */
  decisions?: DecisionLinksOptions;
}

/** Hands the norm preview its «Apri accanto»: opens the citation the preview shows. */
export interface CitationLinksHandle {
  openShown: () => void;
}

/**
 * The click behaviour of the `.citation-hover` spans `wrapCitationsInHtml` leaves in a reading surface, and of the
 * `.decision-cite` spans (`wrapDecisionCitationsInHtml`): **nothing happens on hover** (the owners' walkthrough of
 * 12 December 2026: «le citazioni si aprano solo se vengono cliccate»; a preview that came up by itself covered the
 * text being read). A click, or Enter on one the keyboard reached, shows the preview by the citation, with «Apri
 * accanto»; ⌘/Ctrl-click opens it at once, as the link did before. Opening records the way back first. The two kinds
 * never nest (D6), and the nearest of the two to the pointer is the one that answers. The listeners sit on
 * `containerRef`'s element and follow it; the options are read when an event fires.
 */
export function useCitationLinks(containerRef: RefObject<HTMLElement | null>, options: CitationLinksOptions): CitationLinksHandle {
  const pushReadingBack = useAppStore((s) => s.pushReadingBack);
  const latest = useRef(options);
  const attached = useRef<{ element: HTMLElement; detach: () => void } | null>(null);
  // The norm the preview shows, for its «Apri accanto».
  const shown = useRef<{ parsed: ParsedCitationData; element: HTMLElement } | null>(null);
  // after each render, never during it
  useEffect(() => { latest.current = options; });

  const openNorm = useCallback((parsed: ParsedCitationData, element: HTMLElement) => {
    const { onOpen, origin, hidePreview } = latest.current;
    if (!onOpen) return;
    // Record where we are leaving from BEFORE jumping: one push covers every kind of jump.
    if (origin) pushReadingBack(origin);
    onOpen(parsed, element);
    hidePreview?.();
  }, [pushReadingBack]);

  const openDecision = useCallback((reference: DecisionReference) => {
    const { decisions, origin } = latest.current;
    if (!decisions) return;
    if (origin) pushReadingBack(origin);
    decisions.onOpen(reference);
    decisions.hidePreview();
  }, [pushReadingBack]);

  // After every render: cheap, and the only way to notice an element that appeared since.
  useEffect(() => {
    const container = containerRef.current;
    if (attached.current?.element === container) return;
    attached.current?.detach();
    attached.current = null;
    if (!container) return;

    const direct = (event: Event) => event instanceof MouseEvent && (event.metaKey || event.ctrlKey);

    const handleClick = (event: Event) => {
      const linked = (event.target as HTMLElement).closest('.citation-hover, .decision-cite') as HTMLElement | null;
      if (!linked) return;
      // A press dragged inside the citation is a selection, not a click on it (the browser still sends `click`).
      if (event instanceof MouseEvent && document.getSelection()?.isCollapsed === false) return;
      if (linked.classList.contains('decision-cite')) return clickDecision(linked, event);
      const citationData = linked.getAttribute('data-citation');
      const cacheKey = linked.getAttribute('data-cache-key');
      if (!citationData) return;
      const parsed = deserializeCitation(citationData);
      if (!parsed) return;
      const { onOpen, showPreview } = latest.current;
      // No preview (or no key to fetch it by), or ⌘/Ctrl: open at once.
      if (direct(event) || !showPreview || !cacheKey) {
        if (onOpen) openNorm(parsed, linked);
        return;
      }
      shown.current = { parsed, element: linked };
      showPreview(linked, parsed, cacheKey);
    };

    const clickDecision = (element: HTMLElement, event: Event) => {
      const path = element.getAttribute('data-decision-path') ?? '';
      const reference = decisionReferenceOfPath(path);
      const { decisions } = latest.current;
      if (!reference || !decisions) return;
      if (direct(event)) return openDecision(reference);
      decisions.showPreview(element, reference, path, () => openDecision(reference));
    };

    // A citation the keyboard reaches (the update notes', `utils/citationSpans.ts`): Enter shows its preview.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.target as HTMLElement).matches('.citation-hover, .decision-cite')) return;
      event.preventDefault();
      handleClick(event);
    };

    container.addEventListener('click', handleClick);
    container.addEventListener('keydown', handleKeyDown);
    attached.current = {
      element: container,
      detach: () => {
        container.removeEventListener('click', handleClick);
        container.removeEventListener('keydown', handleKeyDown);
      },
    };
  });

  useEffect(() => () => {
    attached.current?.detach();
    attached.current = null;
  }, []);

  return useMemo(() => ({
    openShown: () => {
      const target = shown.current;
      if (target) openNorm(target.parsed, target.element);
    },
  }), [openNorm]);
}
