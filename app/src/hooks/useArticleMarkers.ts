import { useMemo } from 'react';
import type { Annotation, Highlight, ArticleComma } from '../types';
import type { ArticleStructure } from '../utils/articleStructure';
import type { GlossAnchor, LocatedThread } from '../utils/articleAnnotations';
import { renderArticleHtml, type CitationMark } from '../utils/articleRender';

interface UseArticleMarkersInput {
  rawText: string;
  highlights: Highlight[];
  annotations: Annotation[];
  /**
   * The parsed structure of `rawText` (`parseArticleStructure`, memoised by
   * the caller). Omitted or null renders flat, with no commi to divide.
   */
  structure?: ArticleStructure | null;
  /** The annotation signs of the practice's row and the dossier reader; see RenderArticleInput. */
  signs?: boolean;
  /** Passage discussions located in this text: counted on the signs. */
  threads?: readonly LocatedThread[];
  /** The discussion open in the panel: its words light up (`.vlx-thread-focus`). */
  focusedThreadId?: string | null;
  /** An application's glosses (D8): counted on the signs, never drawn in the text. */
  glosses?: readonly GlossAnchor[];
  /** The update notes' citations, when the core has read them (`utils/citationSpans.ts`). */
  citations?: readonly CitationMark[];
  /** Where each comma begins, from the core (R2): the ordinals drawn in the gutter. */
  commi?: readonly ArticleComma[];
}

/**
 * The HTML of an article's text with the reader's highlights, anchored notes
 * and annotation signs applied, ready for `SafeHTML`. The rendering itself
 * lives in `utils/articleRender.ts`. Finding in the text draws nothing here:
 * it uses the CSS Custom Highlight API (`utils/findHighlights.ts`).
 *
 * All offsets are plain-text offsets (`article_text` without newlines).
 * The parser's citation wrapping is not applied here — it is article-specific and belongs
 * to the consumer (ArticleTabContent).
 */
export function useArticleMarkers({
  rawText,
  highlights,
  annotations,
  structure = null,
  signs = false,
  threads,
  focusedThreadId,
  glosses,
  citations,
  commi,
}: UseArticleMarkersInput): string {
  return useMemo(
    () =>
      renderArticleHtml({
        raw: rawText || '',
        structure,
        highlights,
        annotations,
        signs,
        threads,
        focusedThreadId,
        glosses,
        citations,
        commi,
      }),
    [rawText, structure, highlights, annotations, signs, threads, focusedThreadId, glosses, citations, commi],
  );
}
