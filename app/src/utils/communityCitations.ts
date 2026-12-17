/**
 * The citation spans citex gives for a gloss's or a discussion message's text (surface `community`, T204), as the pieces
 * the text is drawn in: its own words, and the words a span names. Nothing is added to or taken from the text: the
 * pieces, joined, are the text. The spans are the answer's, drawn as the article's notes are (`drawingOf`); no act is
 * being read, so a bare article is never given one, and the parser fills nothing: what citex left out stays text.
 */
import { drawingOf, type SpanDrawing, type SpansAnswer } from './citationSpans';

export type CitedPiece = { text: string; drawing?: undefined } | { text: string; drawing: SpanDrawing };

/**
 * The text in its pieces, or null when there is nothing to draw on it: an answer not `ready`, read on other words than
 * these (not the whole text from its first character), or with no span that has anything to show. A span whose words
 * are not the slice at its place, or that overlaps the one before it, is dropped (`dropped`), as the article's are.
 * Decisions, «tale norma» and what is no source of law stay in the text (`drawingOf`).
 */
export function citedPieces(text: string, answer: SpansAnswer | null | undefined): { pieces: CitedPiece[]; dropped: number } | null {
  if (answer?.status !== 'ready' || !answer.region || !Array.isArray(answer.spans)) return null;
  if (answer.region.start !== 0 || answer.region.end !== text.length) return null;
  const pieces: CitedPiece[] = [];
  let dropped = 0;
  // `last`: where the spans taken end; `drawn`: how much of the text is in the pieces.
  let last = 0;
  let drawn = 0;
  for (const span of [...answer.spans].sort((a, b) => a.start - b.start)) {
    if (span.start < last || span.end > text.length || span.end <= span.start || !span.text || text.slice(span.start, span.end) !== span.text) {
      dropped += 1;
      continue;
    }
    last = span.end;
    const drawing = drawingOf(span, null);
    if (!drawing) continue;
    if (span.start > drawn) pieces.push({ text: text.slice(drawn, span.start) });
    pieces.push({ text: span.text, drawing });
    drawn = span.end;
  }
  if (!pieces.some((piece) => piece.drawing)) return null;
  if (drawn < text.length) pieces.push({ text: text.slice(drawn) });
  return { pieces, dropped };
}
