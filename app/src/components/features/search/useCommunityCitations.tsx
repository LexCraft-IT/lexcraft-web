import { useCallback, useContext, type ReactNode, type RefObject } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../../store/useAppStore';
import { useCitationLinks } from '../../../hooks/useCitationLinks';
import { useCitationPreview } from '../../../hooks/useCitationPreview';
import { useCommunityCitationSpans } from '../../../hooks/useCommunityCitationSpans';
import { CitationPreviewPopup } from '../../ui/CitationPreviewPopup';
import type { ParsedCitationData } from '../../../utils/citationMatcher';
import type { SpansAnswer } from '../../../utils/citationSpans';
import { ReadingHostContext, useReadingSearch } from '../practice/readingHost';

/**
 * What a surface that draws glosses or discussion messages needs: the answers for the texts on screen (`answerOf`, by the
 * text; null while there is none), the clicks of its links on `containerRef`'s element (which holds every `CitedText`
 * of the surface), and `popup`, the preview a click shows, to be drawn once anywhere in the surface. «Apri accanto» opens
 * the cited article in the reader (the host's search where there is one, else the store's, from the Forum by the search
 * page); ⌘/Ctrl-click opens it at once.
 */
export function useCommunityCitations(containerRef: RefObject<HTMLElement | null>, texts: readonly string[]): {
  answerOf: (text: string) => SpansAnswer | null;
  popup: ReactNode;
} {
  const answers = useCommunityCitationSpans(texts);
  const preview = useCitationPreview();
  const { showPreview, hidePreview } = preview;
  const triggerSearch = useAppStore((s) => s.triggerSearch);
  const search = useReadingSearch(triggerSearch);
  // Outside a router (a preview, a test) there is no page to leave; being in one never changes for a mounted component.
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const pathname = inRouter ? useLocation().pathname : null;

  // A reading with a host (a dossier's «Lettura») opens the norm where it is: the host's search, and no page left.
  const hosted = useContext(ReadingHostContext) !== null;
  const open = useCallback((citation: ParsedCitationData) => {
    // The Forum's pages are not the reader: the norm is read on the search page, which takes the search there.
    if (!hosted && navigate && pathname !== '/') navigate('/');
    search({
      act_type: citation.act_type,
      act_number: citation.act_number || '',
      date: citation.date || '',
      article: citation.article,
      version: 'vigente',
    });
  }, [hosted, navigate, pathname, search]);

  const links = useCitationLinks(containerRef, { onOpen: open, showPreview, hidePreview });
  const popup = (
    <CitationPreviewPopup
      isVisible={preview.isVisible}
      isLoading={preview.isLoading}
      error={preview.error}
      citation={preview.citation}
      article={preview.article}
      position={preview.position}
      onClose={hidePreview}
      onOpen={links.openShown}
      anchor={preview.targetElement}
      onReposition={preview.updatePosition}
    />
  );
  return { answerOf: (text) => answers.get(text) ?? null, popup };
}
