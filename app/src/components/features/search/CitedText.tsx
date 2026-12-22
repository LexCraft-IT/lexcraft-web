import type { ReactNode } from 'react';
import { generateCacheKey, serializeCitation } from '../../../utils/citationMatcher';
import { citedPieces } from '../../../utils/communityCitations';
import type { SpansAnswer } from '../../../utils/citationSpans';
import { cn } from '../../../lib/utils';

/**
 * A gloss's or a discussion message's text, with the citations citex found in it (surface `community`, T204) as links:
 * the words of a norm with an article open its preview on a click, as the reader's do (`.citation-hover`, dashed when the
 * core deduced the act); what was found with nothing to open is marked with its reason (`.citation-open`). The text is a
 * user's, so it is drawn as React text, never as HTML, and not a character is added or moved: with no answer (or one
 * that has nothing to show) it is the plain text it always was. A decision it cites stays text.
 *
 * The links answer to `useCommunityCitations` (its own file), whose `containerRef` holds this text.
 */
export function CitedText({ text, answer, className }: { text: string; answer?: SpansAnswer | null; className?: string }) {
  const cited = citedPieces(text, answer);
  if (!cited) return <p className={className}>{text}</p>;
  return (
    <p className={className}>
      {cited.pieces.map((piece, index): ReactNode => {
        const { drawing } = piece;
        if (!drawing) return piece.text;
        if (!('link' in drawing)) {
          return <span key={index} className="citation-open" title={drawing.title}>{piece.text}</span>;
        }
        return (
          <span
            key={index}
            className={cn('citation-hover', drawing.deduced && 'citation-deduced')}
            role="link"
            tabIndex={0}
            data-citation={serializeCitation(drawing.link)}
            data-cache-key={generateCacheKey(drawing.link)}
            data-deduced-rule={drawing.deduced && drawing.link.deducedRule ? drawing.link.deducedRule : undefined}
          >
            {piece.text}
          </span>
        );
      })}
    </p>
  );
}
