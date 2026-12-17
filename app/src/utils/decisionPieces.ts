import { extractDecisionCitations } from './decisionCitationMatcher';
import { linkableDecisionPath, type LooseDecisionRef } from './decisionLinks';

export type DecisionPiece = { text: string; to?: LooseDecisionRef };

/**
 * A paragraph cut where it cites a decision (the reader's own parser, `extractDecisionCitations`, as in the text):
 * the pieces, joined, are the paragraph itself. A citation that cannot land with certainty stays text: one with no
 * address (no year, a TAR with no seat, a year out of range), and one written with two years («12 dicembre 2019 -
 * 23 gennaio 2020, n. 5»), where the parser takes the first and the Court numbers by the year of deposit (T202).
 */
const YEARS = /(?<!\d)(?:1[89]|20)\d{2}(?!\d)/g;

function certain(written: string, to: LooseDecisionRef): boolean {
  if (linkableDecisionPath(to) === null) return false;
  return new Set(written.match(YEARS) ?? []).size <= 1;
}

export function decisionPieces(paragraph: string): DecisionPiece[] {
  const pieces: DecisionPiece[] = [];
  let at = 0;
  for (const span of extractDecisionCitations(paragraph)) {
    if (span.start < at) continue;
    if (span.start > at) pieces.push({ text: paragraph.slice(at, span.start) });
    const written = paragraph.slice(span.start, span.end);
    pieces.push(certain(written, span.reference) ? { text: written, to: span.reference } : { text: written });
    at = span.end;
  }
  if (at < paragraph.length || pieces.length === 0) pieces.push({ text: paragraph.slice(at) });
  return pieces;
}
