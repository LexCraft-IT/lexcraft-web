import { extractDecisionCitations } from './decisionCitationMatcher';
import type { LooseDecisionRef } from './decisionLinks';

export type DecisionPiece = { text: string; to?: LooseDecisionRef };

/**
 * A paragraph cut where it cites a decision (the reader's own parser, `extractDecisionCitations`, as in the text):
 * the pieces, joined, are the paragraph itself. A citation the parser cannot read whole (no year, another court)
 * gives no address, and stays text.
 */
export function decisionPieces(paragraph: string): DecisionPiece[] {
  const pieces: DecisionPiece[] = [];
  let at = 0;
  for (const span of extractDecisionCitations(paragraph)) {
    if (span.start < at) continue;
    if (span.start > at) pieces.push({ text: paragraph.slice(at, span.start) });
    pieces.push({ text: paragraph.slice(span.start, span.end), to: span.reference });
    at = span.end;
  }
  if (at < paragraph.length || pieces.length === 0) pieces.push({ text: paragraph.slice(at) });
  return pieces;
}
