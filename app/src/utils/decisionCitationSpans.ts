/**
 * The citation spans the core gives for a decision's blocks (citex, surface `decision`, T204), as marks in the
 * decision's projection, which the reading surface's renderer draws (`renderDecisionHtml`'s `citations`).
 *
 * A block's answer counts its spans in that block's own projection (`projection_start`, `projection_end`: the block
 * stripped at its edges, every `\n` removed). The marks count in the whole text's (`decisionProjection`: the blocks in
 * reading order, concatenated), so a span's place is its block's start there plus its own. A span whose words are not
 * at that place is dropped and counted, as the article's are (`citationMarks`).
 *
 * What is drawn is the article's (`openOf`): a norm with an article is a link (a deduced one dashed), what was found
 * with nothing to open is marked with its reason, and the decisions are left to their own reader
 * (`wrapDecisionCitationsInHtml`). A decision names no act of its own: none is ever given to a bare article. Where citex
 * is silent the parser fills the explicit citations, over each block, with no act being read.
 */
import { extractCitations } from './citationMatcher';
import type { CitationMark } from './articleRender';
import { CLOSE, linkOpen, openOf, type CitationSpan, type SpansAnswer } from './citationSpans';
import { decisionBlocks } from './decisionRender';
import type { DecisionText } from '../types/decisions';

export type DecisionBlockKey = keyof DecisionText;

/**
 * The marks of the blocks' answers, or null when the reader keeps its own parser: a non-empty block has no fingerprint
 * or no ready answer (the text is read whole or not at all). `plain` is `decisionProjection(testo)`. `dropped`: the
 * spans that do not land on their words, leave their block, or overlap another.
 */
export function decisionCitationMarks(
  testo: DecisionText,
  fingerprints: Partial<Record<DecisionBlockKey, string>> | undefined,
  answers: Partial<Record<DecisionBlockKey, SpansAnswer>>,
  plain: string,
): { marks: CitationMark[]; dropped: number } | null {
  const blocks = decisionBlocks(testo).filter((b) => b.text);
  if (blocks.length === 0) return null;
  for (const b of blocks) {
    if (!fingerprints?.[b.key] || answers[b.key]?.status !== 'ready' || !Array.isArray(answers[b.key]?.spans)) return null;
  }
  const marks: CitationMark[] = [];
  let dropped = 0;
  for (const block of blocks) {
    const length = block.text.replace(/\n/g, '').length;
    const taken: Array<[number, number]> = [];
    let last = block.start;
    const spans: CitationSpan[] = [...answers[block.key]!.spans!].sort((a, b) => (a.projection_start ?? 0) - (b.projection_start ?? 0));
    for (const span of spans) {
      const { projection_start: from, projection_end: to } = span;
      const start = from === undefined ? -1 : block.start + from;
      const end = to === undefined ? -1 : block.start + to;
      if (from === undefined || to === undefined || from < 0 || to > length || end <= start || start < last
        || !span.text || plain.slice(start, end) !== span.text.replace(/\n/g, '')) {
        dropped += 1;
        continue;
      }
      last = end;
      taken.push([start, end]);
      const drawn = openOf(span, null);
      if (drawn) marks.push({ start, end, open: drawn.open, close: CLOSE });
    }
    // The parser reads the block as the page lays it out: a line break reads as a space, so the words of two lines never
    // glue together; a citation that runs over a break is drawn on each line, as the renderer splits it.
    const lines = block.text.replace(/\n/g, ' ');
    const newlines = new Int32Array(block.text.length + 1);
    for (let i = 0; i < block.text.length; i++) newlines[i + 1] = newlines[i] + (block.text[i] === '\n' ? 1 : 0);
    const newlinesBefore = (index: number): number => newlines[index];
    for (const match of extractCitations(lines)) {
      const start = block.start + match.startIndex - newlinesBefore(match.startIndex);
      const end = block.start + match.endIndex - newlinesBefore(match.endIndex);
      if (end <= start || taken.some(([a, b]) => start < b && end > a)) continue;
      marks.push({ start, end, open: linkOpen(match.parsed), close: CLOSE });
    }
  }
  return { marks, dropped };
}
